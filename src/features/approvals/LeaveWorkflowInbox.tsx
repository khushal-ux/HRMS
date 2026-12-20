import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getAllEmployees } from '../auth/auth';
import { leaveTypes, workingDays, type LeaveApprovalLevel } from '../leave/leaveStore';
import { approveAdminLeaveRequest, approveLeaveRequest, approveManagerLeaveRequest, getAdminLeaveApprovals, getPendingLeaveApprovalsForHr, getTeamLeaveApprovals, rejectAdminLeaveRequest, rejectLeaveRequest, rejectManagerLeaveRequest, type ApprovalLeave } from './approvalsApi';
import RejectionReasonModal from './components/RejectionReasonModal';

const formatDate = (value?: string) => value ? new Date(value).toLocaleDateString() : '—';
const peopleForApprover = (id?: string | null) => {
  const person = id ? getAllEmployees().find((item) => item.id === id) : undefined;
  return person ? `${person.firstName} ${person.lastName}` : id ?? '—';
};
type InboxLevel = LeaveApprovalLevel | 'hr-admin';
const inboxConfig: Record<InboxLevel, { title: string; description: string; query: () => Promise<ApprovalLeave[] | { data: ApprovalLeave[] }> }> = {
  rm: { title: 'Team Leave Approvals', description: 'Review leave applications assigned to you as Reporting Manager.', query: getTeamLeaveApprovals },
  hr: { title: 'Leave Approvals', description: 'Review Reporting Manager approved leave applications awaiting HR review.', query: getPendingLeaveApprovalsForHr },
  md: { title: 'HR Leave Approvals', description: 'Review HR leave applications awaiting Managing Director approval.', query: getAdminLeaveApprovals },
  'hr-admin': { title: 'HR Admin Leave Approvals', description: 'Review Earned Leave requests over five days awaiting HR Admin approval.', query: getPendingLeaveApprovalsForHr },
};

export default function LeaveWorkflowInbox({ level }: { level: InboxLevel }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [selected, setSelected] = useState<ApprovalLeave | null>(null);
  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const query = useQuery<ApprovalLeave[]>({ queryKey: ['leave-approvals', level, user.id], queryFn: async () => { const result = await inboxConfig[level].query(); return Array.isArray(result) ? result : result.data; } });
  const mutation = useMutation({
    mutationFn: ({ item, reason }: { item: ApprovalLeave; reason: string | null }) => {
      if (level === 'rm') return reason ? rejectManagerLeaveRequest(item.id, reason) : approveManagerLeaveRequest(item.id);
      if (level === 'hr' || level === 'hr-admin') return reason ? rejectLeaveRequest(item.id, reason) : approveLeaveRequest(item.id);
      return reason ? rejectAdminLeaveRequest(item.id, reason) : approveAdminLeaveRequest(item.id);
    },
    onSuccess: async (_, variables) => {
      setSelected(null);
      setNotice(variables.reason ? 'Leave request rejected.' : level === 'rm' ? 'Leave request approved and forwarded to HR.' : 'Leave request fully approved.');
      await Promise.all([client.invalidateQueries({ queryKey: ['leave-approvals'] }), client.invalidateQueries({ queryKey: ['leave'] })]);
      window.setTimeout(() => setNotice(''), 4000);
    },
  });
  const isEarnedLeave = (item: ApprovalLeave) => (leaveTypes.find((type) => type.id === item.leaveTypeId)?.name ?? '').toUpperCase().includes('EARNED');
  const records = (query.data ?? []).filter((item) => level !== 'hr-admin' || (isEarnedLeave(item) && workingDays(item) > 5 && (item.mgmt_status?.toUpperCase() === 'PENDING' || item.status?.toUpperCase() === 'PENDING_HR')));
  return <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">{inboxConfig[level].title}</h1><p className="mt-1 text-sm text-slate-500">{inboxConfig[level].description}</p></div><div className="rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm"><p className="text-xs font-medium text-slate-500">Pending requests</p><p className="mt-1 text-xl font-bold text-slate-900">{query.isLoading ? '—' : records.length}</p></div></div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {mutation.isError && !selected && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{mutation.error.message || 'Leave request could not be processed.'}</p>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Requests awaiting your review</h2></div>
    {query.isLoading ? <p className="px-5 py-10 text-center text-sm text-slate-500">Loading leave approvals...</p> : query.isError ? <div className="px-5 py-10 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load leave approvals.</p><button onClick={() => void query.refetch()} className="mt-3 text-sm font-medium text-indigo-700">Try again</button></div> : !records.length ? <p className="px-5 py-12 text-center text-sm text-slate-500">No leave requests are awaiting your review.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Employee Name', 'Leave Type', 'From Date', 'To Date', 'Number of Days', 'Reason', ...(level === 'hr' ? ['RM Approval Information'] : []), 'Applied Date', 'Status', 'Actions'].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{records.map((item) => { const rmApprover = peopleForApprover(item.approvals?.rm.approverId); return <tr key={item.id} className="align-top"><td className="px-4 py-4 font-medium text-slate-800">{item.employeeName}</td><td className="px-4 py-4">{leaveTypes.find((type) => type.id === item.leaveTypeId)?.name ?? item.leaveTypeId}</td><td className="px-4 py-4">{formatDate(item.startDate)}</td><td className="px-4 py-4">{formatDate(item.endDate)}</td><td className="px-4 py-4">{workingDays(item)}</td><td className="max-w-56 px-4 py-4">{item.reason}</td>{level === 'hr' && <td className="px-4 py-4">{rmApprover}<span className="mt-1 block text-xs text-slate-500">Approved {formatDate(item.approvals?.rm.approvedAt ?? undefined)}</span></td>}<td className="px-4 py-4">{formatDate(item.createdAt)}</td><td className="px-4 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{item.status}</span></td><td className="px-4 py-4"><div className="flex gap-2"><button disabled={mutation.isPending} onClick={() => mutation.mutate({ item, reason: null })} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button disabled={mutation.isPending} onClick={() => { mutation.reset(); setRejectionOpen(true); setSelected(item); }} className="rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button><button onClick={() => { setRejectionOpen(false); setSelected(item); }} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700">Details</button></div></td></tr>; })}</tbody></table></div>}
    </section>
    {selected && !rejectionOpen && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-lg font-semibold text-slate-900">Leave application details</h2><dl className="mt-4 space-y-2 text-sm"><div><dt className="inline font-medium">Employee: </dt><dd className="inline">{selected.employeeName}</dd></div><div><dt className="inline font-medium">Dates: </dt><dd className="inline">{formatDate(selected.startDate)} – {formatDate(selected.endDate)} ({workingDays(selected)} days)</dd></div><div><dt className="inline font-medium">Reason: </dt><dd className="inline">{selected.reason}</dd></div><div><dt className="inline font-medium">Request ID: </dt><dd className="inline">{selected.id}</dd></div></dl><button onClick={() => setSelected(null)} className="mt-6 rounded-lg border border-slate-200 px-4 py-2 text-sm">Close</button></section></div>}
    {selected && rejectionOpen && <RejectionReasonModal employeeName={selected.employeeName} requestType="leave application" isSubmitting={mutation.isPending} error={mutation.isError ? mutation.error.message : undefined} onCancel={() => { setSelected(null); setRejectionOpen(false); mutation.reset(); }} onConfirm={async (reason) => { await mutation.mutateAsync({ item: selected, reason }); }} />}
  </div>;
}
