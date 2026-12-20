import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { inrAmount } from './currencyFormat';
import { getClaims, settleAdvance, type AdvanceRequest } from './claimsApi';
import type { ExpenseClaim } from './claimsApi';

const statusStyles: Record<string, string> = { PENDING: 'bg-slate-100 text-slate-700', APPROVED: 'bg-blue-50 text-blue-700', PARTIALLY_SETTLED: 'bg-amber-50 text-amber-800', SETTLED: 'bg-emerald-50 text-emerald-700' };
const normalizedStatus = (advance: AdvanceRequest) => String(advance.settlement_status ?? advance.settlementStatus ?? advance.status ?? 'PENDING').toUpperCase();
const approvedAmount = (advance: AdvanceRequest) => Number(advance.approved_amount_inr ?? advance.approvedAmount ?? 0);
const settledAmount = (advance: AdvanceRequest) => Number(advance.settled_amount_inr ?? advance.settledAmount ?? 0);
const claimOwner = (claim: ExpenseClaim) => claim.employeeId ?? claim.employee_id;
const fullyApproved = (claim: ExpenseClaim) => String(claim.rm_status ?? claim.rmStatus ?? '').toUpperCase() === 'APPROVED' && String(claim.finance_status ?? claim.financeStatus ?? '').toUpperCase() === 'APPROVED';

export default function AdvanceDetailPage({ advance, onBack }: { advance: AdvanceRequest; onBack: () => void }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [claimId, setClaimId] = useState('');
  const claims = useQuery({ queryKey: ['expense-claims', user.employeeId, 'settlement-options'], queryFn: () => getClaims(1, 100) });
  const eligible = useMemo(() => (claims.data?.data ?? []).filter((claim) => claimOwner(claim) === user.employeeId && fullyApproved(claim)), [claims.data, user.employeeId]);
  const mutation = useMutation({
    mutationFn: () => settleAdvance(advance.id, claimId),
    onSuccess: async () => { toast.success('Advance settlement submitted.'); setClaimId(''); await Promise.all([client.invalidateQueries({ queryKey: ['advances', user.employeeId] }), client.invalidateQueries({ queryKey: ['expense-claims'] })]); },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to settle advance.'),
  });
  const approved = Number.isFinite(approvedAmount(advance)) ? Math.max(0, approvedAmount(advance)) : 0;
  const settled = Number.isFinite(settledAmount(advance)) ? Math.max(0, settledAmount(advance)) : 0;
  const percent = approved > 0 ? Math.min(100, (settled / approved) * 100) : 0;
  const status = normalizedStatus(advance);
  const statusClass = statusStyles[status] ?? statusStyles.PENDING;
  const reference = (claim: ExpenseClaim) => claim.reference ?? claim.claim_reference ?? claim.id;
  const amount = (claim: ExpenseClaim) => Number(claim.total_amount ?? claim.totalAmount ?? 0);
  return <section className="space-y-5">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900"><ArrowLeft size={16} /> Back to advances</button>
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Advance reference</p><h2 className="mt-1 text-xl font-bold text-slate-900">{advance.reference ?? advance.advance_reference ?? advance.id}</h2><p className="mt-1 text-sm text-slate-600">{advance.purpose ?? 'Advance'}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass}`}>{status}</span></header>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div><dt className="text-xs text-slate-500">Requested amount</dt><dd className="mt-1 font-semibold">{inrAmount(Number(advance.amount ?? 0))}</dd></div><div><dt className="text-xs text-slate-500">Approved amount</dt><dd className="mt-1 font-semibold">{approved > 0 ? inrAmount(approved) : '—'}</dd></div><div><dt className="text-xs text-slate-500">Settled amount</dt><dd className="mt-1 font-semibold">{inrAmount(settled)}</dd></div><div><dt className="text-xs text-slate-500">Settlement deadline</dt><dd className="mt-1 font-semibold">{advance.settlement_deadline ? new Date(`${advance.settlement_deadline.slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN') : '—'}</dd></div></dl>
      <div className="mt-6"><div className="mb-2 flex justify-between gap-2 text-sm"><span className="font-medium text-slate-700">Settlement progress</span><span className="font-semibold text-slate-900">{percent.toFixed(0)}%</span></div><div role="progressbar" aria-label="Settlement progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-slate-500">{inrAmount(settled)} of {approved > 0 ? inrAmount(approved) : '—'}</p></div>
    </article>
    <form onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Settle with an approved claim</h3><label className="mt-4 block text-sm font-medium text-slate-700">Select Approved Claim<select aria-label="Select Approved Claim" value={claimId} onChange={(event) => setClaimId(event.target.value)} disabled={claims.isLoading || !eligible.length} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">{claims.isLoading ? 'Loading approved claims…' : eligible.length ? 'Choose a claim' : 'No fully approved claims available'}</option>{eligible.map((claim) => <option key={claim.id} value={claim.id}>{reference(claim)} · {inrAmount(amount(claim))}</option>)}</select></label>
      {claims.isError && <p role="alert" className="mt-2 text-sm text-rose-700">Unable to load claims. <button type="button" onClick={() => void claims.refetch()} className="underline">Retry</button></p>}{mutation.isError && <p role="alert" className="mt-2 text-sm text-rose-700">{mutation.error.message}</p>}
      <button type="submit" disabled={!claimId || mutation.isPending || status === 'SETTLED'} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{mutation.isPending ? 'Submitting…' : 'Submit settlement'}</button>
    </form>
  </section>;
}
