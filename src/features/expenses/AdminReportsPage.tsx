import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAllEmployees } from '../auth/auth';
import { expenseCategories } from './expenseStore';
import { getAdminExpenseReport, type AdminReportFilters } from './adminReportsApi';
import { inrAmount } from './currencyFormat';

const empty: AdminReportFilters = {};
function monthLabel(value: string) {
  const date = new Date(`${value}-01T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

function ReportTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg"><p className="text-xs text-slate-500">{label ? monthLabel(label) : ''}</p><p className="mt-1 font-semibold text-indigo-700">{inrAmount(Number(payload[0].value))}</p></div>;
}

export default function AdminReportsPage() {
  const [filters, setFilters] = useState<AdminReportFilters>(empty);
  const employees = getAllEmployees();
  const invalidRange = Boolean(filters.fromDate && filters.toDate && filters.fromDate > filters.toDate);
  const query = useQuery({ queryKey: ['admin-expense-report', filters], queryFn: () => getAdminExpenseReport(filters), enabled: !invalidRange });
  const set = (key: keyof AdminReportFilters, value: string) => setFilters((current) => ({ ...current, [key]: value || undefined }));
  const report = query.data;
  return <main className="mx-auto max-w-7xl space-y-6">
    <header><h1 className="text-2xl font-bold text-slate-900">Expense Reports</h1><p className="mt-1 text-sm text-slate-500">Review organization expense trends and approval totals.</p></header>
    <section aria-label="Report filters" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-medium text-slate-600">From date<input aria-label="Report from date" type="date" value={filters.fromDate ?? ''} onChange={(event) => set('fromDate', event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-medium text-slate-600">To date<input aria-label="Report to date" type="date" value={filters.toDate ?? ''} onChange={(event) => set('toDate', event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-medium text-slate-600">Employee<select aria-label="Filter report by employee" value={filters.employeeId ?? ''} onChange={(event) => set('employeeId', event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All employees</option>{employees.map((person) => <option key={person.employeeId} value={person.employeeId}>{person.firstName} {person.lastName} · {person.employeeId}</option>)}</select></label>
      <label className="text-xs font-medium text-slate-600">Category<select aria-label="Filter report by category" value={filters.categoryId ?? ''} onChange={(event) => set('categoryId', event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All categories</option>{expenseCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      {invalidRange && <p role="alert" className="text-sm text-rose-700 sm:col-span-2 lg:col-span-4">From date must be on or before To date.</p>}
    </section>
    {query.isError && <div role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Unable to load expense reports. <button type="button" onClick={() => void query.refetch()} className="font-semibold underline">Retry</button></div>}
    <section aria-label="Expense summary" className="grid gap-4 sm:grid-cols-3">
      {([['Total Expenses', report?.totalExpensesInr], ['Pending Approval', report?.pendingApprovalInr], ['Paid This Month', report?.paidThisMonthInr]] as const).map(([title, amount]) => <article key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-sm font-medium text-slate-500">{title}</h2>{query.isLoading ? <div className="mt-3 h-7 w-32 animate-pulse rounded bg-slate-100" /> : <p className="mt-2 text-2xl font-bold text-slate-900">{typeof amount === 'number' ? inrAmount(amount) : '—'}</p>}</article>)}
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-slate-900">Monthly expense trend</h2>{query.isLoading ? <div className="mt-4 h-72 animate-pulse rounded bg-slate-100" /> : query.isError ? null : !report?.monthlyTrend.length ? <p className="py-16 text-center text-sm text-slate-500">No monthly expense data for these filters.</p> : <div className="mt-4 h-72 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={report.monthlyTrend} margin={{ top: 10, right: 12, bottom: 8, left: 12 }}><defs><linearGradient id="expenseTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tickFormatter={monthLabel} /><YAxis tickFormatter={(value: number) => `₹${Number(value).toLocaleString('en-IN')}`} width={90} /><Tooltip content={<ReportTooltip />} /><Area type="monotone" dataKey="amountInr" fill="url(#expenseTrendFill)" stroke="none" /><Line type="monotone" dataKey="amountInr" name="Expenses" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div>}</section>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Expense breakdown</h2></div>{query.isLoading ? <div className="animate-pulse space-y-3 p-5">{[0, 1, 2].map((key) => <div key={key} className="h-10 rounded bg-slate-100" />)}</div> : query.isError ? null : !report?.breakdown.length ? <p className="p-10 text-center text-sm text-slate-500">No expense breakdown for these filters.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th rowSpan={2} className="px-5 py-3 font-semibold">Category</th><th rowSpan={2} className="px-5 py-3 font-semibold">Expense count</th><th rowSpan={2} className="px-5 py-3 font-semibold">Total amount</th><th colSpan={4} className="px-5 py-3 text-center font-semibold">Status</th></tr><tr>{(['Approved', 'Rejected', 'Pending', 'Draft'] as const).map((status) => <th key={status} className="px-4 py-2 text-center font-semibold">{status}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{report.breakdown.map((row) => <tr key={row.categoryId}><td className="px-5 py-4 font-medium text-slate-800">{row.categoryName}</td><td className="px-5 py-4">{row.expenseCount}</td><td className="px-5 py-4 font-medium">{inrAmount(row.totalInr)}</td>{(['Approved', 'Rejected', 'Pending', 'Draft'] as const).map((status) => <td key={status} className="px-4 py-4 text-center">{row.statusCounts?.[status] ?? 0}</td>)}</tr>)}</tbody></table></div>}</section>
  </main>;
}
