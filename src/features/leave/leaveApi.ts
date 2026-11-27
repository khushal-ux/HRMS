import axios from 'axios';
import { cancelApplication, computeBalances, createApplication, leaveTypes, readApplications } from './leaveStore';
import type { LeaveApplication, LeaveApplicationInput, LeaveBalance, LeaveHistoryFilters, LeaveHistoryResult, LeaveType } from './types';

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

const statusValue = (status?: LeaveHistoryFilters['status']) => status?.toLocaleUpperCase();

export async function getLeaveHistory(employeeId: string, filters: LeaveHistoryFilters = {}): Promise<LeaveHistoryResult> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.max(1, filters.limit ?? 10);
  if (useMockData) {
    const status = statusValue(filters.status);
    const filtered = [...readApplications(employeeId)].sort(byNewest).filter((item) =>
      (!filters.type || filters.type === 'all' || item.leaveTypeId === filters.type) &&
      (!status || status === 'ALL' || status === (item.status ?? 'Pending').toLocaleUpperCase()),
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
  if (useMockData) return [...readApplications(employeeId)].filter((item) => (item.status ?? 'Pending') === 'Pending').sort(byNewest);
  const { data } = await leaveClient.get<LeaveApplication[] | { data: LeaveApplication[] }>('/leave/pending');
  return unwrap(data);
}

export async function applyLeave(employeeId: string, payload: LeaveApplicationInput): Promise<LeaveApplication> {
  if (useMockData) return createApplication(employeeId, payload);
  const { data } = await leaveClient.post<LeaveApplication>('/leave/applications', payload);
  return data;
}

export async function cancelLeave(employeeId: string, id: string): Promise<LeaveApplication> {
  if (useMockData) return cancelApplication(employeeId, id);
  const { data } = await leaveClient.post<LeaveApplication>(`/leave/applications/${id}/cancel`);
  return data;
}
