/** Mock persistence for expenses. One localStorage record PER EMPLOYEE (see utils/storage.ts). */
import expensesSeed from '../../data/expenses.json';
import categoriesData from '../../data/expenseCategories.json';
import { hasKey, readJSON, storageKey, writeJSON } from '../../utils/storage';
import type { Expense, ExpenseCategory, ExpenseInput, ExpenseSaveInput } from './types';
import { getCurrentUser } from '../auth/auth';

const DOMAIN = 'expenses';
export const expenseCategories: ExpenseCategory[] = categoriesData as ExpenseCategory[];

export function readExpenses(employeeId: string): Expense[] {
  const key = storageKey(DOMAIN, employeeId);
  const seed = (expensesSeed as Expense[]).filter((item) => item.employeeId === employeeId);
  if (!hasKey(key)) {
    writeJSON(key, seed);
    return seed;
  }
  const stored = readJSON<Expense[]>(key, []);
  const known = new Set(stored.map((item) => item.id));
  const migrated = [...stored, ...seed.filter((item) => !known.has(item.id))];
  if (migrated.length !== stored.length) writeJSON(key, migrated);
  return migrated;
}

function writeExpenses(employeeId: string, items: Expense[]) {
  writeJSON(storageKey(DOMAIN, employeeId), items);
}

export function writeApprovalExpense(employeeId: string, id: string, changes: Partial<Expense>): Expense {
  const items = readExpenses(employeeId);
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Expense not found.');
  if ((target.status ?? 'Pending') !== 'Pending') throw new Error('Only pending expenses can be processed.');
  const updated = { ...target, ...changes };
  writeExpenses(employeeId, items.map((item) => item.id === id ? updated : item));
  return updated;
}

export function setClaimExpenseStatus(employeeId: string, ids: string[], status: Expense['status']): void {
  const rows = readExpenses(employeeId);
  const selected = new Set(ids);
  const updated = rows.map((item) => selected.has(item.id) ? { ...item, status } : item);
  writeExpenses(employeeId, updated);
}

/** Amount converted to INR (foreign currency amounts use the exchange rate entered by the employee). */
export function amountInInr(expense: Pick<Expense, 'amount' | 'currency' | 'exchangeRate'>): number {
  const amount = Number(expense.amount);
  if (!Number.isFinite(amount)) return 0;
  if (expense.currency === 'INR') return amount;
  const rate = Number(expense.exchangeRate);
  return Number.isFinite(rate) && rate > 0 ? amount * rate : 0;
}

export function addExpense(employeeId: string, input: ExpenseInput, status: 'Draft' | 'Pending' = 'Pending'): Expense {
  if (getCurrentUser()?.employeeId !== employeeId) throw new Error('You can only submit expenses for your signed-in account.');
  if (input.currency !== 'INR' && !input.exchangeRate) throw new Error('Exchange rate is required for foreign currencies.');
  const expense: Expense = { ...input, id: `EXP-${employeeId.slice(-4)}-${Date.now()}`, employeeId, status, ...(status === 'Pending' ? { submittedAt: new Date().toISOString() } : {}) };
  writeExpenses(employeeId, [expense, ...readExpenses(employeeId)]);
  return expense;
}

export function patchExpense(employeeId: string, id: string, payload: ExpenseSaveInput): Expense {
  if (getCurrentUser()?.employeeId !== employeeId) throw new Error('You can only edit expenses from your signed-in account.');
  const items = readExpenses(employeeId);
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Expense not found');
  if (target.status !== 'Draft') throw new Error('Only draft expenses can be edited.');
  const updated = { ...target, ...payload, ...(payload.status === 'Pending' ? { submittedAt: new Date().toISOString() } : {}) };
  writeExpenses(employeeId, items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function removeExpense(employeeId: string, id: string): void {
  if (getCurrentUser()?.employeeId !== employeeId) throw new Error('You can only delete expenses from your signed-in account.');
  const items = readExpenses(employeeId);
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Expense not found');
  if (target.status !== 'Draft') throw new Error('Only draft expenses can be deleted.');
  writeExpenses(employeeId, items.filter((item) => item.id !== id));
}
