/**
 * Mock persistence for leave. One localStorage record PER EMPLOYEE.
 * Balances are never stored: they are calculated from the employee's entitlement
 * (leaveBalances.json) minus the days in THEIR OWN leave applications, so the
 * balance can never drift out of sync with the history.
 */
import leaveTypesData from '../../data/leaveTypes.json';
import leaveBalancesData from '../../data/leaveBalances.json';
import leaveHistoryData from '../../data/leaveHistory.json';
import { countWeekdays } from '../../utils/date';
import { hasKey, readJSON, storageKey, writeJSON } from '../../utils/storage';
import { getAllEmployees, getCurrentUser, isAdminUser, isHrUser, isManagerUser } from '../auth/auth';
import { notifyUser } from '../notifications/notificationStore';
import type { LeaveApplication, LeaveApplicationInput, LeaveBalance, LeaveType, LeaveApprovalHistory, LeaveApprovalStage, LeaveApprovalFilters, LeaveApprovalResult, LeavePolicyEvent } from './types';

const DOMAIN = 'leave';
const DEFAULT_ENTITLEMENT: Record<string, number> = { LT001: 12, LT002: 8, LT003: 15 };
const entitlements = (leaveBalancesData as { entitlements: Record<string, Record<string, number>> }).entitlements;

export const leaveTypes: LeaveType[] = leaveTypesData as LeaveType[];

const initialApprovals = (rm: LeaveApprovalHistory['rm']['status'], hr: LeaveApprovalHistory['hr']['status'], md: LeaveApprovalHistory['md']['status']): LeaveApprovalHistory => ({
  rm: { status: rm, approverId: null, approvedAt: null, rejectedAt: null, rejectionReason: null },
  hr: { status: hr, approverId: null, approvedAt: null, rejectedAt: null, rejectionReason: null },
  md: { status: md, approverId: null, approvedAt: null, rejectedAt: null, rejectionReason: null },
});
const hrAuthority = () => getAllEmployees().find((user) => isHrUser(user) && user.status === 'Active');
const adminAuthority = () => getAllEmployees().find((user) => isAdminUser(user) && user.status === 'Active');
function initializeWorkflow(application: LeaveApplication): LeaveApplication {
  if (application.approvalStage) return application;
  if (!isPending(application.status)) return { ...application, approvalStage: ['Approved', 'APPROVED'].includes(application.status ?? '') ? 'COMPLETE' : ['Rejected', 'REJECTED'].includes(application.status ?? '') ? 'REJECTED' : 'CANCELLED', currentApproverId: null, approvals: initialApprovals('NOT_RECORDED', 'NOT_RECORDED', 'NOT_RECORDED') };
  const applicant = getAllEmployees().find((user) => user.employeeId === application.employeeId);
  if (!applicant) return application;
  if (isHrUser(applicant)) {
    const md = adminAuthority();
    return { ...application, status: 'PENDING_MD', approvalStage: 'MD', currentApproverId: md?.id ?? null, approvals: { ...initialApprovals('NOT_REQUIRED', 'NOT_REQUIRED', 'PENDING'), md: { status: 'PENDING', approverId: md?.id ?? null, approvedAt: null, rejectedAt: null, rejectionReason: null } } };
  }
  const managerId = applicant.reportingManagerId ?? applicant.managerId ?? null;
  const hr = hrAuthority();
  const base = initialApprovals('PENDING', 'NOT_REQUIRED', 'NOT_REQUIRED');
  return { ...application, status: 'PENDING_RM', approvalStage: 'RM', currentApproverId: managerId, approvals: { ...base, rm: { ...base.rm, approverId: managerId }, hr: { ...base.hr, approverId: hr?.id ?? null } } };
}

export function readApplications(employeeId: string): LeaveApplication[] {
  const key = storageKey(DOMAIN, employeeId);
  if (!hasKey(key)) {
    const seed = (leaveHistoryData as LeaveApplication[]).filter((item) => item.employeeId === employeeId).map(initializeWorkflow);
    writeJSON(key, seed);
    return seed;
  }
  const existing = readJSON<LeaveApplication[]>(key, []);
  const migrated = existing.map(initializeWorkflow);
  if (migrated.some((item, index) => item !== existing[index])) writeApplications(employeeId, migrated);
  return migrated;
}

function writeApplications(employeeId: string, items: LeaveApplication[]) {
  writeJSON(storageKey(DOMAIN, employeeId), items);
}

