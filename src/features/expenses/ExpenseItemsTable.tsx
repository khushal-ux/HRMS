import { Pencil, Trash2 } from 'lucide-react';
import { amountInInr } from './expenseStore';
import ExpenseStatusBadge from './ExpenseStatusBadge';
import { formatDisplayDate } from '../../utils/date';
import type { Expense, ExpenseCategory } from './types';

interface Props {
  expenses: Expense[];
  categories: ExpenseCategory[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

const inr = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function ExpenseItemsTable({ expenses, categories, onEdit, onDelete }: Props) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[850px] text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>
        {['Category', 'Title', 'Date', 'Currency', 'Amount INR', 'Status', 'Actions'].map((column) => <th key={column} className="px-5 py-3 font-semibold">{column}</th>)}
      </tr></thead>
      <tbody className="divide-y divide-slate-100">
        {expenses.map((expense) => {
          const draft = expense.status === 'Draft';
          return <tr key={expense.id} className="text-slate-700">
            <td className="px-5 py-4">{categories.find((category) => category.id === expense.categoryId)?.name ?? 'Uncategorised'}</td>
            <td className="px-5 py-4"><p className="font-medium text-slate-900">{expense.title}</p>{expense.comment && <p className="mt-1 max-w-xs truncate text-xs text-slate-500">{expense.comment}</p>}</td>
            <td className="whitespace-nowrap px-5 py-4">{formatDisplayDate(expense.expenseDate)}</td>
            <td className="px-5 py-4">{expense.currency} {expense.amount.toLocaleString()}</td>
            <td className="whitespace-nowrap px-5 py-4 font-medium">{inr(amountInInr(expense))}</td>
            <td className="px-5 py-4"><ExpenseStatusBadge status={expense.status} /></td>
            <td className="px-5 py-4">{draft ? <div className="flex gap-2">
              <button type="button" aria-label={`Edit ${expense.title}`} onClick={() => onEdit(expense)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"><Pencil size={16} /></button>
              <button type="button" aria-label={`Delete ${expense.title}`} onClick={() => onDelete(expense)} className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button>
            </div> : <span className="text-xs text-slate-400">—</span>}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
