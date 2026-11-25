import { useEffect, useState } from 'react';
import { Receipt, Plus } from 'lucide-react';
import HRMSLayout from '../../components/HRMSLayout';
import ExpenseItemForm, { type ExpenseFormValues } from './ExpenseItemForm';
import { createExpense, getExpenses } from './expensesApi';
import type { Expense } from './types';
import type { HrmsUser } from '../auth/auth';

type ExpenseTab = 'My Expenses' | 'Claims' | 'Advances';

export default function ExpensesDashboard({ user, onLogout }: { user: HrmsUser; onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<ExpenseTab>('My Expenses');
  const [showForm, setShowForm] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    getExpenses().then(setExpenses).catch(() => setError('Unable to load expenses. Check that the API server is running.'));
  }, []);

  async function handleCreate(values: ExpenseFormValues) {
    try {
      const created = await createExpense({ ...values, amount: Number(values.amount), exchangeRate: values.exchangeRate === '' ? undefined : Number(values.exchangeRate) });
      setExpenses((current) => [created, ...current]);
      setShowForm(false);
      setError('');
    } catch {
      setError('Expense could not be saved. Please try again.');
    }
  }

  return (
    <HRMSLayout activePath="/expenses" section="Workspace" pageName="Expenses" userName={`${user.firstName} ${user.lastName}`} userRole={user.role} onLogout={onLogout}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold text-slate-900">Expenses</h1><p className="mt-1 text-sm text-slate-500">Track and manage your expense submissions</p></div>
          <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={17} /> New expense</button>
        </div>
        <div className="flex gap-1 border-b border-slate-200">
          {(['My Expenses', 'Claims', 'Advances'] as ExpenseTab[]).map((tab) => <button key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-4 py-3 text-sm font-medium ${activeTab === tab ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{tab}</button>)}
        </div>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {showForm && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-5 text-lg font-semibold text-slate-900">Submit an expense</h2><ExpenseItemForm onSubmit={handleCreate} /></section>}
        {activeTab === 'My Expenses' ? (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Recent expenses</h2></div>
            {expenses.length ? <div className="divide-y divide-slate-100">{expenses.map((expense) => <div key={expense.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium text-slate-800">{expense.title}</p><p className="mt-1 text-xs text-slate-500">{expense.expenseDate} · {expense.currency}</p></div><div className="text-right"><p className="font-semibold text-slate-900">{expense.currency} {expense.amount.toLocaleString()}</p><p className="text-xs text-slate-500">{expense.status ?? 'Submitted'}</p></div></div>)}</div> : <div className="px-5 py-12 text-center"><Receipt className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-medium text-slate-700">No expenses yet</p><p className="mt-1 text-sm text-slate-500">Your submitted expenses will appear here.</p></div>}
          </section>
        ) : <section className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center"><p className="font-medium text-slate-700">{activeTab} are coming soon</p><p className="mt-1 text-sm text-slate-500">This section is ready for the next development step.</p></section>}
      </div>
    </HRMSLayout>
  );
}
