import axios from 'axios';
import { addExpense, expenseCategories, patchExpense, readExpenses, removeExpense } from './expenseStore';
import type { Expense, ExpenseCategory, ExpenseInput, ExpenseSaveInput, ExpenseStatus } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const expensesClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const unwrap = <T,>(data: T[] | { data: T[] }): T[] => (Array.isArray(data) ? data : data.data);
function rethrowApiError(error: unknown, fallback: string): never {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | string | undefined;
    const message = typeof body === 'string' ? body : body?.message ?? body?.error ?? error.message ?? fallback;
    throw new Error(message);
  }
  throw error instanceof Error ? error : new Error(fallback);
}

/** In mock mode every call is scoped to `employeeId`; a real backend identifies the employee from the auth token. */
export async function getExpenses(employeeId: string, status?: ExpenseStatus | 'all'): Promise<Expense[]> {
  if (useMockData) return [...readExpenses(employeeId)]
    .filter((expense) => !status || status === 'all' || (expense.status ?? 'Pending') === status)
    .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  try {
    const { data } = await expensesClient.get<Expense[] | { data: Expense[] }>('/expenses', { params: status && status !== 'all' ? { status } : undefined });
    return unwrap(data);
  } catch (error) { return rethrowApiError(error, 'Unable to load expenses.'); }
}

export async function createExpense(employeeId: string, payload: ExpenseInput, status: 'Draft' | 'Pending' = 'Pending'): Promise<Expense> {
  if (useMockData) return addExpense(employeeId, payload, status);
  try { const { data } = await expensesClient.post<Expense>('/expenses', { ...payload, status }); return data; }
  catch (error) { return rethrowApiError(error, 'Expense could not be saved.'); }
}

export async function updateExpense(employeeId: string, id: string, payload: ExpenseSaveInput): Promise<Expense> {
  if (useMockData) return patchExpense(employeeId, id, payload);
  try { const { data } = await expensesClient.put<Expense>(`/expenses/${id}`, payload); return data; }
  catch (error) { return rethrowApiError(error, 'Expense could not be updated.'); }
}

export async function deleteExpense(employeeId: string, id: string): Promise<void> {
  if (useMockData) { removeExpense(employeeId, id); return; }
  try { await expensesClient.delete(`/expenses/${id}`); }
  catch (error) { return rethrowApiError(error, 'Expense could not be deleted.'); }
}

export async function getCategories(): Promise<ExpenseCategory[]> {
  if (useMockData) return [...expenseCategories];
  const { data } = await expensesClient.get<ExpenseCategory[] | { data: ExpenseCategory[] }>('/expenses/categories');
  return unwrap(data);
}

export async function uploadReceipt(file: File, onProgress?: (progress: number) => void): Promise<{ s3URL: string }> {
  if (useMockData) {
    for (const progress of [0, 20, 40, 60, 80, 100]) {
      await new Promise((resolve) => window.setTimeout(resolve, 90));
      onProgress?.(progress);
    }
    return { s3URL: URL.createObjectURL(file) };
  }
  const formData = new FormData();
  formData.append('receipt', file);
  try {
  const { data } = await expensesClient.post<{ s3URL: string }>('/expenses/receipts/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event) => { if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100)); },
  });
  return data;
  } catch (error) { return rethrowApiError(error, 'Receipt upload failed.'); }
}
