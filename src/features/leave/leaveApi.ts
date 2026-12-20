import axios from 'axios';
import { cancelApplication, computeBalances, createApplication, getPolicyLedger, isPending, leaveTypes, readApplications, workingDays } from './leaveStore';
import type { LeaveApplication, LeaveApplicationInput, LeaveBalance, LeaveHistoryFilters, LeaveHistoryResult, LeaveType, LeavePolicyEvent, LeaveStats } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const leaveClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const unwrap = <T,>(data: T[] | { data: T[] }): T[] => (Array.isArray(data) ? data : data.data);
const byNewest = (a: LeaveApplication, b: LeaveApplication) => b.startDate.localeCompare(a.startDate);

/**
 * Every function takes the employeeId explicitly. In mock mode it selects that
 * employee's own records; with a real backend the employee is identified by the
 * auth token and the id is ignored (the server must enforce ownership).
 */
export async function getLeaveTypes(): Promise<LeaveType[]> {
  if (useMockData) return [...leaveTypes];
  const { data } = await leaveClient.get<LeaveType[] | { data: LeaveType[] }>('/leave/types');
  return unwrap(data);
}

export async function getLeaveBalance(employeeId: string, year = new Date().getFullYear()): Promise<LeaveBalance[]> {
  if (useMockData) return computeBalances(employeeId, year);
  const { data } = await leaveClient.get<LeaveBalance[] | { data: LeaveBalance[] }>('/leave/balance', { params: { year } });
  return unwrap(data);
}

export async function getLeaveStats(employeeId: string, year = new Date().getFullYear()): Promise<LeaveStats> {
  const types = new Map(leaveTypes.map((type) => [type.id, type.name]));
  const byType = new Map<string, number>(); const byWeekday = new Map<string, number>(); const byMonth = new Map<string, number>();
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // Use the same employee-scoped, final-approved records as the leave history.
  // In real API mode this endpoint relies on the auth token for ownership.
  for (const application of await getApprovedLeaveRecords(employeeId)) {
    if (!application.startDate.startsWith(String(year))) continue;
    const typeName = types.get(application.leaveTypeId) ?? application.leaveTypeId;
    byType.set(typeName, (byType.get(typeName) ?? 0) + workingDays(application));
    const start = new Date(`${application.startDate}T12:00:00`); const end = new Date(`${application.endDate}T12:00:00`);
    for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      const weekday = weekdays[day.getDay()]; const month = monthNames[day.getMonth()];
      byWeekday.set(weekday, (byWeekday.get(weekday) ?? 0) + 1);
      byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
    }
  }
  const points = (counts: Map<string, number>) => [...counts].map(([name, count]) => ({ name, count }));
  return { leaveTypeDistribution: points(byType), weeklyLeavePattern: points(byWeekday), monthlyLeaveStatistics: points(byMonth) };
}

const statusValue = (status?: LeaveHistoryFilters['status']) => {
  const value = status?.toLocaleUpperCase();
  return value?.startsWith('PENDING') ? 'PENDING' : value;
};

export async function getLeaveHistory(employeeId: string, filters: LeaveHistoryFilters = {}): Promise<LeaveHistoryResult> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.max(1, filters.limit ?? 10);
  if (useMockData) {
    const status = statusValue(filters.status);
    const filtered = [...readApplications(employeeId)].sort(byNewest).filter((item) =>
      (!filters.type || filters.type === 'all' || item.leaveTypeId === filters.type) &&
      (!status || status === 'ALL' || (status === 'PENDING' ? isPending(item.status) : status === (item.status ?? 'Pending').toLocaleUpperCase())),
    );
    return { data: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit) } };
  }
  const params: Record<string, string | number> = { page, limit };
  if (filters.type && filters.type !== 'all') params.type = filters.type;
  if (filters.status && filters.status !== 'all') params.status = filters.status;
  const { data } = await leaveClient.get<LeaveApplication[] | LeaveHistoryResult>('/leave/history', { params });
  if (Array.isArray(data)) return { data };
  return { data: data.data, pagination: data.pagination };
}

export async function getPendingLeave(employeeId: string): Promise<LeaveApplication[]> {
  if (useMockData) return [...readApplications(employeeId)].filter((item) => isPending(item.status)).sort(byNewest);
  const { data } = await leaveClient.get<LeaveApplication[] | { data: LeaveApplication[] }>('/leave/pending');
  return unwrap(data);
}

/** Returns only final-approved requests for the signed-in employee. */
export async function getApprovedLeaveRecords(employeeId: string): Promise<LeaveApplication[]> {
  if (useMockData) return readApplications(employeeId).filter((item) => item.status?.toUpperCase() === 'APPROVED');
  const { data } = await leaveClient.get<LeaveApplication[] | { data: LeaveApplication[] }>('/leave/approved');
  return unwrap(data).filter((item) => item.status?.toUpperCase() === 'APPROVED');
}

export async function applyLeave(employeeId: string, payload: LeaveApplicationInput): Promise<LeaveApplication> {
  if (useMockData) return createApplication(employeeId, payload);
  const { data } = await leaveClient.post<LeaveApplication>('/leave/apply', payload);
  return data;
}

export async function cancelLeave(employeeId: string, id: string): Promise<LeaveApplication> {
  if (useMockData) return cancelApplication(employeeId, id);
  const { data } = await leaveClient.delete<LeaveApplication>(`/leave/${id}/cancel`);
  return data;
}

/** Mock deductions are derived only from final approval records with a real approval timestamp. */
export async function getLeavePolicyLedger(employeeId: string, leaveTypeId: string): Promise<LeavePolicyEvent[]> {
  if (useMockData) return getPolicyLedger(employeeId, leaveTypeId);
  const { data } = await leaveClient.get<LeavePolicyEvent[] | { data: LeavePolicyEvent[] }>(`/leave/policy/${encodeURIComponent(leaveTypeId)}`);
  return unwrap(data);
}
