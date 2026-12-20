import axios from 'axios';
import { getAllEmployees, getCurrentUser, isAdminUser, isHrUser, isManagerUser } from '../auth/auth';
import { amountInInr, readExpenses, setClaimExpenseStatus } from './expenseStore';
import { hasKey, readJSON, writeJSON } from '../../utils/storage';
import type { Expense, ExpenseStatus } from './types';

const client = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const MOCK_CLAIMS_KEY = 'hrms:v2:expense-claims';
const MOCK_ADVANCES_KEY = 'hrms:v2:expense-advances';
function seedManagerClaims(): ExpenseClaim[] {
  const employees = getAllEmployees();
  const manager = employees.find((person) => person.firstName === 'Meera' && person.lastName === 'Nair');
  if (!manager) return [];
  const reports = employees.filter((person) => (person.reportingManagerId ?? person.managerId) === manager.id);
  const seeded: ExpenseClaim[] = [];
  reports.forEach((person, index) => {
    const rows = readExpenses(person.employeeId).filter((item) => item.status === 'Draft');
    if (!rows.length) return;
    const createdAt = new Date(Date.now() - (index + 1) * 24 * 60 * 60 * 1000).toISOString();
    seeded.push({ id: `CLM-MOCK-${person.employeeId}`, reference: `CLM-MOCK-${person.employeeId}`, employeeId: person.employeeId, employeeName: `${person.firstName} ${person.lastName}`, items: rows, itemCount: rows.length, totalAmount: rows.reduce((sum, item) => sum + amountInInr(item), 0), status: 'PENDING', rmStatus: 'PENDING', financeStatus: 'PENDING', createdAt });
    setClaimExpenseStatus(person.employeeId, rows.map((item) => item.id), 'Pending');
  });
  return seeded;
}
const readMockClaims = () => {
  if (!hasKey(MOCK_CLAIMS_KEY)) {
    const seed = seedManagerClaims();
    writeJSON(MOCK_CLAIMS_KEY, seed);
    return seed;
  }
  return readJSON<ExpenseClaim[]>(MOCK_CLAIMS_KEY, []);
};
const writeMockClaims = (claims: ExpenseClaim[]) => writeJSON(MOCK_CLAIMS_KEY, claims);
export interface ExpenseClaim {
  id: string; reference?: string; claim_reference?: string; employeeId?: string; employee_id?: string;
  employeeName?: string; employee_name?: string; items?: Expense[]; expenses?: Expense[];
  itemCount?: number; items_count?: number; totalAmount?: number; total_amount?: number;
  status?: string; rmStatus?: string; rm_status?: string; financeStatus?: string; finance_status?: string; paymentDate?: string; payment_date?: string; paymentReference?: string; payment_reference?: string;
  createdAt?: string; created_at?: string; approvalComment?: string; rejectionComment?: string;
  [key: string]: unknown;
}
export interface ClaimPaymentInput { paymentDate: string; paymentReference: string; }
export interface AdvanceRequest { id: string; reference?: string; advance_reference?: string; purpose?: string; amount?: number; approved_amount_inr?: number; approvedAmount?: number; settled_amount_inr?: number; settledAmount?: number; settlement_status?: string; settlementStatus?: string; dateRequired?: string; justification?: string; status?: string; rm_status?: string; finance_status?: string; settlement_deadline?: string; createdAt?: string; employeeName?: string; employee_name?: string; employeeId?: string; employee_id?: string; [key: string]: unknown; }
export interface PageResult<T> { data: T[]; pagination?: { page: number; limit: number; total: number; totalPages: number }; }
function unwrap<T>(data: T[] | { data: T[] } | PageResult<T>): PageResult<T> {
  if (Array.isArray(data)) return { data };
  if ('pagination' in data) return { data: data.data, pagination: data.pagination };
  return { data: data.data };
}
function throwApi(error: unknown, fallback: string): never {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | string | undefined;
    throw new Error(typeof body === 'string' ? body : body?.message ?? body?.error ?? error.message ?? fallback);
  }
  throw error instanceof Error ? error : new Error(fallback);
}
export async function getClaims(page = 1, limit = 10): Promise<PageResult<ExpenseClaim>> {
  if (useMockData) {
    const employeeId = getCurrentUser()?.employeeId;
    const filtered = readMockClaims().filter((claim) => claim.employeeId === employeeId).sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    return { data: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit) } };
  }
  try { const { data } = await client.get<ExpenseClaim[] | PageResult<ExpenseClaim>>('/expenses/claims', { params: { page, limit } }); return unwrap(data); }
  catch (error) { return throwApi(error, 'Unable to load claims.'); }
}
export async function createClaim(expenseIds: string[]) {
  if (useMockData) {
    const employee = getCurrentUser();
    if (!employee) throw new Error('Sign in to create a claim.');
    const rows = readExpenses(employee.employeeId).filter((item) => expenseIds.includes(item.id));
    if (!expenseIds.length || rows.length !== new Set(expenseIds).size) throw new Error('Select eligible draft expenses.');
    if (rows.some((item) => item.status !== 'Draft')) throw new Error('Only draft expenses can be claimed.');
    const now = new Date().toISOString();
    const claim: ExpenseClaim = { id: `CLM-${employee.employeeId.slice(-4)}-${Date.now()}`, reference: `CLM-${employee.employeeId.slice(-4)}-${Date.now()}`, employeeId: employee.employeeId, employeeName: `${employee.firstName} ${employee.lastName}`, items: rows, itemCount: rows.length, totalAmount: rows.reduce((sum, item) => sum + amountInInr(item), 0), status: 'PENDING', rmStatus: 'PENDING', financeStatus: 'PENDING', createdAt: now };
    writeMockClaims([claim, ...readMockClaims()]);
    setClaimExpenseStatus(employee.employeeId, rows.map((item) => item.id), 'Pending');
    return claim;
  }
  try { const { data } = await client.post<ExpenseClaim>('/expenses/claims', { expenseIds }); return data; }
  catch (error) { return throwApi(error, 'Unable to create claim.'); }
}
export async function createAdvance(payload: { purpose: string; amount: number; dateRequired: string; projectCostCenter: string; justification: string }) {
  if (useMockData) {
    const actor = getCurrentUser(); if (!actor) throw new Error('Sign in to submit an advance request.');
    const created: AdvanceRequest = { ...payload, id: `ADV-${Date.now()}`, employeeId: actor.employeeId, employeeName: `${actor.firstName} ${actor.lastName}`, status: 'PENDING', rm_status: 'PENDING', finance_status: 'PENDING', createdAt: new Date().toISOString() };
    writeJSON(MOCK_ADVANCES_KEY, [created, ...readJSON<AdvanceRequest[]>(MOCK_ADVANCES_KEY, [])]); return created;
  }
  try { const { data } = await client.post('/expenses/advances', payload); return data; }
  catch (error) { return throwApi(error, 'Unable to submit advance request.'); }
}
export async function getAdvances(): Promise<AdvanceRequest[]> {
  if (useMockData) return readJSON<AdvanceRequest[]>(MOCK_ADVANCES_KEY, []);
  try { const { data } = await client.get<AdvanceRequest[] | { data: AdvanceRequest[] }>('/expenses/advances'); return unwrap(data).data; }
  catch (error) { return throwApi(error, 'Unable to load advance requests.'); }
}
export function getMockExpenseClaims(): ExpenseClaim[] {
  if (!useMockData) return [];
  return readJSON<ExpenseClaim[]>(MOCK_CLAIMS_KEY, []);
}

