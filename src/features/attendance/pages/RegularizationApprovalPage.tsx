import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';
import { formatDisplayDate } from '../../../utils/date';
import { getAllEmployees } from '../../auth/auth';
import { notifyUser } from '../../notifications/notificationStore';
import { Spinner } from '../components/Spinner';
import { useReviewRegularizationRequest, useTeamRegularizationRequests } from '../hooks/useAttendanceQueries';
import { isApprover, getApproverChain } from '../utils/ownershipGuard';
import { filterRegularizationApprovals } from '../utils/attendanceSelectors';
import type { RegularizationOverallStatus, TeamRegularizationRequest } from '../types/attendance.types';

const statusStyles: Record<RegularizationOverallStatus, string> = {
  PENDING_RM: 'bg-amber-50 text-amber-700',
  PENDING_DLM: 'bg-blue-50 text-blue-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
};

function formatProposedTime(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function RegularizationApprovalPage() {
  const { user, isAdmin, isHr } = useAuth();
  const query = useTeamRegularizationRequests(user.employeeId);
  const review = useReviewRegularizationRequest(user.employeeId);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const rows = useMemo(
    () => filterRegularizationApprovals(query.data ?? [], isAdmin || isHr)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [query.data, isAdmin, isHr]
  );
  const pendingCount = rows.filter((row) =>
    (row.overall_status === 'PENDING_RM' || row.overall_status === 'PENDING_DLM')
    && ((isAdmin || isHr) || isApprover(user.id, row))
  ).length;

  async function decide(request: TeamRegularizationRequest, decision: 'APPROVED' | 'REJECTED', rejectionReason?: string) {
    try {
      await review.mutateAsync({ request, decision, rejectionReason });
      if (decision === 'APPROVED' && request.overall_status === 'PENDING_RM') {
        const { dlm } = getApproverChain(request.employee_id);
        if (dlm?.status === 'Active') {
          const person = getAllEmployees().find((employee) => employee.employeeId === request.employee_id);
          const employeeName = person ? `${person.firstName} ${person.lastName}` : request.employee_name;
          notifyUser(dlm.id, `${employeeName}'s regularization request for ${request.request_date} is awaiting Admin approval.`, '/attendance/regularization/approvals');
        }
      }
      toast.success(decision === 'APPROVED' ? 'Regularization request approved.' : 'Regularization request rejected.');
      setRejectingId(null);
      setReason('');
    } catch (error) {
      toast.error(getAttendanceErrorMessage(error));
    }
  }

  function submitReject(request: TeamRegularizationRequest) {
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
        <h2 className="text-sm font-semibold text-slate-900">Regularization Requests</h2>
        <p className="text-xs text-slate-500">
          {pendingCount} pending · {isAdmin || isHr ? 'requests across the organization' : 'requests assigned to your approval chain'}
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              {['Employee', 'Date', 'Type', 'Proposed In', 'Proposed Out', 'Note', 'Status', 'Action'].map((heading) => <th key={heading} scope="col" className="px-4 py-2.5 font-semibold">{heading}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {query.isLoading && <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>}
            {query.isError && <tr><td colSpan={8} role="alert" className="px-4 py-8 text-center text-rose-600">
              {getAttendanceErrorMessage(query.error)} <button type="button" onClick={() => void query.refetch()} className="ml-2 underline">Retry</button>
            </td></tr>}
            {!query.isLoading && !query.isError && rows.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No regularization requests found.</td></tr>}
            {rows.map((row) => {
              const busy = review.isPending && review.variables?.request.id === row.id;
              const canReview = isApprover(user.id, row);
              return (
                <tr key={row.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3"><span className="font-medium">{row.employee_name}</span><span className="block text-[11px] text-slate-400">{row.employee_id}</span></td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDisplayDate(row.request_date)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.reg_type === 'TYPE_A' ? 'With times' : 'No times'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatProposedTime(row.proposed_clock_in)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatProposedTime(row.proposed_clock_out)}</td>
                  <td className="max-w-xs px-4 py-3">{row.note}{row.overall_status === 'REJECTED' && row.rejection_reason && <span className="mt-1 block text-[11px] text-rose-600">Rejected: {row.rejection_reason}</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusStyles[row.overall_status]}`}>{row.overall_status === 'PENDING_DLM' ? 'Pending approval' : row.overall_status.replace('PENDING_', 'Pending ')}</span></td>
                  <td className="px-4 py-3">
                    {canReview ? rejectingId === row.id ? (
                      <div className="w-56 space-y-2">
                        <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Rejection reason" placeholder="Reason for rejecting…" className="block w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none" />
                        {reasonError && <p className="text-[11px] text-rose-600">{reasonError}</p>}
                        <div className="flex gap-2">
                          <button type="button" disabled={busy} onClick={() => submitReject(row)} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white disabled:opacity-50">{busy && <Spinner className="h-3 w-3" />}Confirm reject</button>
                          <button type="button" disabled={busy} onClick={() => { setRejectingId(null); setReason(''); setReasonError(null); }} className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-600">Back</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void decide(row, 'APPROVED')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50">{busy && <Spinner className="h-3 w-3" />}Approve</button>
                        <button type="button" disabled={busy} onClick={() => { setRejectingId(row.id); setReason(''); setReasonError(null); }} className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">Reject</button>
                      </div>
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
