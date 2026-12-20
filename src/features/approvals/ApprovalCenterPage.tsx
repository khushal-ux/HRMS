import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getAllEmployees } from '../auth/auth';
import { leaveTypes } from '../leave/leaveStore';
import { workingDays } from '../leave/leaveStore';
import { expenseCategories } from '../expenses/expenseStore';
import CurrencyDisplay from '../expenses/CurrencyDisplay';
import { approveExpense, approveDocumentRequest, approveLeaveRequest, approveHrExpenseAsAdmin, getPendingDocumentApprovals, getPendingExpenseApprovals, getPendingHrExpenseApprovalsForAdmin, getPendingLeaveApprovalsForHr, rejectDocumentRequest, rejectExpense, rejectHrExpenseAsAdmin, rejectLeaveRequest, type ApprovalDocument, type ApprovalExpense, type ApprovalLeave } from './approvalsApi';
import RejectionReasonModal from './components/RejectionReasonModal';

export type ApprovalKind = 'expenses' | 'documents' | 'leaves';
type ApprovalItem = ApprovalExpense | ApprovalDocument | ApprovalLeave;
const config = {
  expenses: { title: 'Expense Approvals', description: 'Review employee expense claims awaiting HR approval.', query: getPendingExpenseApprovals },
  documents: { title: 'Document Approvals', description: 'Review employee documents submitted for Admin verification.', query: getPendingDocumentApprovals },
  leaves: { title: 'Leave Approvals', description: 'Review RM-approved employee leave applications awaiting HR review.' },
};
const date = (value?: string) => value ? new Date(value).toLocaleDateString() : '—';
const statusClass = (value: string) => value.toUpperCase() === 'APPROVED' || value.toUpperCase() === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' : value.toUpperCase() === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';