export interface AdvanceSettlementResult { advance?: AdvanceRequest; [key: string]: unknown; }
export async function settleAdvance(id: string, claimId: string): Promise<AdvanceSettlementResult> {
  if (!id || !claimId) throw new Error('Select an approved claim to settle this advance.');
  if (useMockData) {
    const actor = getCurrentUser();
    const advances = readJSON<AdvanceRequest[]>(MOCK_ADVANCES_KEY, []);
    const target = advances.find((item) => item.id === id);
    if (!actor || !target || (target.employeeId ?? target.employee_id) !== actor.employeeId) throw new Error('Advance request not found for your account.');
    const claims = readMockClaims();
    const claim = claims.find((item) => item.id === claimId && (item.employeeId ?? item.employee_id) === actor.employeeId);
    if (!claim || String(claim.rm_status ?? claim.rmStatus).toUpperCase() !== 'APPROVED' || String(claim.finance_status ?? claim.financeStatus).toUpperCase() !== 'APPROVED') throw new Error('Select a claim approved by both RM and Finance.');
    const approved = Number(target.approved_amount_inr ?? target.approvedAmount ?? 0);
    const settled = Number(target.settled_amount_inr ?? target.settledAmount ?? 0);
    if (!(approved > 0)) throw new Error('This advance has no approved amount to settle.');
    const claimAmount = Number(claim.total_amount ?? claim.totalAmount ?? 0);
    if (!(claimAmount > 0)) throw new Error('The selected claim has no valid amount.');
    const updatedSettled = Math.min(approved, settled + claimAmount);
    const status = updatedSettled >= approved ? 'SETTLED' : 'PARTIALLY_SETTLED';
    const updated: AdvanceRequest = { ...target, settled_amount_inr: updatedSettled, settlement_status: status, status };
    writeJSON(MOCK_ADVANCES_KEY, advances.map((item) => item.id === id ? updated : item));
    return { advance: updated };
  }
  try {
    const { data } = await client.post<AdvanceSettlementResult>(`/expenses/advances/${encodeURIComponent(id)}/settle`, { claimId });
    return data;
  } catch (error) { return throwApi(error, 'Unable to settle advance.'); }
}
export async function decideAdvance(id: string, stage: 'rm' | 'finance' | 'admin', decision: 'approve' | 'reject', comment = ''): Promise<AdvanceRequest> {
  if (useMockData) {
    const actor = getCurrentUser(); const requests = readJSON<AdvanceRequest[]>(MOCK_ADVANCES_KEY, []); const target = requests.find((item) => item.id === id);
    if (!actor || !target) throw new Error('Advance request not found.');
    const manager = getAllEmployees().find((person) => person.employeeId === target.employeeId);
    if (stage === 'admin' && !isAdminUser(actor)) throw new Error('Only Admin users can review HR advance requests.');
    if (stage === 'admin' && !isHrUser(manager) && (manager?.reportingManagerId ?? manager?.managerId) !== actor.id) throw new Error('Only HR advances or requests assigned to you can be reviewed in this queue.');
    if (stage === 'rm' && ((!isManagerUser(actor) && !isAdminUser(actor)) || (manager?.reportingManagerId ?? manager?.managerId) !== actor.id)) throw new Error('Only the assigned Reporting Manager can review this request.');
    if (stage === 'finance' && !isHrUser(actor)) throw new Error('Only Finance approvers can review this request.');
    const field = stage === 'finance' ? 'finance_status' : 'rm_status';
    if (String(target[field]).toUpperCase() !== 'PENDING') throw new Error('This request is not awaiting this approval stage.');
    const updated = { ...target, [field]: decision === 'approve' ? 'APPROVED' : 'REJECTED', status: decision === 'reject' ? 'REJECTED' : stage === 'rm' ? 'PENDING' : 'APPROVED', ...(comment ? { rejectionComment: comment } : {}) };
    writeJSON(MOCK_ADVANCES_KEY, requests.map((item) => item.id === id ? updated : item)); return updated;
  }
  try { const path = stage === 'admin' ? `/admin/approvals/advances/${encodeURIComponent(id)}/${decision}` : `/expenses/advances/${encodeURIComponent(id)}/${stage}/${decision}`; const { data } = await client.patch<AdvanceRequest>(path, comment.trim() ? { comment: comment.trim() } : {}); return data; }
  catch (error) { return throwApi(error, `Unable to ${decision} advance request.`); }
}
export async function getPendingManagedClaims() {
  if (useMockData) {
    const actor = getCurrentUser();
    if (!actor) throw new Error('Sign in to view claim approvals.');
    const employees = getAllEmployees().filter((person) => (person.reportingManagerId ?? person.managerId) === actor.id);
    const employeeIds = new Set(employees.map((person) => person.employeeId));
    return readMockClaims().filter((claim) => employeeIds.has(String(claim.employeeId)) && String(claim.status).toUpperCase() === 'PENDING').map((claim) => { const person = employees.find((candidate) => candidate.employeeId === claim.employeeId); return { ...claim, employeeName: claim.employeeName ?? (person ? `${person.firstName} ${person.lastName}` : undefined) }; });
  }
  try { const { data } = await client.get<ExpenseClaim[] | { data: ExpenseClaim[] }>('/expenses/claims', { params: { status: 'PENDING' } }); return unwrap(data).data; }
  catch (error) { return throwApi(error, 'Unable to load pending claims.'); }
}
export async function getFinanceApprovalClaims(): Promise<ExpenseClaim[]> {
  const visible = (claim: ExpenseClaim) => String(claim.rm_status ?? claim.rmStatus).toUpperCase() === 'APPROVED' && (['PENDING', 'APPROVED'].includes(String(claim.finance_status ?? claim.financeStatus).toUpperCase()) || String(claim.status).toUpperCase() === 'PAID');
  if (useMockData) return readMockClaims().filter(visible);
  try { const { data } = await client.get<ExpenseClaim[] | { data: ExpenseClaim[] }>('/expenses/claims'); return unwrap(data).data.filter(visible); }
  catch (error) { return throwApi(error, 'Unable to load Finance approval claims.'); }
}
export async function decideFinanceClaim(id: string, decision: 'approve' | 'reject', comment = ''): Promise<ExpenseClaim> {
  if (!useMockData) {
    try { const { data } = await client.patch<ExpenseClaim>(`/expenses/claims/${encodeURIComponent(id)}/finance/${decision}`, comment.trim() ? { comment: comment.trim() } : {}); return data; }
    catch (error) { return throwApi(error, `Unable to ${decision} claim in Finance.`); }
  }
  const claims = readMockClaims(); const target = claims.find((claim) => claim.id === id);
  if (!target || String(target.rm_status ?? target.rmStatus).toUpperCase() !== 'APPROVED' || String(target.finance_status ?? target.financeStatus).toUpperCase() !== 'PENDING') throw new Error('Claim is not awaiting Finance approval.');
  const updated = { ...target, financeStatus: decision === 'approve' ? 'APPROVED' : 'REJECTED', status: decision === 'approve' ? 'APPROVED' : 'REJECTED', ...(decision === 'reject' ? { rejectionComment: comment } : {}) };
  writeMockClaims(claims.map((claim) => claim.id === id ? updated : claim)); return updated;
}
export async function payClaim(id: string, payment: ClaimPaymentInput): Promise<ExpenseClaim> {
  if (!payment.paymentDate || !payment.paymentReference.trim()) throw new Error('Payment date and reference are required.');
  if (!useMockData) {
    try { const { data } = await client.patch<ExpenseClaim>(`/expenses/claims/${encodeURIComponent(id)}/pay`, { paymentDate: payment.paymentDate, paymentReference: payment.paymentReference.trim() }); return data; }
    catch (error) { return throwApi(error, 'Unable to record payment.'); }
  }
  const claims = readMockClaims(); const target = claims.find((claim) => claim.id === id);
  if (!target || String(target.finance_status ?? target.financeStatus).toUpperCase() !== 'APPROVED') throw new Error('Only Finance-approved claims can be marked paid.');
  const updated = { ...target, status: 'PAID', paymentDate: payment.paymentDate, paymentReference: payment.paymentReference.trim() };
  writeMockClaims(claims.map((claim) => claim.id === id ? updated : claim)); return updated;
}
export async function decideClaim(id: string, decision: 'approve' | 'reject', comment: string) {
  if (useMockData) {
    if (decision === 'reject' && !comment.trim()) throw new Error('A rejection comment is required.');
    const actor = getCurrentUser();
    const claims = readMockClaims(); const claim = claims.find((item) => item.id === id);
    if (!actor || !claim) throw new Error('Claim not found.');
    const employee = getAllEmployees().find((person) => person.employeeId === claim.employeeId);
    if (!employee || (employee.reportingManagerId ?? employee.managerId) !== actor.id) throw new Error('You can only process claims submitted by your managed employees.');
    if (String(claim.status).toUpperCase() !== 'PENDING') throw new Error('Only pending claims can be processed.');
    const status: ExpenseStatus = decision === 'approve' ? 'Approved' : 'Rejected';
    const updated: ExpenseClaim = { ...claim, status, rmStatus: status.toUpperCase(), ...(decision === 'approve' ? { approvalComment: comment.trim() } : { rejectionComment: comment.trim() }), reviewedBy: actor.id, reviewedAt: new Date().toISOString() };
    writeMockClaims(claims.map((item) => item.id === id ? updated : item));
    setClaimExpenseStatus(employee.employeeId, (claim.items ?? claim.expenses ?? []).map((item) => item.id), status);
    return updated;
  }
  try {
    const suffix = decision === 'approve' ? 'approve' : 'reject';
    const { data } = await client.patch<ExpenseClaim>(`/expenses/claims/${encodeURIComponent(id)}/${suffix}`, comment.trim() ? { comment: comment.trim() } : {});
    return data;
  } catch (error) { return throwApi(error, `Unable to ${decision} claim.`); }
}
