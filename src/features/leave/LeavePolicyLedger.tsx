import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getLeavePolicyLedger } from './leaveApi';
import { useLeaveBalance, useLeaveTypes } from './useLeave';
import type { LeavePolicyEvent, LeavePolicyEventType } from './types';
import Link from '../../routes/Link';

const eventStyles: Record<LeavePolicyEventType, { badge: string; label: string }> = {
  DEDUCTION: { badge: 'bg-rose-50 text-rose-700', label: 'Deduction' },
  ACCRUAL: { badge: 'bg-emerald-50 text-emerald-700', label: 'Accrual' },
  CANCELLATION: { badge: 'bg-orange-50 text-orange-700', label: 'Cancellation' },
  YEAR_END_RESET: { badge: 'bg-slate-100 text-slate-700', label: 'Year-end reset' },
};
function eventStyle(type: string | undefined) {
  if (type && type in eventStyles) return eventStyles[type as LeavePolicyEventType];
  return { badge: 'bg-slate-100 text-slate-600', label: type?.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Other event' };
}
const displayDate = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
function changeDays(event: LeavePolicyEvent) {
  if (event.type === 'DEDUCTION') return -Math.abs(event.days);
  if (event.type === 'ACCRUAL' || event.type === 'CANCELLATION') return Math.abs(event.days);
  return event.days;
}
const formatDays = (days: number) => `${days > 0 ? '+' : ''}${days}`;

export default function LeavePolicyLedger() {
  const { user } = useAuth();
  const types = useLeaveTypes();
  const balances = useLeaveBalance();
  const [selectedType, setSelectedType] = useState('');
  const leaveTypes = types.data ?? [];
  const leaveTypeId = leaveTypes.some((type) => type.id === selectedType) ? selectedType : leaveTypes[0]?.id ?? '';
  const selectedLeaveType = leaveTypes.find((type) => type.id === leaveTypeId);
  const balance = balances.data?.find((item) => item.leaveTypeId === leaveTypeId);
  const ledger = useQuery({
    queryKey: ['leave', user.employeeId, 'policy-ledger', leaveTypeId],
    queryFn: () => getLeavePolicyLedger(user.employeeId, leaveTypeId),
    enabled: Boolean(leaveTypeId),
  });
  const events = ledger.data ?? [];
  const currentYear = new Date().getFullYear();

  return <div className="mx-auto max-w-6xl space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Leave Policy Ledger</h1><p className="mt-1 text-sm text-slate-500">Review policy details and your leave balance transactions.</p></div><Link to="/leave" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">← Back to Leave Management</Link></div><section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-100 px-5 pt-5">
      <div className="mb-4"><h2 className="font-semibold text-slate-900">Leave Policy Ledger</h2><p className="mt-1 text-sm text-slate-500">Policy information, leave quota, and balance transactions by leave type.</p></div>
      {types.isLoading ? <div className="mb-4 h-10 w-64 animate-pulse rounded-lg bg-slate-100" /> : types.isError ? <div role="alert" className="mb-4 text-sm text-rose-700">Unable to load leave types. <button type="button" onClick={() => void types.refetch()} className="font-semibold underline">Retry</button></div> : !leaveTypes.length ? <p className="mb-4 text-sm text-slate-500">No leave policies are configured.</p> : <div role="tablist" aria-label="Leave type policies" className="-mb-px flex gap-1 overflow-x-auto">{leaveTypes.map((type) => <button key={type.id} id={`policy-tab-${type.id}`} role="tab" aria-selected={leaveTypeId === type.id} aria-controls={`policy-panel-${type.id}`} type="button" onClick={() => setSelectedType(type.id)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition ${leaveTypeId === type.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{type.name}</button>)}</div>}
    </div>

    {types.isLoading ? <div className="animate-pulse space-y-4 p-5"><div className="h-20 rounded-lg bg-slate-100" /><div className="h-40 rounded-lg bg-slate-100" /></div> : types.isError || !selectedLeaveType ? null : <div id={`policy-panel-${selectedLeaveType.id}`} role="tabpanel" aria-labelledby={`policy-tab-${selectedLeaveType.id}`} className="space-y-6 p-5">
      <section aria-labelledby="policy-explanation-heading"><h3 id="policy-explanation-heading" className="text-base font-semibold text-slate-900">Leave Policy Explanation</h3><div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/60 p-4"><p className="font-medium text-slate-800">{selectedLeaveType.name}</p>{selectedLeaveType.policyDetails ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{selectedLeaveType.policyDetails}</p> : <p className="mt-2 text-sm text-slate-600">A policy description, purpose, and eligibility details have not been provided for this leave type.</p>}<p className="mt-3 text-xs text-slate-500">Purpose and eligibility are not included in the available leave type data.</p></div></section>

      <section aria-labelledby="leave-quota-heading"><h3 id="leave-quota-heading" className="text-base font-semibold text-slate-900">Leave Quota</h3>{balances.isLoading ? <div className="mt-3 h-24 animate-pulse rounded-lg bg-slate-100" /> : balances.isError ? <div role="alert" className="mt-3 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Unable to load this leave balance. <button type="button" onClick={() => void balances.refetch()} className="font-semibold underline">Retry</button></div> : balance ? <><p className="mt-3 rounded-lg border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900">Your allocated quota is for the leave year 1 Jan {currentYear} through 31 Dec {currentYear}. Use this quota within that leave year.</p><dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Allocated', balance.accrued], ['Available', balance.balanceRemaining], ['Used', balance.used], ['Pending', balance.pending]].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-lg font-semibold text-slate-900">{value} days</dd></div>)}</dl><p className="mt-2 text-xs text-slate-500">Carry-forward rules are not included in the available quota data.</p></> : <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No quota data is available for {selectedLeaveType.name}.</p>}</section>

      <section aria-labelledby="leave-transactions-heading"><div className="flex flex-wrap items-end justify-between gap-2"><div><h3 id="leave-transactions-heading" className="text-base font-semibold text-slate-900">Leave Ledger</h3><p className="mt-1 text-sm text-slate-500">Recorded balance transactions for {selectedLeaveType.name}.</p></div><span className="text-xs text-slate-500">{events.length} transaction{events.length === 1 ? '' : 's'}</span></div>
        {ledger.isLoading ? <div className="mt-3 animate-pulse space-y-2">{[1, 2, 3].map((index) => <div key={index} className="h-10 rounded bg-slate-100" />)}</div> : ledger.isError ? <div role="alert" className="mt-3 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Unable to load ledger transactions. <button type="button" onClick={() => void ledger.refetch()} className="font-semibold underline">Retry</button></div> : !events.length ? <p className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">No ledger transactions are available for this leave type.</p> : <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[580px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Change (Days)</th><th className="px-4 py-3 font-semibold">Balance (Days)</th><th className="px-4 py-3 font-semibold">Event / Source</th></tr></thead><tbody className="divide-y divide-slate-100">{events.map((event) => { const style = eventStyle(event.type); const change = changeDays(event); return <tr key={event.id}><td className="whitespace-nowrap px-4 py-3 text-slate-700">{displayDate(event.date)}</td><td className={`whitespace-nowrap px-4 py-3 font-medium ${change < 0 ? 'text-rose-700' : change > 0 ? 'text-emerald-700' : 'text-slate-700'}`}>{formatDays(change)}</td><td className="whitespace-nowrap px-4 py-3 text-slate-700">{event.updatedBalance ?? '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style.badge}`}>{style.label}</span><p className="mt-1 max-w-lg whitespace-normal break-words text-xs text-slate-500">{event.description || 'No source description provided.'}</p></td></tr>; })}</tbody></table></div>}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2" aria-label="Ledger event legend">{(Object.keys(eventStyles) as LeavePolicyEventType[]).map((type) => <span key={type} className="inline-flex items-center gap-2 text-xs text-slate-600"><span className={`rounded-full px-2 py-1 font-medium ${eventStyles[type].badge}`}>{eventStyles[type].label}</span></span>)}</div>
      </section>

      <section aria-labelledby="applying-leave-heading"><h3 id="applying-leave-heading" className="text-base font-semibold text-slate-900">Applying for a Leave</h3><div className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700"><p>Employees can apply for themselves through the leave application form. The form supports full-day and half-day requests.</p><p className="mt-2 text-xs text-slate-500">Manager-on-behalf rules and any leave-type-specific application settings are not present in the available policy data.</p></div></section>

      <section aria-labelledby="leave-restrictions-heading"><h3 id="leave-restrictions-heading" className="text-base font-semibold text-slate-900">Restriction for Applying Leave</h3><div className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700"><ul className="list-disc space-y-1 pl-5"><li>Start dates more than three calendar days in the past are not accepted by the application form.</li><li>End date must be the same as or later than the start date.</li><li>Half-day leave must cover one date and requires a session selection.</li></ul><p className="mt-3 text-xs text-slate-500">Minimum notice, comment requirements, and leave-type-specific backdating rules are not supplied by the policy API.</p></div></section>

      <section aria-labelledby="after-joining-heading"><h3 id="after-joining-heading" className="text-base font-semibold text-slate-900">Restrictions After Joining</h3><p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No after-joining restrictions are available for this leave type.</p></section>
    </div>}
  </section></div>;
}
