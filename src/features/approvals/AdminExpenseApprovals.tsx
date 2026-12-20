import { useState } from 'react';
import ApprovalCenterPage from './ApprovalCenterPage';
import AdvanceApprovalPage from './AdvanceApprovalPage';

export default function AdminExpenseApprovals() {
  const [tab, setTab] = useState<'expenses' | 'advances'>('expenses');
  return <div className="space-y-4"><nav aria-label="Expense approval types" className="flex gap-1 border-b border-slate-200"><button type="button" onClick={() => setTab('expenses')} className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === 'expenses' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Expenses</button><button type="button" onClick={() => setTab('advances')} className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === 'advances' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Advance Claims</button></nav>{tab === 'expenses' ? <ApprovalCenterPage kind="expenses" expenseAuthority="admin" /> : <AdvanceApprovalPage stage="admin" />}</div>;
}
