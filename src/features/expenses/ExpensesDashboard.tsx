import { useState } from 'react';
import { Plus, Receipt, TriangleAlert } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import ExpenseItemForm, { type ExpenseFormValues } from './ExpenseItemForm';
import ExpenseItemsTable from './ExpenseItemsTable';
import ExpenseItemCard from './ExpenseItemCard';
import { useCreateExpense, useDeleteExpense, useExpenseCategories, useExpenses, useUpdateExpense } from './useExpenses';
import { amountInInr } from './expenseStore';
import type { Expense, ExpenseStatus } from './types';
import axios from 'axios';
import ExpenseClaimsPanel from './ExpenseClaims';
import { getAdvances } from './claimsApi';
import { useAuth } from '../../hooks/useAuth';
import { isValidISODate, todayISO } from '../../utils/date';

type ExpenseTab = 'My Expenses' | 'Claims' | 'Advances';
type FormState = { mode: 'create' } | { mode: 'edit'; expense: Expense } | null;
type ToastState = { kind: 'success' | 'error'; message: string } | null;
const statuses: ExpenseStatus[] = ['Pending', 'Approved', 'Rejected'];
const inr = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function ExpensesDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ExpenseTab>('My Expenses');
  const [form, setForm] = useState<FormState>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ExpenseStatus | 'all'>('all');
  const [categoryId, setCategoryId] = useState('all');
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const expensesQuery = useExpenses({ search, status, categoryId });
  const categoriesQuery = useExpenseCategories();
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const remove = useDeleteExpense();
  const advancesQuery = useQuery({ queryKey: ['advances', user.employeeId], queryFn: getAdvances });
  const expenses = expensesQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const overdue = (advancesQuery.data ?? []).filter((advance) => {
    const status = String(advance.settlement_status ?? advance.settlementStatus ?? advance.status ?? '').toUpperCase();
    const deadline = advance.settlement_deadline?.slice(0, 10);
    return (advance.employeeId ?? advance.employee_id) === user.employeeId && Boolean(deadline && isValidISODate(deadline)) && deadline! < todayISO() && status !== 'SETTLED';
  }).sort((a, b) => String(a.settlement_deadline).localeCompare(String(b.settlement_deadline)));

  async function handleSave(values: ExpenseFormValues, targetStatus: 'Draft' | 'Pending') {
    const payload = { ...values, amount: Number(values.amount), exchangeRate: values.currency === 'INR' || values.exchangeRate === '' || values.exchangeRate === undefined ? undefined : Number(values.exchangeRate) };
    if (form?.mode === 'edit') {
      await update.mutateAsync({ id: form.expense.id, payload: { ...payload, status: targetStatus } });
      setToast({ kind: 'success', message: targetStatus === 'Draft' ? 'Draft expense updated.' : 'Expense submitted successfully.' });
    } else {
      await create.mutateAsync({ payload, status: targetStatus });
      setToast({ kind: 'success', message: targetStatus === 'Draft' ? 'Expense saved as draft.' : 'Expense submitted successfully.' });
    }
    window.setTimeout(() => setToast(null), 3500);
    setForm(null);
  }

  async function confirmDelete() {
    if (!expenseToDelete) return;
    try {
      await remove.mutateAsync(expenseToDelete.id);
      setExpenseToDelete(null);
      setToast({ kind: 'success', message: 'Draft expense deleted.' });
      window.setTimeout(() => setToast(null), 3500);
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? ((error.response?.data as { message?: string; error?: string } | undefined)?.message ?? (error.response?.data as { error?: string } | undefined)?.error ?? error.message)
        : error instanceof Error ? error.message : 'Expense could not be deleted.';
      setToast({ kind: 'error', message });
      window.setTimeout(() => setToast(null), 5000);
    }
  }

  const totalFor = (target: ExpenseStatus) => expenses.filter((item) => (item.status ?? 'Pending') === target).reduce((sum, item) => sum + amountInInr(item), 0);
  const error = expensesQuery.isError || categoriesQuery.isError
    ? 'Unable to load expenses or categories. Please try again later.'
    : '';

  return <div className="mx-auto max-w-6xl space-y-6">
    {toast && <div role={toast.kind === 'error' ? 'alert' : 'status'} className={`fixed bottom-5 right-5 z-[60] max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.kind === 'success' ? 'bg-emerald-700' : 'bg-rose-700'}`}>{toast.message}</div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Expenses</h1><p className="mt-1 text-sm text-slate-500">Track and manage your expense submissions</p></div>
      <button type="button" onClick={() => setForm({ mode: 'create' })} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={17} /> New expense</button>
    </div>

    {overdue.length > 0 && <div role="alert" className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm"><div className="flex items-start gap-3"><TriangleAlert size={20} className="mt-0.5 shrink-0 text-amber-700" /><p className="text-sm font-medium">You have {overdue.length} overdue advance{overdue.length === 1 ? '' : 's'}. Earliest deadline: {new Date(`${String(overdue[0].settlement_deadline).slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN')}.</p></div><button type="button" onClick={() => setActiveTab('Advances')} className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800">Review advances</button></div>}

    <div className="grid gap-4 sm:grid-cols-3">{(['Pending', 'Approved', 'Rejected'] as ExpenseStatus[]).map((item) => <div key={item} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{item} (in INR)</p><p className="mt-1 text-xl font-bold text-slate-900">{inr(totalFor(item))}</p></div>)}</div>
    <div className="flex gap-1 border-b border-slate-200">{(['My Expenses', 'Claims', 'Advances'] as ExpenseTab[]).map((tab) => <button key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-4 py-3 text-sm font-medium ${activeTab === tab ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{tab}</button>)}</div>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

    {activeTab === 'My Expenses' ? <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold text-slate-900">Your expenses</h2>
        <div className="flex flex-wrap gap-2"><input aria-label="Search expenses" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title..." className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select aria-label="Filter by category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
          <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as ExpenseStatus | 'all')} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select>
        </div>
      </div>
      {expensesQuery.isLoading || categoriesQuery.isLoading ? <p className="px-5 py-8 text-center text-sm text-slate-500">Loading your expenses...</p>
      : expenses.filter((item) => item.status !== 'Draft').length === 0 ? <div className="px-5 py-12 text-center"><Receipt className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-medium text-slate-700">No expenses found</p><p className="mt-1 text-sm text-slate-500">Try changing the filters or add a new expense.</p></div>
      : <>{(() => { const submitted = expenses.filter((item) => item.status !== 'Draft'); return <><div className="hidden md:block"><ExpenseItemsTable expenses={submitted} categories={categories} onEdit={(expense) => setForm({ mode: 'edit', expense })} onDelete={setExpenseToDelete} /></div><div className="space-y-3 p-4 md:hidden">{submitted.map((expense) => <ExpenseItemCard key={expense.id} expense={expense} category={categories.find((item) => item.id === expense.categoryId)} onEdit={(selected) => setForm({ mode: 'edit', expense: selected })} onDelete={setExpenseToDelete} />)}</div></>; })()}</>}
    </section> : <ExpenseClaimsPanel activeTab={activeTab} onEditDraft={(expense) => setForm({ mode: 'edit', expense })} onDeleteDraft={setExpenseToDelete} />}

    {form && <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setForm(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="expense-form-title" className="my-8 w-full max-w-3xl rounded-xl bg-white p-5 shadow-xl sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 id="expense-form-title" className="text-lg font-semibold text-slate-900">{form.mode === 'edit' ? 'Edit expense' : 'Submit an expense'}</h2><button type="button" onClick={() => setForm(null)} className="text-sm text-slate-500 hover:text-slate-800">Close</button></div>
        <ExpenseItemForm key={form.mode === 'edit' ? form.expense.id : 'new'} initialValues={form.mode === 'edit' ? form.expense : undefined} isDraftEdit={form.mode === 'edit'} serverError={(form.mode === 'edit' ? update.error : create.error)?.message} onSubmit={handleSave} />
      </section>
    </div>}

    {expenseToDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="delete-expense-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"><h2 id="delete-expense-title" className="text-lg font-semibold text-slate-900">Delete expense?</h2><p className="mt-2 text-sm text-slate-600">Delete “{expenseToDelete.title}”? This action cannot be undone.</p>{remove.isError && <p role="alert" className="mt-3 text-sm text-rose-700">{remove.error?.message || 'Expense could not be deleted.'}</p>}<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => { setExpenseToDelete(null); remove.reset(); }} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button><button type="button" disabled={remove.isPending} onClick={() => void confirmDelete()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{remove.isPending ? 'Deleting...' : 'Delete'}</button></div></section></div>}
  </div>;
}
