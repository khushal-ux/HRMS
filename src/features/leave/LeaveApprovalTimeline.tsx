import { getAllEmployees } from '../auth/auth';
import { workingDays } from './leaveStore';
import type { LeaveApplication, LeaveApprovalDecision, LeaveType } from './types';

interface Props { application: LeaveApplication; leaveType?: LeaveType; }
type ApprovalLevel = 'rm' | 'hr' | 'md';

const timeLabel = (value?: string | null) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : null;
const actorLabel = (id?: string | null) => {
  if (!id) return 'Approver not recorded';
  const person = getAllEmployees().find((employee) => employee.id === id);
  return person ? `${person.firstName} ${person.lastName}` : id;
};

export default function LeaveApprovalTimeline({ application, leaveType }: Props) {
  const approvals = application.approvals;
  const days = workingDays(application);
  const requiresEarnedLeaveHr = application.leaveTypeId === 'LT003' && days > 5;
  const currentStatus = application.status?.toUpperCase();
  const hasMdStage = currentStatus === 'PENDING_MD' || application.approvalStage === 'MD' || (approvals?.md.status !== 'NOT_REQUIRED' && approvals?.md.status !== 'NOT_RECORDED');
  const levels: { key: ApprovalLevel; label: string; decision?: LeaveApprovalDecision }[] = [
    { key: 'rm', label: 'RM Approval', decision: approvals?.rm },
  ];
  if (requiresEarnedLeaveHr || (approvals?.hr.status !== 'NOT_REQUIRED' && approvals?.hr.status !== 'NOT_RECORDED')) {
    levels.push({ key: 'hr', label: requiresEarnedLeaveHr ? 'HR Admin Approval' : 'HR Approval', decision: approvals?.hr });
  }
  if (hasMdStage) levels.push({ key: 'md', label: 'MD Approval', decision: approvals?.md });

  return <ol className="space-y-4" aria-label="Leave approval timeline">
    {levels.map(({ key, label, decision }) => {
      const status = decision?.status ?? 'NOT_RECORDED';
      const fallbackPending = key === 'rm' ? currentStatus === 'PENDING_RM' : key === 'hr' ? currentStatus === 'PENDING_HR' : currentStatus === 'PENDING_MD';
      const isPending = status === 'PENDING' || (status === 'NOT_RECORDED' && fallbackPending);
      const timestamp = status === 'APPROVED' ? decision?.approvedAt : status === 'REJECTED' ? decision?.rejectedAt : null;
      const rejectionReason = status === 'REJECTED' ? decision?.rejectionReason ?? (application.rejectedAtStage?.toLowerCase() === key ? application.rejectionReason : null) : null;
      return <li key={key} className="relative border-l-2 border-slate-200 pl-5 last:border-transparent">
        <span className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ${status === 'APPROVED' ? 'bg-emerald-500' : status === 'REJECTED' ? 'bg-rose-500' : isPending ? 'bg-amber-400' : 'bg-slate-300'}`} />
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-slate-800">{label}</h3><span className="text-xs font-medium text-slate-500">{status === 'NOT_REQUIRED' ? 'Not required' : status === 'NOT_RECORDED' ? (isPending ? 'Pending' : 'Not recorded') : status}</span></div>
        <p className="mt-1 text-sm text-slate-600">{actorLabel(decision?.approverId ?? (isPending && ((key === 'rm' && currentStatus === 'PENDING_RM') || (key === 'hr' && currentStatus === 'PENDING_HR') || (key === 'md' && currentStatus === 'PENDING_MD')) ? application.currentApproverId : null))}</p>
        {timestamp && <p className="mt-1 text-xs text-slate-500">{status === 'APPROVED' ? 'Approved' : 'Rejected'} {timeLabel(timestamp)}</p>}
        {rejectionReason && <p className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-700">Reason: {rejectionReason}</p>}
      </li>;
    })}
    {!approvals && <li className="text-xs text-slate-500">Approval details were not supplied for this request.</li>}
    <li className="sr-only">Leave type: {leaveType?.name ?? application.leaveTypeId}</li>
  </ol>;
}
