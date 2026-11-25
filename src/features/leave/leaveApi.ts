import axios from 'axios';
import usersData from '../../data/users.json';
import leaveTypesData from '../../data/leaveTypes.json';
import leaveBalancesData from '../../data/leaveBalances.json';
import leaveHistoryData from '../../data/leaveHistory.json';
import { getCurrentUser } from '../auth/auth';
import type { LeaveApplication, LeaveBalance, LeaveType } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const leaveClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const STORAGE_KEY = 'hrms_leave_records_v1';
type StoredLeave = LeaveApplication & { userId: string };
function currentUserId() { return getCurrentUser()?.id ?? 'USR-1001'; }
function readRecords(): StoredLeave[] {
  try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) return JSON.parse(saved) as StoredLeave[]; } catch { /* use seed data */ }
  const seed = (usersData as {id: string}[]).flatMap((user) => (leaveHistoryData as LeaveApplication[]).map((item) => ({ ...item, id: `${item.id}-${user.id}`, userId: user.id })));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); return seed;
}
function saveRecords(records: StoredLeave[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
export async function getLeaveTypes(): Promise<LeaveType[]> {
  if (useMockData) return [...leaveTypesData];
  const { data } = await leaveClient.get<LeaveType[] | {data: LeaveType[]}>('/leave/types'); return Array.isArray(data) ? data : data.data;
}
export async function getLeaveBalance(): Promise<LeaveBalance[]> {
  if (useMockData) {
    const key = `hrms_leave_balances_${currentUserId()}`;
    try { const saved = localStorage.getItem(key); if (saved) return JSON.parse(saved) as LeaveBalance[]; } catch { /* seed defaults */ }
    const balances = (leaveBalancesData as LeaveBalance[]).map((item) => ({...item}));
    localStorage.setItem(key, JSON.stringify(balances)); return balances;
  }
  const { data } = await leaveClient.get<LeaveBalance[] | {data: LeaveBalance[]}>('/leave/balance'); return Array.isArray(data) ? data : data.data;
}
export async function applyLeave(payload: Omit<LeaveApplication, 'id'>): Promise<LeaveApplication> {
  if (useMockData) {
    const application: StoredLeave = { ...payload, id: `LA-${Date.now()}`, status: 'Pending', userId: currentUserId() };
    saveRecords([application, ...readRecords()]); return application;
  }
  const { data } = await leaveClient.post<LeaveApplication>('/leave/applications', payload); return data;
}
export async function getLeaveHistory(): Promise<LeaveApplication[]> {
  if (useMockData) return readRecords().filter((item) => item.userId === currentUserId()).map(({userId: _userId, ...item}) => item);
  const { data } = await leaveClient.get<LeaveApplication[] | {data: LeaveApplication[]}>('/leave/history'); return Array.isArray(data) ? data : data.data;
}
