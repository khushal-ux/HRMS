import { formatDisplayDate } from '../../utils/date';
import { workingDays } from './leaveStore';
import LeaveStatusBadge from './LeaveStatusBadge';
import { getAllEmployees } from '../auth/auth';
import type { LeaveApplication, LeaveType } from './types';

interface Props {
  records: LeaveApplication[];
  leaveTypes: LeaveType[];
  isLoading: boolean;
  onSelect: (application: LeaveApplication) => void;
}

export default function LeaveHistoryTable({ records, leaveTypes, isLoading, onSelect }: Props) {
  const displayUser = (id?: string | null) => {
    const person = id ? getAllEmployees().find((user) => user.id === id) : undefined;
    return person ? `${person.firstName} ${person.lastName}` : id ?? '—';
  };
  const displayTimestamp = (value?: string | null) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const progress = (item: LeaveApplication) => {
    const status = item.status?.toUpperCase();
    if (status === 'PENDING_RM') return <>Submitted · Waiting for {displayUser(item.currentApproverId)}</>;
    if (status === 'PENDING_HR') return <>RM approved by {displayUser(item.approvals?.rm.approverId)} on {displayTimestamp(item.approvals?.rm.approvedAt)} · Waiting for HR</>;
    if (status === 'PENDING_MD') return <>Submitted · Waiting for {displayUser(item.currentApproverId)} (MD)</>;
    if (status === 'APPROVED') {
      const finalDecision = item.approvals?.md.status === 'APPROVED' ? item.approvals.md : item.approvals?.hr.status === 'APPROVED' ? item.approvals.hr : undefined;
      return <>Fully approved{finalDecision?.approverId ? ` by ${displayUser(finalDecision.approverId)}` : item.approvedBy ? ` by ${displayUser(item.approvedBy)}` : ''}{finalDecision?.approvedAt || item.approvedAt ? ` on ${displayTimestamp(finalDecision?.approvedAt ?? item.approvedAt)}` : ''}</>;
    }
    if (status === 'REJECTED') {
      const level = item.rejectedAtStage ?? (item.approvals?.rm.status === 'REJECTED' ? 'RM' : item.approvals?.hr.status === 'REJECTED' ? 'HR' : item.approvals?.md.status === 'REJECTED' ? 'MD' : null);
      const rejectingDecision = level ? item.approvals?.[level.toLowerCase() as 'rm' | 'hr' | 'md'] : undefined;
      const rejectedBy = item.rejectedBy ?? rejectingDecision?.approverId;
      return <>{`Rejected${level ? ` by ${level}` : ''}`}{rejectedBy ? ` · ${displayUser(rejectedBy)}` : ''}{item.rejectedAt ?? rejectingDecision?.rejectedAt ? ` · ${displayTimestamp(item.rejectedAt ?? rejectingDecision?.rejectedAt)}` : ''}{item.rejectionReason ? <span className="mt-1 block text-rose-700">Reason: {item.rejectionReason}</span> : null}</>;
    }
    return <>Status recorded</>;
  };
  return <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Type', 'From', 'To', 'Days', 'Status & approval progress', 'Applied'].map((heading) => <th key={heading} className="px-5 py-3 font-semibold">{heading}</th>)}</tr></thead>
    {isLoading ? <tbody className="divide-y divide-slate-100" aria-label="Loading leave history">{Array.from({ length: 5 }, (_, index) => <tr key={index}>{Array.from({ length: 6 }, (_, cell) => <td key={cell} className="px-5 py-5"><span className="block h-4 animate-pulse rounded bg-slate-100" /></td>)}</tr>)}</tbody>
    : records.length === 0 ? <tbody><tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">No leave applications match these filters.</td></tr></tbody>
    : <tbody className="divide-y divide-slate-100">{records.map((item) => <tr key={item.id} role="button" tabIndex={0} aria-label={`View leave request ${item.id}`} onClick={() => onSelect(item)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(item); } }} className="cursor-pointer text-slate-700 hover:bg-indigo-50/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500">
      <td className="px-5 py-4 font-medium text-slate-900">{leaveTypes.find((type) => type.id === item.leaveTypeId)?.name ?? 'Leave'}</td>
      <td className="whitespace-nowrap px-5 py-4">{formatDisplayDate(item.startDate)}</td><td className="whitespace-nowrap px-5 py-4">{formatDisplayDate(item.endDate)}</td>
      <td className="px-5 py-4">{workingDays(item)}</td><td className="max-w-80 px-5 py-4"><LeaveStatusBadge status={item.status} /><p className="mt-1 text-xs leading-5 text-slate-500">{progress(item)}</p></td>
      <td className="whitespace-nowrap px-5 py-4">{item.createdAt ? displayTimestamp(item.createdAt) : '—'}</td>
    </tr>)}</tbody>}
  </table></div>;
}