export function workingDays(application: Pick<LeaveApplicationInput, 'startDate' | 'endDate' | 'halfDay'>): number {
  const days = countWeekdays(application.startDate, application.endDate);
  return application.halfDay && application.startDate === application.endDate ? 0.5 : days;
}

export function computeBalances(employeeId: string, year: number): LeaveBalance[] {
  const applications = readApplications(employeeId).filter((item) => item.startDate.startsWith(String(year)));
  const quota = entitlements[employeeId] ?? DEFAULT_ENTITLEMENT;
  return leaveTypes.map((type) => {
    const ofType = applications.filter((item) => item.leaveTypeId === type.id);
    const used = ofType.filter((item) => ['APPROVED', 'Approved'].includes(item.status ?? '')).reduce((sum, item) => sum + workingDays(item), 0);
    const pending = ofType.filter((item) => isPending(item.status)).reduce((sum, item) => sum + workingDays(item), 0);
    const accrued = quota[type.id] ?? 0;
    return { leaveTypeId: type.id, leaveTypeName: type.name, accrued, used, pending, balanceRemaining: accrued - used - pending };
  });
}

export function isPending(status?: string): boolean { return ['Pending', 'PENDING', 'PENDING_RM', 'PENDING_HR', 'PENDING_MD'].includes(status ?? 'Pending'); }

