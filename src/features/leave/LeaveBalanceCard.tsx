import type { LeaveBalance } from './types';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../../hooks/useAuth';
import { getLeavePolicyLedger } from './leaveApi';

interface LeaveBalanceCardProps { balance: LeaveBalance; }

export default function LeaveBalanceCard({ balance }: LeaveBalanceCardProps) {
  const { user } = useAuth();
  const trendQuery = useQuery({ queryKey: ['leave-policy-ledger', user.employeeId, balance.leaveTypeId], queryFn: () => getLeavePolicyLedger(user.employeeId, balance.leaveTypeId) });
  const trend = (() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => new Date(now.getFullYear(), now.getMonth() - 5 + index, 1));
    const events = trendQuery.data ?? [];
    return months.map((month) => {
      const start = new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString();
      const deltaAfter = events.filter((event) => event.date >= start && event.date <= now.toISOString()).reduce((sum, event) => sum + (event.type === 'DEDUCTION' ? event.days : event.type === 'CANCELLATION' ? -event.days : 0), 0);
      return { month: month.toLocaleDateString('en', { month: 'short' }), balance: Math.max(0, balance.balanceRemaining + deltaAfter) };
    });
  })();
  const total = balance.accrued;
  const usedPercent = total > 0 ? Math.max(0, Math.min((balance.used / total) * 100, 100)) : 0;
  const pendingPercent = total > 0 ? Math.max(0, Math.min((balance.pending / total) * 100, 100 - usedPercent)) : 0;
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
      <div className="mt-3 h-12" aria-label={`${balance.leaveTypeName} six month balance trend`}>
        {trendQuery.isError ? <p className="pt-3 text-xs text-slate-400">Balance trend unavailable</p> : !trendQuery.isLoading && !(trendQuery.data ?? []).length ? <p className="pt-3 text-xs text-slate-400">Not enough history for a trend</p> : <ResponsiveContainer width="100%" height="100%"><AreaChart data={trend}><defs><linearGradient id={`leave-fill-${balance.leaveTypeId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} /></linearGradient></defs><Tooltip formatter={(value) => [`${value} days`, 'Balance']} labelFormatter={(label) => `${label}`} /><Area type="monotone" dataKey="balance" stroke="#6366f1" strokeWidth={2} fill={`url(#leave-fill-${balance.leaveTypeId})`} isAnimationActive={false} /></AreaChart></ResponsiveContainer>}
      </div>
    </article>
  );
}
