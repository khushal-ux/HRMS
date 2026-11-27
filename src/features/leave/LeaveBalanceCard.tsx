import type { LeaveBalance } from './types';

interface LeaveBalanceCardProps { balance: LeaveBalance; }

export default function LeaveBalanceCard({ balance }: LeaveBalanceCardProps) {
  const total = balance.accrued;
  const usedPercent = total > 0 ? Math.min((balance.used / total) * 100, 100) : 0;
  const pendingPercent = total > 0 ? Math.min((balance.pending / total) * 100, 100 - usedPercent) : 0;
  const remainingPercent = total > 0 ? Math.max(Math.min((balance.balanceRemaining / total) * 100, 100), 0) : 0;
  const tone = balance.balanceRemaining <= 1 ? 'rose' : balance.balanceRemaining <= 3 ? 'amber' : 'emerald';
  const barColor = { rose: 'bg-rose-500', amber: 'bg-amber-500', emerald: 'bg-emerald-500' }[tone];
  const pillColor = {
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  }[tone];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-800">{balance.leaveTypeName}</h3>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${pillColor}`}>{balance.balanceRemaining} left</span>
      </div>
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-3xl font-bold tracking-tight text-slate-900">{balance.balanceRemaining}</p>
          <p className="text-xs text-slate-500">Days available</p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p>Entitled <strong className="text-slate-700">{balance.accrued}</strong></p>
          <p className="mt-1">Used <strong className="text-slate-700">{balance.used}</strong></p>
          <p className="mt-1">Pending <strong className="text-slate-700">{balance.pending}</strong></p>
        </div>
      </div>
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`${balance.leaveTypeName} leave used`} aria-valuenow={Math.round(usedPercent)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full ${barColor}`} style={{ width: `${usedPercent}%` }} />
        <div className="h-full bg-slate-300" style={{ width: `${pendingPercent}%` }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{Math.round(remainingPercent)}% of your yearly quota is still available</p>
    </article>
  );
}