export function createApplication(employeeId: string, input: LeaveApplicationInput): LeaveApplication {
  const signedInUser = getCurrentUser();
  if (!signedInUser || signedInUser.employeeId !== employeeId) throw new Error('You can only submit a leave application for your signed-in account.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) throw new Error('Enter valid leave dates.');
  const parsedStart = new Date(`${input.startDate}T00:00:00`);
  const parsedEnd = new Date(`${input.endDate}T00:00:00`);
  const isSameDate = (date: Date, value: string) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` === value;
  if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || !isSameDate(parsedStart, input.startDate) || !isSameDate(parsedEnd, input.endDate)) throw new Error('Enter valid leave dates.');
  if (input.endDate < input.startDate) throw new Error('End date cannot be before the start date.');
  if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) {
    throw new Error('Leave cannot span two calendar years. Please apply separately for each year.');
  }
  const days = workingDays(input);
  if (days === 0) throw new Error('The selected dates fall only on weekends. Please choose working days.');

  const existing = readApplications(employeeId);
  const overlaps = existing.some((item) => (isPending(item.status) || ['Approved', 'APPROVED'].includes(item.status ?? '')) && item.startDate <= input.endDate && item.endDate >= input.startDate);
  if (overlaps) throw new Error('You already have a leave application that overlaps these dates.');

  const balance = computeBalances(employeeId, Number(input.startDate.slice(0, 4))).find((item) => item.leaveTypeId === input.leaveTypeId);
  if (!balance) throw new Error('Unknown leave type.');
  if (days > balance.balanceRemaining) {
    throw new Error(`Insufficient ${balance.leaveTypeName} balance: you need ${days} day(s) but only ${balance.balanceRemaining} remain.`);
  }

  const applicant = getAllEmployees().find((user) => user.employeeId === employeeId);
  if (!applicant) throw new Error('Employee account not found.');
  let status: LeaveApplication['status']; let approvalStage: LeaveApprovalStage; let currentApproverId: string | null; let approvals: LeaveApprovalHistory;
  if (isAdminUser(applicant)) throw new Error('Leave applications for the Admin account require an alternate MD approver.');
  if (isHrUser(applicant)) {
    const admin = adminAuthority(); if (!admin || admin.employeeId === employeeId) throw new Error('No eligible Admin approver is configured.');
    status = 'PENDING_MD'; approvalStage = 'MD'; currentApproverId = admin.id; approvals = { ...initialApprovals('NOT_REQUIRED', 'NOT_REQUIRED', 'PENDING'), md: { status: 'PENDING', approverId: admin.id, approvedAt: null, rejectedAt: null, rejectionReason: null } };
    notifyUser(admin.id, `${applicant.firstName} ${applicant.lastName} submitted leave for MD approval.`);
  } else {
    const assignedManagerId = applicant.reportingManagerId ?? applicant.managerId;
    const manager = getAllEmployees().find((user) => user.id === assignedManagerId && (isManagerUser(user) || isAdminUser(user)) && user.status === 'Active');
    if (!manager || manager.employeeId === employeeId) throw new Error('A valid Reporting Manager must be assigned before applying for leave.');
    if (isAdminUser(manager)) {
      status = 'PENDING_MD'; approvalStage = 'MD'; currentApproverId = manager.id;
      approvals = { ...initialApprovals('NOT_REQUIRED', 'NOT_REQUIRED', 'PENDING'), md: { status: 'PENDING', approverId: manager.id, approvedAt: null, rejectedAt: null, rejectionReason: null } };
      notifyUser(manager.id, `${applicant.firstName} ${applicant.lastName} submitted a leave request for MD approval.`);
    } else {
      const hr = hrAuthority(); if (!hr || hr.employeeId === employeeId) throw new Error('No eligible HR approval authority is configured.');
      status = 'PENDING_RM'; approvalStage = 'RM'; currentApproverId = manager.id;
      const base = initialApprovals('PENDING', 'NOT_REQUIRED', 'NOT_REQUIRED');
      approvals = { ...base, rm: { ...base.rm, approverId: manager.id }, hr: { ...base.hr, approverId: hr.id } };
      notifyUser(manager.id, `${applicant.firstName} ${applicant.lastName} submitted a leave request for your review.`);
    }
  }
  const application: LeaveApplication = { ...input, id: `LA-${employeeId.slice(-4)}-${Date.now()}`, employeeId, status, approvalStage, currentApproverId, approvals, createdAt: new Date().toISOString() };
  writeApplications(employeeId, [application, ...existing]);
  return application;
}

export type LeaveApprovalLevel = 'rm' | 'hr' | 'md';
export function listLeaveApprovals(level: LeaveApprovalLevel, filters: LeaveApprovalFilters = {}): LeaveApprovalResult {
  const actorId = getCurrentUser()?.id;
  if (!actorId) throw new Error('Sign in to view leave approvals.');
  const actor = getAllEmployees().find((user) => user.id === actorId);
  if (!actor) throw new Error('Approver account not found.');
  if (level === 'rm' && !isManagerUser(actor)) throw new Error('Only Reporting Managers can access this inbox.');
  if (level === 'hr' && !isHrUser(actor)) throw new Error('Only HR users can access this inbox.');
  if (level === 'md' && !isAdminUser(actor)) throw new Error('Only Admin users can access this inbox.');
  const expected = level === 'rm' ? 'PENDING_RM' : level === 'hr' ? 'PENDING_HR' : 'PENDING_MD';
  const expectedStage = level.toUpperCase() as 'RM' | 'HR' | 'MD';
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.max(1, Math.min(100, filters.limit ?? 10));
  const filtered = getAllEmployees().flatMap((person) => readApplications(person.employeeId))
    .filter((item) => item.status === expected && item.approvalStage === expectedStage && item.currentApproverId === actorId && item.employeeId !== actor.employeeId)
    .filter((item) => !filters.fromDate || item.startDate >= filters.fromDate)
    .filter((item) => !filters.toDate || item.startDate <= filters.toDate)
    .filter((item) => !filters.type || filters.type === 'all' || item.leaveTypeId === filters.type)
    .filter((item) => !filters.status || filters.status === 'all' || item.status === filters.status)
    .sort((a, b) => (b.createdAt ?? b.startDate).localeCompare(a.createdAt ?? a.startDate));
  const totalPages = Math.ceil(filtered.length / limit);
  return { data: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length, totalPages } };
}

export function decideLeaveApproval(id: string, level: LeaveApprovalLevel, decision: 'approve' | 'reject', reason = ''): LeaveApplication {
  const cleanReason = reason.trim();
  if (decision === 'reject' && !cleanReason) throw new Error('A rejection reason is required.');
  const actorId = getCurrentUser()?.id;
  if (!actorId) throw new Error('Sign in to process this leave request.');
  const actor = getAllEmployees().find((user) => user.id === actorId);
  if (!actor) throw new Error('Approver account not found.');
  if ((level === 'rm' && !isManagerUser(actor)) || (level === 'hr' && !isHrUser(actor)) || (level === 'md' && !isAdminUser(actor))) throw new Error('Your role cannot process this approval stage.');
  const target = getAllEmployees().flatMap((person) => readApplications(person.employeeId).map((application) => ({ person, application }))).find(({ application }) => application.id === id);
  if (!target) throw new Error('Leave application not found.');
  const { person, application } = target;
  const expectedStatus = level === 'rm' ? 'PENDING_RM' : level === 'hr' ? 'PENDING_HR' : 'PENDING_MD';
  const expectedStage = level.toUpperCase() as 'RM' | 'HR' | 'MD';
  if (person.id === actor.id || person.employeeId === actor.employeeId) throw new Error('You cannot approve your own leave application.');
  if (application.status !== expectedStatus || application.approvalStage !== expectedStage || application.currentApproverId !== actorId) throw new Error('This request is not assigned to you at the current approval stage.');
  const now = new Date().toISOString();
  const approvals = application.approvals ?? initialApprovals('NOT_RECORDED', 'NOT_RECORDED', 'NOT_RECORDED');
  const key = level;
  if (approvals[key].status === 'APPROVED' || approvals[key].status === 'REJECTED') throw new Error('This approval decision has already been recorded.');
  const nextDecision = { ...approvals[key], status: decision === 'approve' ? 'APPROVED' as const : 'REJECTED' as const, approverId: actorId, approvedAt: decision === 'approve' ? now : null, rejectedAt: decision === 'reject' ? now : null, rejectionReason: decision === 'reject' ? cleanReason : null };
  const nextApprovals = { ...approvals, [key]: nextDecision };
  let updated: LeaveApplication;
  if (decision === 'reject') {
    updated = { ...application, status: 'REJECTED', approvalStage: 'REJECTED', currentApproverId: null, approvals: nextApprovals, rejectedBy: actorId, rejectedAt: now, rejectedAtStage: level.toUpperCase() as 'RM' | 'HR' | 'MD', rejectionReason: cleanReason };
    notifyUser(person.id, `Your leave request was rejected by ${level.toUpperCase()}: ${cleanReason}`);
  } else if (level === 'rm') {
    const hr = hrAuthority();
    if (!hr || hr.employeeId === person.employeeId) throw new Error('No eligible HR approval authority is configured.');
    const hrDecision = { ...nextApprovals.hr, status: 'PENDING' as const, approverId: hr.id };
    updated = { ...application, status: 'PENDING_HR', approvalStage: 'HR', currentApproverId: hr.id, approvals: { ...nextApprovals, hr: hrDecision } };
    notifyUser(hr.id, `${person.firstName} ${person.lastName}'s leave request is waiting for HR approval.`);
    notifyUser(person.id, 'Your Reporting Manager approved your leave request. It is now waiting for HR approval.');
  } else {
    updated = { ...application, status: 'APPROVED', approvalStage: 'COMPLETE', currentApproverId: null, approvals: nextApprovals, approvedBy: actorId, approvedAt: now };
    notifyUser(person.id, `Your leave request was fully approved by ${level.toUpperCase()}.`);
  }
  writeApplications(person.employeeId, readApplications(person.employeeId).map((item) => item.id === id ? updated : item));
  return updated;
}

