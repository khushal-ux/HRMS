import axios from 'axios';
import { getAllEmployees, getCurrentUser, isAdminUser, isHrUser } from '../auth/auth';
import { readExpenses, writeApprovalExpense } from '../expenses/expenseStore';
import type { Expense } from '../expenses/types';
import { decideLeaveApproval, listLeaveApprovals, type LeaveApprovalLevel } from '../leave/leaveStore';
import type { LeaveApplication, LeaveApprovalFilters, LeaveApprovalResult } from '../leave/types';
import { getPendingDocuments, verifyDocument } from '../onboarding/api/documentsApi';
import type { DocumentItem } from '../onboarding/api/onboardingApi';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const client = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const people = () => getAllEmployees();
function assertAdminDocumentApprover(employeeId?: string) {
  const actor = getCurrentUser();
  if (!actor || !isAdminUser(actor)) throw new Error('Only Admin users can access document approvals.');
  if (employeeId && actor.employeeId === employeeId) throw new Error('You cannot process your own document.');
  return actor;
}
function assertAdminExpenseApprover() {
  const actor = getCurrentUser();
  if (!actor || !isAdminUser(actor)) throw new Error('Only Admin users can process HR expense approvals.');
  return actor;
}
function assertHrApprover(approverId: string, employeeId?: string) {
  const actor = getCurrentUser();
  if (!actor || actor.id !== approverId) throw new Error('Sign in as the HR approver to process this request.');
  const approver = people().find((person) => person.id === approverId);
  if (!approver || !isHrUser(approver)) throw new Error('Only HR users can process approvals.');
  if (employeeId && approver.employeeId === employeeId) throw new Error('You cannot process your own request.');
}
const employeeName = (employeeId?: string) => { const p = people().find((item) => item.employeeId === employeeId); return p ? `${p.firstName} ${p.lastName}` : 'Unknown employee'; };
export type ApprovalExpense = Expense & { employeeName: string };
export type ApprovalLeave = LeaveApplication & { employeeName: string };
export type ApprovalInboxResult = Omit<LeaveApprovalResult, 'data'> & { data: ApprovalLeave[] };
export type ApprovalDocument = DocumentItem & { employeeName: string; uploadedAt?: string };

