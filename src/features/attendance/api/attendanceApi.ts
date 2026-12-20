import axios from 'axios';
import {
  cancelPartialDayRequest,
  clockInEmployee,
  clockOutEmployee,
  getEmployeeLogs,
  getRegularizationBalance,
  listTeamPartialDayRequests,
  listTeamRegularizationRequests,
  reviewPartialDayRequest,
  reviewRegularizationRequest,
  savePartialDayRequest,
  saveRegularizationRequest,
} from './mockAttendanceStore';
import type {
  AttendanceLogRecord,
  PartialDayRequestInput,
  PartialDayRequestRecord,
  RegularizationBalance,
  RegularizationRequestInput,
  RegularizationRequestRecord,
  TeamPartialDayRequest,
  TeamRegularizationRequest,
  WorkMode,
} from '../types/attendance.types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  headers: { 'Content-Type': 'application/json' },
});

export async function createPartialDay(employeeId: string, payload: PartialDayRequestInput): Promise<PartialDayRequestRecord> {
  if (useMockData) return savePartialDayRequest(employeeId, payload);
  const { data } = await client.post<PartialDayRequestRecord>('/attendance/partial-day', payload); // 422 on quota
  return data;
}

export async function createRegularization(employeeId: string, payload: RegularizationRequestInput): Promise<RegularizationRequestRecord> {
  if (useMockData) return saveRegularizationRequest(employeeId, payload);
  const { data } = await client.post<RegularizationRequestRecord>('/attendance/regularization', payload);
  return data;
}

export async function fetchLogs(employeeId: string, from: string, to: string): Promise<AttendanceLogRecord[]> {
  if (useMockData) return getEmployeeLogs(employeeId, from, to);
  const { data } = await client.get<AttendanceLogRecord[]>('/attendance/logs', { params: { employeeId, from, to } });
  return data;
}

export async function clockIn(employeeId: string, mode: WorkMode): Promise<AttendanceLogRecord> {
  if (useMockData) return clockInEmployee(employeeId, mode);
  const { data } = await client.post<AttendanceLogRecord>('/attendance/clock-in', { mode });
  return data;
}

export async function clockOut(employeeId: string): Promise<AttendanceLogRecord> {
  if (useMockData) return clockOutEmployee(employeeId);
  const { data } = await client.post<AttendanceLogRecord>('/attendance/clock-out');
  return data;
}

/** GET /attendance/regularization/balance - how much of the monthly TYPE_A / TYPE_B quota is used. */
export async function fetchRegularizationBalance(employeeId: string, month?: string): Promise<RegularizationBalance> {
  if (useMockData) return getRegularizationBalance(employeeId, month);
  const { data } = await client.get<RegularizationBalance>('/attendance/regularization/balance', { params: { employeeId, month } });
  return data;
}

/** PATCH /attendance/partial-day/:id/cancel - owner cancels own pending request. */
export async function cancelPartialDay(employeeId: string, requestId: string): Promise<PartialDayRequestRecord> {
  if (useMockData) return cancelPartialDayRequest(employeeId, requestId);
  const { data } = await client.patch<PartialDayRequestRecord>(`/attendance/partial-day/${requestId}/cancel`);
  return data;
}

/** GET /attendance/partial-day/team - requests of the manager's team. */
export async function fetchTeamPartialDay(): Promise<TeamPartialDayRequest[]> {
  if (useMockData) return listTeamPartialDayRequests();
  const { data } = await client.get<TeamPartialDayRequest[]>('/attendance/partial-day/team');
  return data;
}

/** PATCH /attendance/partial-day/:id/approve  or  /reject */
export async function reviewPartialDay(
  requestId: string,
  employeeId: string,
  decision: 'APPROVED' | 'REJECTED',
  rejectionReason?: string
): Promise<PartialDayRequestRecord> {
  if (useMockData) return reviewPartialDayRequest(requestId, employeeId, decision, rejectionReason);
  const action = decision === 'APPROVED' ? 'approve' : 'reject';
  const { data } = await client.patch<PartialDayRequestRecord>(`/attendance/partial-day/${requestId}/${action}`, { rejection_reason: rejectionReason });
  return data;
}

export async function fetchTeamRegularization(): Promise<TeamRegularizationRequest[]> {
  if (useMockData) return listTeamRegularizationRequests();
  const { data } = await client.get<TeamRegularizationRequest[]>('/attendance/regularization/team');
  return data;
}

export async function reviewRegularization(
  requestId: string,
  employeeId: string,
  decision: 'APPROVED' | 'REJECTED',
  rejectionReason?: string
): Promise<RegularizationRequestRecord> {
  if (useMockData) return reviewRegularizationRequest(requestId, employeeId, decision, rejectionReason);
  const action = decision === 'APPROVED' ? 'approve' : 'reject';
  const { data } = await client.patch<RegularizationRequestRecord>(`/attendance/regularization/${requestId}/${action}`, {
    rejection_reason: rejectionReason,
  });
  return data;
}