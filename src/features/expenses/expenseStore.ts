/** Mock persistence for expenses. One localStorage record PER EMPLOYEE (see utils/storage.ts). */
import expensesSeed from '../../data/expenses.json';
import categoriesData from '../../data/expenseCategories.json';
import { hasKey, readJSON, storageKey, writeJSON } from '../../utils/storage';
import type { Expense, ExpenseCategory, ExpenseInput } from './types';

const DOMAIN = 'expenses';
export const expenseCategories: ExpenseCategory[] = categoriesData as ExpenseCategory[];

export function readExpenses(employeeId: string): Expense[] {
  const key = storageKey(DOMAIN, employeeId);
  if (!hasKey(key)) {
    const seed = (expensesSeed as Expense[]).filter((item) => item.employeeId === employeeId);
    writeJSON(key, seed);
    return seed;
  }
  return readJSON<Expense[]>(key, []);
}

function writeExpenses(employeeId: string, items: Expense[]) {
  writeJSON(storageKey(DOMAIN, employeeId), items);
}

/** Amount converted to INR (foreign currency amounts use the exchange rate entered by the employee). */
export function amountInInr(expense: Pick<Expense, 'amount' | 'currency' | 'exchangeRate'>): number {
  return expense.currency === 'INR' ? expense.amount : expense.amount * (expense.exchangeRate ?? 0);
}

export function addExpense(employeeId: string, input: ExpenseInput): Expense {
  if (input.currency !== 'INR' && !input.exchangeRate) throw new Error('Exchange rate is required for foreign currencies.');
  const expense: Expense = { ...input, id: `EXP-${employeeId.slice(-4)}-${Date.now()}`, employeeId, status: 'Pending' };
  writeExpenses(employeeId, [expense, ...readExpenses(employeeId)]);
  return expense;
}

export function patchExpense(employeeId: string, id: string, payload: Partial<ExpenseInput>): Expense {
  const items = readExpenses(employeeId);
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Expense not found');
  if (target.status && target.status !== 'Pending' && target.status !== 'Draft') throw new Error('Only pending expenses can be edited.');
  const updated = { ...target, ...payload };
  writeExpenses(employeeId, items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function removeExpense(employeeId: string, id: string): void {
  const items = readExpenses(employeeId);
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Expense not found');
  if (target.status && target.status !== 'Pending' && target.status !== 'Draft') throw new Error('Only pending expenses can be withdrawn.');
  writeExpenses(employeeId, items.filter((item) => item.id !== id));
}
