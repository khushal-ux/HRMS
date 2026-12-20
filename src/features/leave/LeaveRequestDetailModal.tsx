import { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatDisplayDate } from '../../utils/date';
import { workingDays } from './leaveStore';
import LeaveApprovalTimeline from './LeaveApprovalTimeline';
import LeaveStatusBadge from './LeaveStatusBadge';
import type { LeaveApplication, LeaveType } from './types';
import { leaveTypes } from './leaveStore';

interface Props { application: LeaveApplication; leaveType?: LeaveType; onClose: () => void; }
const timestamp = (value?: string) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function LeaveRequestDetailModal({ application, leaveType, onClose }: Props) {
  const isLongEarnedLeave = (leaveType?.name ?? leaveTypes.find((item) => item.id === application.leaveTypeId)?.name ?? '').toUpperCase().includes('EARNED') && workingDays(application) > 5;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="leave-detail-title" className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
      <header className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
        <div><h2 id="leave-detail-title" className="text-lg font-semibold text-slate-900">Leave request details</h2><p className="mt-1 text-xs text-slate-500">Request {application.id}</p></div>
        <button type="button" aria-label="Close leave request details" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <div className="space-y-6 p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-medium uppercase text-slate-500">Leave type</dt><dd className="mt-1 text-sm font-medium text-slate-800">{leaveType?.name ?? application.leaveTypeId}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">Status</dt><dd className="mt-1">{isLongEarnedLeave && (application.status?.toUpperCase() === 'PENDING_HR' || application.mgmt_status?.toUpperCase() === 'PENDING') ? <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Awaiting HR Admin</span> : <LeaveStatusBadge status={application.status} />}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">Policy details</dt><dd className="mt-1 text-sm text-slate-700">{leaveType?.policyDetails ?? 'Policy details were not supplied.'}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">Duration</dt><dd className="mt-1 text-sm text-slate-700">{workingDays(application)} working day{workingDays(application) === 1 ? '' : 's'}{application.halfDay ? ` · ${application.halfDaySession === 'FIRST_HALF' ? 'First' : 'Second'} half` : ''}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">Start date</dt><dd className="mt-1 text-sm text-slate-700">{formatDisplayDate(application.startDate)}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">End date</dt><dd className="mt-1 text-sm text-slate-700">{formatDisplayDate(application.endDate)}</dd></div>
          <div><dt className="text-xs font-medium uppercase text-slate-500">Applied</dt><dd className="mt-1 text-sm text-slate-700">{timestamp(application.createdAt)}</dd></div>
          <div className="sm:col-span-2"><dt className="text-xs font-medium uppercase text-slate-500">Reason / note</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{application.reason}</dd></div>
          {application.status?.toUpperCase() === 'REJECTED' && <div role="alert" className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 p-3"><p className="font-semibold text-rose-800">Leave Request Rejected</p><p className="mt-1 text-sm text-rose-700">Rejection Reason: {application.rejectionReason ?? application.approvals?.rm.rejectionReason ?? application.approvals?.hr.rejectionReason ?? application.approvals?.md.rejectionReason ?? 'No rejection reason was provided.'}{application.rejectedBy ? ` · Rejected by ${application.rejectedBy}` : ''}</p></div>}
        </dl>
        <section><h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900">Approval progress</h3><LeaveApprovalTimeline application={application} leaveType={leaveType} /></section>
      </div>
    </section>
  </div>;
}