export function cancelApplication(employeeId: string, id: string): LeaveApplication {
  const actor = getCurrentUser();
  if (!actor || actor.employeeId !== employeeId) throw new Error('You can only cancel leave applications from your signed-in account.');
  const existing = readApplications(employeeId);
  const target = existing.find((item) => item.id === id);
  if (!target) throw new Error('Leave application not found.');
  if (!isPending(target.status)) throw new Error('Only pending applications can be cancelled.');
  const updated: LeaveApplication = { ...target, status: 'CANCELLED', approvalStage: 'CANCELLED', currentApproverId: null, cancelledAt: new Date().toISOString() };
  writeApplications(employeeId, existing.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function getPolicyLedger(employeeId: string, leaveTypeId: string): LeavePolicyEvent[] {
  const events: LeavePolicyEvent[] = [];
  readApplications(employeeId).forEach((application) => {
    if (application.leaveTypeId !== leaveTypeId) return;
    const days = workingDays(application);
    if (['APPROVED', 'Approved'].includes(application.status ?? '')) {
      const hasApprovalDate = Boolean(application.approvedAt);
      // Older seeded/API records may omit approval timestamps. Keep those
      // approved deductions visible and use the leave end date as a fallback.
      events.push({ id: `DEDUCTION-${application.id}`, leaveTypeId, type: 'DEDUCTION', date: application.approvedAt ?? application.endDate, days, description: `Approved leave: ${application.reason}${hasApprovalDate ? '' : ' (approval date unavailable; leave end date shown)'}` });
    }
    if (application.status === 'CANCELLED' && application.cancelledAt) {
      events.push({ id: `CANCELLATION-${application.id}`, leaveTypeId, type: 'CANCELLATION', date: application.cancelledAt, days, description: `Cancelled leave request: ${application.reason}` });
    }
  });
  return events.sort((a, b) => a.date.localeCompare(b.date));
}
