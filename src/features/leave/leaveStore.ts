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
import type { LeaveApplication, LeaveApplicationInput, LeaveBalance, LeaveType } from './types';

const DOMAIN = 'leave';
const DEFAULT_ENTITLEMENT: Record<string, number> = { LT001: 12, LT002: 8, LT003: 15 };
const entitlements = (leaveBalancesData as { entitlements: Record<string, Record<string, number>> }).entitlements;

export const leaveTypes: LeaveType[] = leaveTypesData as LeaveType[];

export function readApplications(employeeId: string): LeaveApplication[] {
  const key = storageKey(DOMAIN, employeeId);
  if (!hasKey(key)) {
    const seed = (leaveHistoryData as LeaveApplication[]).filter((item) => item.employeeId === employeeId);
    writeJSON(key, seed);
    return seed;
  }
  return readJSON<LeaveApplication[]>(key, []);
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
    const used = ofType.filter((item) => item.status === 'Approved').reduce((sum, item) => sum + workingDays(item), 0);
    const pending = ofType.filter((item) => (item.status ?? 'Pending') === 'Pending').reduce((sum, item) => sum + workingDays(item), 0);
    const accrued = quota[type.id] ?? 0;
    return { leaveTypeId: type.id, leaveTypeName: type.name, accrued, used, pending, balanceRemaining: accrued - used - pending };
  });
}

export function createApplication(employeeId: string, input: LeaveApplicationInput): LeaveApplication {
  if (input.endDate < input.startDate) throw new Error('End date cannot be before the start date.');
  if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) {
    throw new Error('Leave cannot span two calendar years. Please apply separately for each year.');
  }
  const days = workingDays(input);
  if (days === 0) throw new Error('The selected dates fall only on weekends. Please choose working days.');

  const existing = readApplications(employeeId);
  const overlaps = existing.some(
    (item) => (item.status === 'Pending' || item.status === 'Approved') && item.startDate <= input.endDate && item.endDate >= input.startDate
  );
  if (overlaps) throw new Error('You already have a leave application that overlaps these dates.');

  const balance = computeBalances(employeeId, Number(input.startDate.slice(0, 4))).find((item) => item.leaveTypeId === input.leaveTypeId);
  if (!balance) throw new Error('Unknown leave type.');
  if (days > balance.balanceRemaining) {
    throw new Error(`Insufficient ${balance.leaveTypeName} balance: you need ${days} day(s) but only ${balance.balanceRemaining} remain.`);
  }

  const application: LeaveApplication = { ...input, id: `LA-${employeeId.slice(-4)}-${Date.now()}`, employeeId, status: 'Pending' };
  writeApplications(employeeId, [application, ...existing]);
  return application;
}

export function cancelApplication(employeeId: string, id: string): LeaveApplication {
  const existing = readApplications(employeeId);
  const target = existing.find((item) => item.id === id);
  if (!target) throw new Error('Leave application not found.');
  if ((target.status ?? 'Pending') !== 'Pending') throw new Error('Only pending applications can be cancelled.');
  const updated: LeaveApplication = { ...target, status: 'Cancelled' };
  writeApplications(employeeId, existing.map((item) => (item.id === id ? updated : item)));
  return updated;
}
