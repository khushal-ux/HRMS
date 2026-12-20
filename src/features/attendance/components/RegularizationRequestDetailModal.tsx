import { useEffect } from 'react';
import { formatDisplayDate, formatTime } from '../../../utils/date';
import { ApprovalStatusTimeline } from './ApprovalStatusTimeline';
import type { RegularizationOverallStatus, RegularizationRequestRecord } from '../types/attendance.types';

interface RegularizationRequestDetailModalProps {
  request: RegularizationRequestRecord | null;
  onClose: () => void;
}

const overallLabel: Record<RegularizationOverallStatus, { text: string; className: string }> = {
  PENDING_RM: { text: 'Pending RM', className: 'bg-amber-50 text-amber-700' },
  PENDING_DLM: { text: 'Pending final approval', className: 'bg-amber-50 text-amber-700' },
  APPROVED: { text: 'Approved', className: 'bg-emerald-50 text-emerald-700' },
  REJECTED: { text: 'Rejected', className: 'bg-rose-50 text-rose-700' },
};

/** Opens when a regularization row is clicked in the requests feed. Read-only: shows the request and its RM -> DLM timeline. */
export function RegularizationRequestDetailModal({ request, onClose }: RegularizationRequestDetailModalProps) {
  useEffect(() => {
    if (!request) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!request) return null;
  const overall = overallLabel[request.overall_status];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reg-detail-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="reg-detail-title" className="text-base font-semibold text-slate-900">Regularization · {formatDisplayDate(request.request_date)}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{request.reg_type === 'TYPE_A' ? 'With times' : 'No times'}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${overall.className}`}>{overall.text}</span>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
          {request.reg_type === 'TYPE_A' && (
            <>
              <div><dt className="text-slate-500">Proposed clock in</dt><dd className="mt-0.5 font-semibold text-slate-900">{formatTime(request.proposed_clock_in)}</dd></div>
              <div><dt className="text-slate-500">Proposed clock out</dt><dd className="mt-0.5 font-semibold text-slate-900">{formatTime(request.proposed_clock_out)}</dd></div>
            </>
          )}
          <div className="col-span-2"><dt className="text-slate-500">Note</dt><dd className="mt-0.5 text-slate-800">{request.note}</dd></div>
        </dl>

        {request.overall_status === 'REJECTED' && request.rejection_reason && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">Rejected: {request.rejection_reason}</p>
        )}

        <h3 className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Approval status</h3>
        <ApprovalStatusTimeline request={request} />

        <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Close</button>
        </div>
      </div>
    </div>
  );
}