import { Pencil, Trash2 } from 'lucide-react';
import { amountInInr } from './expenseStore';
import ExpenseStatusBadge from './ExpenseStatusBadge';
import { formatDisplayDate } from '../../utils/date';
import type { Expense, ExpenseCategory } from './types';

interface Props {
  expense: Expense;
  category?: ExpenseCategory;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

export default function ExpenseItemCard({ expense, category, onEdit, onDelete }: Props) {
  const draft = expense.status === 'Draft';
  return <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3">
      <div><p className="font-semibold text-slate-900">{expense.title}</p><p className="mt-1 text-sm text-slate-500">{category?.name ?? 'Uncategorised'} · {formatDisplayDate(expense.expenseDate)}</p></div>
      <ExpenseStatusBadge status={expense.status} />
    </div>
    {expense.comment && <p className="mt-3 text-sm text-slate-600">{expense.comment}</p>}
    <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
      <div><p className="text-sm font-medium text-slate-800">{expense.currency} {expense.amount.toLocaleString()}</p><p className="text-xs text-slate-500">≈ ₹{amountInInr(expense).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p></div>
      {draft && <div className="flex gap-2"><button type="button" onClick={() => onEdit(expense)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"><Pencil size={14} /> Edit</button><button type="button" onClick={() => onDelete(expense)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700"><Trash2 size={14} /> Delete</button></div>}
    </div>
  </article>;
}