export async function getPendingExpenseApprovals(): Promise<ApprovalExpense[]> {
  if (!getCurrentUser() || !isHrUser(getCurrentUser())) throw new Error('Only HR users can access expense approvals.');
  if (!useMockData) { const { data } = await client.get<ApprovalExpense[] | { data: ApprovalExpense[] }>('/approvals/expenses'); return Array.isArray(data) ? data : data.data; }
  return people().filter((person) => !isHrUser(person) && !isAdminUser(people().find((manager) => manager.id === (person.reportingManagerId ?? person.managerId)))).flatMap((person) => readExpenses(person.employeeId).map((item) => ({ ...item, employeeName: `${person.firstName} ${person.lastName}` }))).filter((item) => item.status === 'Pending');
}
export async function getPendingHrExpenseApprovalsForAdmin(): Promise<ApprovalExpense[]> {
  assertAdminExpenseApprover();
  if (!useMockData) { const { data } = await client.get<ApprovalExpense[] | { data: ApprovalExpense[] }>('/admin/approvals/expenses'); return Array.isArray(data) ? data : data.data; }
  const actor = getCurrentUser();
  return people().filter((person) => isHrUser(person) || (actor && (person.reportingManagerId ?? person.managerId) === actor.id)).flatMap((person) => readExpenses(person.employeeId).map((item) => ({ ...item, employeeId: person.employeeId, employeeName: `${person.firstName} ${person.lastName}` }))).filter((item) => item.status === 'Pending');
}
export async function approveExpense(id: string, approverId: string): Promise<Expense> {
  assertHrApprover(approverId);
  if (!useMockData) { const { data } = await client.post<Expense>(`/approvals/expenses/${id}/approve`, { approverId }); return data; }
  const target = people().flatMap((p) => readExpenses(p.employeeId).map((item) => ({ ...item, employeeId: p.employeeId }))).find((item) => item.id === id);
  if (!target?.employeeId) throw new Error('Expense not found.');
  const employee = people().find((person) => person.employeeId === target.employeeId);
  if (isHrUser(employee) || isAdminUser(people().find((person) => person.id === (employee?.reportingManagerId ?? employee?.managerId)))) throw new Error('This expense claim must be processed by Admin.');
  assertHrApprover(approverId, target.employeeId);
  return writeApprovalExpense(target.employeeId, id, { status: 'Approved', approvedBy: approverId, approvedAt: new Date().toISOString() });
}
export async function rejectExpense(id: string, approverId: string, reason: string): Promise<Expense> {
  const clean = reason.trim(); if (!clean) throw new Error('A rejection reason is required.');
  assertHrApprover(approverId);
  if (!useMockData) { const { data } = await client.post<Expense>(`/approvals/expenses/${id}/reject`, { approverId, reason: clean }); return data; }
  const target = people().flatMap((p) => readExpenses(p.employeeId).map((item) => ({ ...item, employeeId: p.employeeId }))).find((item) => item.id === id);
  if (!target?.employeeId) throw new Error('Expense not found.');
  const employee = people().find((person) => person.employeeId === target.employeeId);
  if (isHrUser(employee) || isAdminUser(people().find((person) => person.id === (employee?.reportingManagerId ?? employee?.managerId)))) throw new Error('This expense claim must be processed by Admin.');
  assertHrApprover(approverId, target.employeeId);
  return writeApprovalExpense(target.employeeId, id, { status: 'Rejected', rejectedBy: approverId, rejectedAt: new Date().toISOString(), rejectionReason: clean });
}
export async function approveHrExpenseAsAdmin(id: string): Promise<Expense> {
  const actor = assertAdminExpenseApprover();
  if (!useMockData) { const { data } = await client.post<Expense>(`/admin/approvals/expenses/${id}/approve`); return data; }
  const target = people().filter((person) => isHrUser(person) || (person.reportingManagerId ?? person.managerId) === actor.id).flatMap((person) => readExpenses(person.employeeId).map((item) => ({ ...item, employeeId: person.employeeId }))).find((item) => item.id === id);
  if (!target?.employeeId) throw new Error('Pending HR expense claim not found.');
  return writeApprovalExpense(target.employeeId, id, { status: 'Approved', approvedBy: actor.id, approvedAt: new Date().toISOString() });
}
export async function rejectHrExpenseAsAdmin(id: string, reason: string): Promise<Expense> {
  const clean = reason.trim(); if (!clean) throw new Error('A rejection reason is required.');
  const actor = assertAdminExpenseApprover();
  if (!useMockData) { const { data } = await client.post<Expense>(`/admin/approvals/expenses/${id}/reject`, { reason: clean }); return data; }
  const target = people().filter((person) => isHrUser(person) || (person.reportingManagerId ?? person.managerId) === actor.id).flatMap((person) => readExpenses(person.employeeId).map((item) => ({ ...item, employeeId: person.employeeId }))).find((item) => item.id === id);
  if (!target?.employeeId) throw new Error('Pending HR expense claim not found.');
  return writeApprovalExpense(target.employeeId, id, { status: 'Rejected', rejectedBy: actor.id, rejectedAt: new Date().toISOString(), rejectionReason: clean });
}
export async function getPendingDocumentApprovals(): Promise<ApprovalDocument[]> {
  assertAdminDocumentApprover();
  const documents = await getPendingDocuments();
  return documents.map((document) => ({
    id: document.id,
    file_name: document.file_name ?? '',
    category: document.doc_category,
    verification_status: document.verification_status,
    employeeId: document.employeeId,
    uploadedAt: document.uploaded_at,
    fileUrl: document.file_url,
    employeeName: document.employee_name,
  }));
}
export async function approveDocumentRequest(id: string): Promise<DocumentItem> {
  assertAdminDocumentApprover();
  const target = (await getPendingDocumentApprovals()).find((doc) => doc.id === id);
  if (!target) throw new Error('Document not found.');
  assertAdminDocumentApprover(target.employeeId);
  await verifyDocument({ id, action: 'VERIFY' });
  return { ...target, verification_status: 'VERIFIED' };
}
export async function rejectDocumentRequest(id: string, reason: string): Promise<DocumentItem> {
  const clean = reason.trim(); if (!clean) throw new Error('A rejection reason is required.');
  assertAdminDocumentApprover();
  const target = (await getPendingDocumentApprovals()).find((doc) => doc.id === id);
  if (!target) throw new Error('Document not found.');
  assertAdminDocumentApprover(target.employeeId);
  await verifyDocument({ id, action: 'REJECT', rejection_note: clean });
  return { ...target, verification_status: 'REJECTED', rejectionReason: clean };
}
async function approvalInbox(level: LeaveApprovalLevel, filters: LeaveApprovalFilters = {}): Promise<ApprovalInboxResult> {
  if (!useMockData) {
    const params: Record<string, string | number> = { page: filters.page ?? 1, limit: filters.limit ?? 10 };
    if (filters.fromDate) params.fromDate = filters.fromDate;
    if (filters.toDate) params.toDate = filters.toDate;
    if (filters.status && filters.status !== 'all') params.status = filters.status;
    if (filters.type && filters.type !== 'all') params.type = filters.type;
    const { data } = await client.get<ApprovalLeave[] | LeaveApprovalResult>(`/approvals/leaves/${level}`, { params });
    if (Array.isArray(data)) return { data: data.map((item) => ({ ...item, employeeName: item.employeeName ?? employeeName(item.employeeId) })), pagination: { page: 1, limit: data.length || 10, total: data.length, totalPages: data.length ? 1 : 0 } };
    return { ...data, data: data.data.map((item) => ({ ...item, employeeName: (item as ApprovalLeave).employeeName ?? employeeName(item.employeeId) })) };
  }
  const result = listLeaveApprovals(level, filters);
  return { ...result, data: result.data.map((item) => ({ ...item, employeeName: employeeName(item.employeeId) })) };
}
export const getPendingLeaveApprovalsForHr = async () => (await approvalInbox('hr', { limit: 100 })).data;
export const getTeamLeaveApprovals = (filters: LeaveApprovalFilters = {}) => approvalInbox('rm', filters);
export const getAdminLeaveApprovals = async () => (await approvalInbox('md', { limit: 100 })).data;
async function decideLeave(id: string, level: LeaveApprovalLevel, decision: 'approve' | 'reject', reason = ''): Promise<LeaveApplication> {
  if (!useMockData) { const suffix = decision === 'approve' ? 'approve' : 'reject'; const { data } = await client.post<LeaveApplication>(`/approvals/leaves/${level}/${id}/${suffix}`, decision === 'reject' ? { reason } : undefined); return data; }
  return decideLeaveApproval(id, level, decision, reason);
}
export const approveManagerLeaveRequest = (id: string) => decideLeave(id, 'rm', 'approve');
export const rejectManagerLeaveRequest = (id: string, reason: string) => decideLeave(id, 'rm', 'reject', reason);
export const approveLeaveRequest = (id: string) => decideLeave(id, 'hr', 'approve');
export async function rejectLeaveRequest(id: string, reason: string): Promise<LeaveApplication> {
  const clean = reason.trim(); if (!clean) throw new Error('A rejection reason is required.');
  return decideLeave(id, 'hr', 'reject', clean);
}
export const approveAdminLeaveRequest = (id: string) => decideLeave(id, 'md', 'approve');
export async function rejectAdminLeaveRequest(id: string, reason: string) { const clean = reason.trim(); if (!clean) throw new Error('A rejection reason is required.'); return decideLeave(id, 'md', 'reject', clean); }
