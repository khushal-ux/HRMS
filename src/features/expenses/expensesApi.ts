import axios from 'axios';
import usersData from '../../data/users.json';
import expensesData from '../../data/expenses.json';
import categoriesData from '../../data/expenseCategories.json';
import { getCurrentUser } from '../auth/auth';
import type { Expense, ExpenseCategory } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const expensesClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const STORAGE_KEY = 'hrms_expense_records_v1';
type StoredExpense = Expense & { userId: string };
function currentUserId() { return getCurrentUser()?.id ?? 'USR-1001'; }
function readRecords(): StoredExpense[] {
  try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) return JSON.parse(saved) as StoredExpense[]; } catch { /* use seed data */ }
  const seed = (usersData as {id: string}[]).flatMap((user) => (expensesData as Expense[]).map((item) => ({ ...item, id: `${item.id}-${user.id}`, userId: user.id })));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); return seed;
}
function saveRecords(records: StoredExpense[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
export async function getExpenses(): Promise<Expense[]> {
  if (useMockData) return readRecords().filter((item) => item.userId === currentUserId()).map(({userId: _userId, ...item}) => item);
  const { data } = await expensesClient.get<Expense[] | {data: Expense[]}>('/expenses'); return Array.isArray(data) ? data : data.data;
}
export async function createExpense(payload: Omit<Expense, 'id'>): Promise<Expense> {
  if (useMockData) {
    const expense: StoredExpense = { ...payload, id: `EXP-${Date.now()}`, status: 'Pending', userId: currentUserId() };
    saveRecords([expense, ...readRecords()]); return expense;
  }
  const { data } = await expensesClient.post<Expense>('/expenses', payload); return data;
}
export async function updateExpense(id: string, payload: Partial<Expense>): Promise<Expense> {
  if (useMockData) {
    const records = readRecords(); const index = records.findIndex((item) => item.id === id && item.userId === currentUserId());
    if (index < 0) throw new Error('Expense not found');
    records[index] = { ...records[index], ...payload }; saveRecords(records); const {userId: _userId, ...result} = records[index]; return result;
  }
  const { data } = await expensesClient.put<Expense>(`/expenses/${id}`, payload); return data;
}
export async function deleteExpense(id: string): Promise<void> {
  if (useMockData) { saveRecords(readRecords().filter((item) => !(item.id === id && item.userId === currentUserId()))); return; }
  await expensesClient.delete(`/expenses/${id}`);
}
export async function getCategories(): Promise<ExpenseCategory[]> {
  if (useMockData) return [...categoriesData];
  const { data } = await expensesClient.get<ExpenseCategory[] | {data: ExpenseCategory[]}>('/expenses/categories'); return Array.isArray(data) ? data : data.data;
}
export async function uploadReceipt(file: File): Promise<{url: string}> {
  if (useMockData) return { url: URL.createObjectURL(file) };
  const formData = new FormData(); formData.append('receipt', file);
  const { data } = await expensesClient.post<{url: string}>('/expenses/receipts', formData, { headers: {'Content-Type': 'multipart/form-data'} }); return data;
}
