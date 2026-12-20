import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';
import { formatDisplayDate } from '../../../utils/date';
import { Spinner } from '../components/Spinner';
import { useReviewPartialDayRequest, useTeamPartialDayRequests } from '../hooks/useAttendanceQueries';
import { isApprover } from '../utils/ownershipGuard';
import type { PartialDayStatus, TeamPartialDayRequest } from '../types/attendance.types';

const chip: Record<PartialDayStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
};

/** Manager view: partial-day requests of the manager's team. Approve / reject with an optimistic status chip. */
export default function PartialDayApprovalPage() {
  const { user, isAdmin, isHr } = useAuth();
  const query = useTeamPartialDayRequests(user.employeeId);
  const review = useReviewPartialDayRequest(user.employeeId);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  // pending first, then the ones already decided in this session (so the chip change stays visible)
  const rows = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING')),
    [query.data]
  );
  const pendingCount = rows.filter((row) => row.status === 'PENDING').length;

  async function decide(request: TeamPartialDayRequest, decision: 'APPROVED' | 'REJECTED', rejectionReason?: string) {
    try {
      await review.mutateAsync({ request, decision, rejectionReason });
      toast.success(decision === 'APPROVED' ? `Approved ${request.employee_name}'s request.` : `Rejected ${request.employee_name}'s request.`);
      setRejectingId(null);
      setReason('');
    } catch (error) {
      toast.error(getAttendanceErrorMessage(error));
    }
  }

  function submitReject(request: TeamPartialDayRequest) {
    if (reason.trim().length < 5) {
      setReasonError('Please give a reason (at least 5 characters).');
      return;
    }
    setReasonError(null);
    void decide(request, 'REJECTED', reason);
  }

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">Team Partial-Day Requests</h2>
        <p className="text-xs text-slate-500">{pendingCount} pending · {isAdmin || isHr ? 'requests across the organization' : 'requests from employees who report to you'}</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              {['Employee', 'Date', 'Absence type', 'Start – End', 'Reason', 'Status', 'Action'].map((heading) => <th key={heading} scope="col" className="px-4 py-2.5 font-semibold">{heading}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {query.isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>}
            {query.isError && <tr><td colSpan={7} role="alert" className="px-4 py-8 text-center text-rose-600">
              {getAttendanceErrorMessage(query.error)} <button type="button" onClick={() => void query.refetch()} className="ml-2 underline">Retry</button>
            </td></tr>}
            {!query.isLoading && !query.isError && rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No partial-day requests from your team.</td></tr>}
            {rows.map((row) => {
              const busy = review.isPending && review.variables?.request.id === row.id;
              const canReview = row.status === 'PENDING' && isApprover(user.id, row);
              return (
                <tr key={row.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3"><span className="font-medium">{row.employee_name}</span><span className="block text-[11px] text-slate-400">{row.employee_id}</span></td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDisplayDate(row.request_date)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.absence_type}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.start_time.slice(0, 5)} – {row.end_time.slice(0, 5)}</td>
                  <td className="max-w-xs px-4 py-3">
                    {row.reason}
                    {row.status === 'REJECTED' && row.rejection_reason && <span className="block text-[11px] text-rose-600">Rejected: {row.rejection_reason}</span>}
                  </td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${chip[row.status]}`}>{row.status}</span></td>
                  <td className="px-4 py-3">
                    {canReview ? (
                      rejectingId === row.id ? (
                        <div className="w-56 space-y-2">
                          <textarea
                            rows={2} value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Rejection reason" placeholder="Reason for rejecting…"
                            className="block w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                          />
                          {reasonError && <p className="text-[11px] text-rose-600">{reasonError}</p>}
                          <div className="flex gap-2">
                            <button type="button" disabled={busy} onClick={() => submitReject(row)} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white disabled:opacity-50">{busy && <Spinner className="h-3 w-3" />}Confirm reject</button>
                            <button type="button" disabled={busy} onClick={() => { setRejectingId(null); setReason(''); setReasonError(null); }} className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-600">Back</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button type="button" disabled={busy} onClick={() => void decide(row, 'APPROVED')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50">{busy && <Spinner className="h-3 w-3" />}APPROVE</button>
                          <button type="button" disabled={busy} onClick={() => { setRejectingId(row.id); setReason(''); setReasonError(null); }} className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">REJECT</button>
                        </div>
                      )
                    ) : <span className="text-slate-300">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}