export default function ApprovalCenterPage({ kind, expenseAuthority = 'hr' }: { kind: ApprovalKind; expenseAuthority?: 'hr' | 'admin' }) {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const queryKey = ['approvals', kind, expenseAuthority];
  const adminExpenseQueue = kind === 'expenses' && expenseAuthority === 'admin';
  const query = useQuery<ApprovalItem[]>({ queryKey, queryFn: async () => {
    if (kind === 'leaves') return getPendingLeaveApprovalsForHr();
    if (kind === 'expenses') return adminExpenseQueue ? getPendingHrExpenseApprovalsForAdmin() : getPendingExpenseApprovals();
    return getPendingDocumentApprovals();
  }, enabled: (kind !== 'documents' || isAdmin) && (!adminExpenseQueue || isAdmin) });
  const employees = getAllEmployees();
  const items = (query.data ?? []).filter((item) => item.employeeId !== user.employeeId && `${item.employeeName} ${item.id}`.toLowerCase().includes(search.toLowerCase()));
  const mutation = useMutation<unknown, Error, { item: ApprovalItem; reason: string | null }>({
    mutationFn: ({ item, reason }: { item: ApprovalItem; reason: string | null }) => {
      if (kind === 'expenses') return adminExpenseQueue ? reason ? rejectHrExpenseAsAdmin(item.id, reason) : approveHrExpenseAsAdmin(item.id) : reason ? rejectExpense(item.id, user.id, reason) : approveExpense(item.id, user.id);
      if (kind === 'documents') return reason ? rejectDocumentRequest(item.id, reason) : approveDocumentRequest(item.id);
      return reason ? rejectLeaveRequest(item.id, reason) : approveLeaveRequest(item.id);
    },
    onSuccess: async (_, variables) => {
      setSelected(null);
      setNotice({ kind: 'success', message: variables.reason ? 'Request rejected.' : 'Request approved.' });
      await queryClient.invalidateQueries({ queryKey });
      window.setTimeout(() => setNotice(null), 3500);
    },
    onError: (error) => {
      setNotice({ kind: 'error', message: error.message || 'The request could not be processed.' });
      window.setTimeout(() => setNotice(null), 5000);
    },
  });
  const leaveTypeName = (id: string) => leaveTypes.find((type) => type.id === id)?.name ?? id;
  const employeeName = (employeeId?: string) => { const p = employees.find((person) => person.employeeId === employeeId); return p ? `${p.firstName} ${p.lastName}` : 'Unknown employee'; };
  const title = config[kind].title;
  const description = adminExpenseQueue ? 'Review expense claims submitted by HR employees for MD approval.' : config[kind].description;
  if (kind === 'documents' && !isAdmin) return <div className="rounded-xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-xl font-bold text-slate-900">Access denied</h1><p className="mt-2 text-sm text-slate-600">Document approvals are available to Admin users only.</p></div>;
  if (adminExpenseQueue && !isAdmin) return <div className="rounded-xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-xl font-bold text-slate-900">Access denied</h1><p className="mt-2 text-sm text-slate-600">MD expense approvals are available to Admin users only.</p></div>;
  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-500">{description}</p></div><div className="min-w-44 rounded-xl border border-slate-200 bg-white px-7 py-5 shadow-sm"><p className="text-sm font-medium text-slate-500">Pending requests</p><p className="mt-2 text-3xl font-bold text-slate-900">{query.isLoading ? '—' : items.length}</p></div></div>
    {notice && <p role={notice.kind === 'error' ? 'alert' : 'status'} className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${notice.kind === 'success' ? 'bg-emerald-700' : 'bg-rose-700'}`}>{notice.message}</p>}
    {mutation.isError && !selected && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{mutation.error.message || 'The request could not be processed.'}</p>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold text-slate-900">Requests awaiting review</h2><div className="flex gap-2"><input aria-label="Search employees or request" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employee..." className="rounded-lg border border-slate-300 px-3 py-2 text-sm" /><select aria-label="Filter by status" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value="Pending" disabled><option>Pending</option></select></div></div>
      {query.isLoading ? <p className="px-5 py-10 text-center text-sm text-slate-500">Loading approval requests...</p> : query.isError ? <div className="px-5 py-10 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load approval requests.</p><button onClick={() => void query.refetch()} className="mt-3 text-sm font-medium text-indigo-700">Try again</button></div> : items.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">No pending requests found.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{(kind === 'expenses' ? ['Employee', 'Expense', 'Category', 'Amount', 'Expense date', 'Receipt', 'Submitted', 'Status', 'Actions'] : kind === 'documents' ? ['Employee', 'Document', 'Type', 'Uploaded', 'Preview / Download', 'Status', 'Actions'] : ['Employee', 'Leave type', 'From', 'To', 'Days', 'Reason', 'Applied', 'Status', 'Actions']).map((col) => <th key={col} className="px-4 py-3 font-semibold">{col}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => {
        const employee = item.employeeName || employeeName(item.employeeId);
        const canAct = item.employeeId !== user.employeeId && (kind === 'documents' ? (item as ApprovalDocument).verification_status === 'PENDING' : kind === 'expenses' ? (item as ApprovalExpense).status === 'Pending' : ['Pending', 'PENDING_HR'].includes((item as ApprovalLeave).status ?? ''));
        return <tr key={item.id} className="align-top"><td className="px-4 py-4 font-medium text-slate-800">{employee}</td>
          {kind === 'expenses' && (() => { const expense = item as ApprovalExpense; const category = expenseCategories.find((value) => value.id === expense.categoryId)?.name ?? expense.categoryId; return <><td className="px-4 py-4">{expense.title}<p className="mt-1 text-xs text-slate-500">{expense.comment || 'No details provided'}</p></td><td className="px-4 py-4">{category}</td><td className="whitespace-nowrap px-4 py-4"><CurrencyDisplay expense={expense} /></td><td className="px-4 py-4">{date(expense.expenseDate)}</td><td className="px-4 py-4">{date(expense.submittedAt ?? expense.expenseDate)}</td><td className="px-4 py-4">{expense.receiptUrl ? <a href={expense.receiptUrl} target="_blank" rel="noreferrer" className="text-indigo-700 hover:underline">View receipt</a> : <span className="text-slate-400">—</span>}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(expense.status ?? 'Pending')}`}>{expense.status ?? 'Pending'}</span></td></>; })()}
          {kind === 'documents' && (() => { const doc = item as ApprovalDocument; return <><td className="px-4 py-4">{doc.file_name}</td><td className="px-4 py-4 capitalize">{doc.category}</td><td className="px-4 py-4">{date(doc.uploadedAt)}</td><td className="px-4 py-4">{doc.fileUrl ? <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo-700 hover:underline"><FileText size={15} /> Open <ExternalLink size={13} /></a> : <span className="text-slate-400">No preview available</span>}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(doc.verification_status)}`}>{doc.verification_status}</span></td></>; })()}
          {kind === 'leaves' && (() => { const leave = item as ApprovalLeave; return <><td className="px-4 py-4">{leaveTypeName(leave.leaveTypeId)}</td><td className="px-4 py-4">{date(leave.startDate)}</td><td className="px-4 py-4">{date(leave.endDate)}</td><td className="px-4 py-4">{workingDays(leave)}</td><td className="max-w-48 px-4 py-4">{leave.reason}</td><td className="px-4 py-4">{date(leave.createdAt)}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(leave.status ?? 'Pending')}`}>{leave.status ?? 'Pending'}</span></td></>; })()}
          <td className="px-4 py-4"><div className="flex gap-2"><button type="button" disabled={!canAct || mutation.isPending} onClick={() => mutation.mutate({ item, reason: null })} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button type="button" disabled={!canAct || mutation.isPending} onClick={() => { setSelected(item); setRejectionOpen(true); mutation.reset(); }} className="rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button><button type="button" onClick={() => { setRejectionOpen(false); setSelected(item); }} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700">Details</button></div></td>
        </tr>;
      })}</tbody></table></div>}
    </section>
    {selected && !rejectionOpen && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-lg font-semibold text-slate-900">{kind === 'expenses' ? 'Expense details' : kind === 'documents' ? 'Document details' : 'Leave application details'}</h2><dl className="mt-4 space-y-2 text-sm"><div><dt className="inline font-medium">Employee: </dt><dd className="inline">{selected.employeeName}</dd></div><div><dt className="inline font-medium">Request ID: </dt><dd className="inline">{selected.id}</dd></div><div><dt className="inline font-medium">Details: </dt><dd className="inline">{kind === 'expenses' ? (selected as ApprovalExpense).comment || (selected as ApprovalExpense).title : kind === 'documents' ? (selected as ApprovalDocument).file_name : (selected as ApprovalLeave).reason}</dd></div>{kind === 'documents' && (selected as ApprovalDocument).rejectionReason && <div><dt className="inline font-medium">Previous rejection reason: </dt><dd className="inline">{(selected as ApprovalDocument).rejectionReason}</dd></div>}</dl><button type="button" onClick={() => setSelected(null)} className="mt-6 rounded-lg border border-slate-200 px-4 py-2 text-sm">Close</button></section></div>}
    {selected && rejectionOpen && <RejectionReasonModal employeeName={selected.employeeName} requestType={kind.slice(0, -1)} isSubmitting={mutation.isPending} error={mutation.isError ? mutation.error.message : undefined} onCancel={() => { setSelected(null); setRejectionOpen(false); mutation.reset(); }} onConfirm={async (reason) => { await mutation.mutateAsync({ item: selected, reason }); }} />}
  </div>;
}
