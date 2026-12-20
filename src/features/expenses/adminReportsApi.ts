import axios from 'axios';
import { getAllEmployees, getCurrentUser, isAdminUser, isHrUser } from '../auth/auth';
import { expenseCategories, amountInInr, readExpenses } from './expenseStore';
import { getMockExpenseClaims } from './claimsApi';
import type { Expense } from './types';
import { todayISO } from '../../utils/date';

const client = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';

export interface AdminReportFilters { fromDate?: string; toDate?: string; employeeId?: string; categoryId?: string; }
export interface ReportTrendPoint { month: string; amountInr: number; }
export interface ReportStatusCounts { Approved: number; Rejected: number; Pending: number; Draft: number; }
export interface ReportBreakdownRow { categoryId: string; categoryName: string; expenseCount: number; totalInr: number; statusCounts?: ReportStatusCounts; statuses?: string[]; }
export interface AdminExpenseReport { totalExpensesInr: number; pendingApprovalInr: number; paidThisMonthInr: number; monthlyTrend: ReportTrendPoint[]; breakdown: ReportBreakdownRow[]; }

function aggregate(expenses: Expense[], claims: ReturnType<typeof getMockExpenseClaims>, filters: AdminReportFilters): AdminExpenseReport {
  const withinDate = (value: string) => (!filters.fromDate || value >= filters.fromDate) && (!filters.toDate || value <= filters.toDate);
  const filtered = expenses.filter((expense) => withinDate(expense.expenseDate) && (!filters.categoryId || expense.categoryId === filters.categoryId));
  // Rejected claims remain visible in the status counts, but are not spend.
  const reportable = filtered.filter((expense) => String(expense.status ?? '').trim().toUpperCase() !== 'REJECTED');
  const selectedIds = new Set(reportable.map((expense) => expense.id));
  const selectedClaims = claims.filter((claim) => (claim.items ?? claim.expenses ?? []).some((item) => selectedIds.has(item.id)));
  const paidThisMonthInr = selectedClaims.filter((claim) => String(claim.status).toUpperCase() === 'PAID' && String(claim.payment_date ?? claim.paymentDate ?? '').slice(0, 7) === todayISO().slice(0, 7)).reduce((sum, claim) => sum + (claim.items ?? claim.expenses ?? []).filter((item) => selectedIds.has(item.id)).reduce((amount, item) => amount + amountInInr(item), 0), 0);
  const pendingIds = new Set(selectedClaims.filter((claim) => String(claim.status).toUpperCase().startsWith('PENDING')).flatMap((claim) => (claim.items ?? claim.expenses ?? []).map((item) => item.id)));
  const monthly = new Map<string, number>();
  const categories = new Map<string, { count: number; amount: number; statuses: Set<string> }>();
  for (const expense of filtered) {
    const isRejected = String(expense.status ?? '').trim().toUpperCase() === 'REJECTED';
    const amount = isRejected ? 0 : amountInInr(expense);
    const month = expense.expenseDate.slice(0, 7);
    if (!isRejected) monthly.set(month, (monthly.get(month) ?? 0) + amount);
    const row = categories.get(expense.categoryId) ?? { count: 0, amount: 0, statuses: new Set<string>(), statusCounts: { Approved: 0, Rejected: 0, Pending: 0, Draft: 0 } };
    row.count += 1;
    row.amount += amount;
    const status = String(expense.status ?? '').trim().toLowerCase();
    const countKey = status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : status === 'pending' ? 'Pending' : status === 'draft' ? 'Draft' : undefined;
    if (countKey) row.statusCounts[countKey] += 1;
    if (expense.status) row.statuses.add(expense.status);
    categories.set(expense.categoryId, row);
  }
  return {
    totalExpensesInr: reportable.reduce((sum, expense) => sum + amountInInr(expense), 0),
    pendingApprovalInr: reportable.filter((expense) => pendingIds.has(expense.id) || ['Pending'].includes(expense.status ?? '')).reduce((sum, expense) => sum + amountInInr(expense), 0),
    paidThisMonthInr,
    monthlyTrend: [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, amountInr]) => ({ month, amountInr })),
    breakdown: [...categories].map(([categoryId, row]) => ({ categoryId, categoryName: expenseCategories.find((category) => category.id === categoryId)?.name ?? 'Uncategorised', expenseCount: row.count, totalInr: row.amount, statuses: [...row.statuses], statusCounts: row.statusCounts })),
  };
}

export async function getAdminExpenseReport(filters: AdminReportFilters): Promise<AdminExpenseReport> {
  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) throw new Error('From date must be on or before To date.');
  if (useMockData) {
    const actor = getCurrentUser();
    if (!actor || (!isAdminUser(actor) && !isHrUser(actor))) throw new Error('Expense reports are available to HR and Admin users only.');
    const employees = getAllEmployees();
    const scoped = filters.employeeId ? employees.filter((employee) => employee.employeeId === filters.employeeId) : employees;
    const expenses = scoped.flatMap((employee) => readExpenses(employee.employeeId));
    return aggregate(expenses, getMockExpenseClaims().filter((claim) => !filters.employeeId || (claim.employeeId ?? claim.employee_id) === filters.employeeId), filters);
  }
  try {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => Boolean(value)));
    const { data } = await client.get<AdminExpenseReport>('/expenses/admin/reports', { params });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const body = error.response?.data as { message?: string; error?: string } | string | undefined;
      throw new Error(typeof body === 'string' ? body : body?.message ?? body?.error ?? error.message ?? 'Unable to load expense reports.', { cause: error });
    }
    throw error instanceof Error ? error : new Error('Unable to load expense reports.', { cause: error });
  }
}
