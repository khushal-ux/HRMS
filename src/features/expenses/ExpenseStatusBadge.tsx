import type { ExpenseStatus } from './types';

const statusStyles: Record<ExpenseStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700',
  Pending: 'bg-amber-50 text-amber-700',
  Approved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-rose-50 text-rose-700',
};

export default function ExpenseStatusBadge({ status }: { status?: ExpenseStatus }) {
  const value = status ?? 'Pending';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[value]}`}>{value}</span>;
}
