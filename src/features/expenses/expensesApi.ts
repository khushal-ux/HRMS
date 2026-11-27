import axios from 'axios';
import { addExpense, expenseCategories, patchExpense, readExpenses, removeExpense } from './expenseStore';
import type { Expense, ExpenseCategory, ExpenseInput } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const expensesClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const unwrap = <T,>(data: T[] | { data: T[] }): T[] => (Array.isArray(data) ? data : data.data);

/** In mock mode every call is scoped to `employeeId`; a real backend identifies the employee from the auth token. */
export async function getExpenses(employeeId: string): Promise<Expense[]> {
  if (useMockData) return [...readExpenses(employeeId)].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  const { data } = await expensesClient.get<Expense[] | { data: Expense[] }>('/expenses');
  return unwrap(data);
}

export async function createExpense(employeeId: string, payload: ExpenseInput): Promise<Expense> {
  if (useMockData) return addExpense(employeeId, payload);
  const { data } = await expensesClient.post<Expense>('/expenses', payload);
  return data;
}

export async function updateExpense(employeeId: string, id: string, payload: Partial<ExpenseInput>): Promise<Expense> {
  if (useMockData) return patchExpense(employeeId, id, payload);
  const { data } = await expensesClient.put<Expense>(`/expenses/${id}`, payload);
  return data;
}

export async function deleteExpense(employeeId: string, id: string): Promise<void> {
  if (useMockData) { removeExpense(employeeId, id); return; }
  await expensesClient.delete(`/expenses/${id}`);
}

export async function getCategories(): Promise<ExpenseCategory[]> {
  if (useMockData) return [...expenseCategories];
  const { data } = await expensesClient.get<ExpenseCategory[] | { data: ExpenseCategory[] }>('/expenses/categories');
  return unwrap(data);
}

export async function uploadReceipt(file: File): Promise<{ url: string }> {
  if (useMockData) return { url: URL.createObjectURL(file) };
  const formData = new FormData();
  formData.append('receipt', file);
  const { data } = await expensesClient.post<{ url: string }>('/expenses/receipts', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return data;
}
