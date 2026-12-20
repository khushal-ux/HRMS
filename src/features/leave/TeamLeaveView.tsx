import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getTeamLeaveApprovals, approveManagerLeaveRequest, rejectManagerLeaveRequest, type ApprovalInboxResult } from '../approvals/approvalsApi';
import type { LeaveApprovalFilters } from './types';
import { useLeaveTypes } from './useLeave';
import LeaveApprovalCard from './LeaveApprovalCard';

type TeamFilters = { fromDate: string; toDate: string; status: string; type: string };
const emptyFilters: TeamFilters = { fromDate: '', toDate: '', status: 'all', type: 'all' };
const readUrlState = () => {
  const params = new URLSearchParams(window.location.search);
  const numberParam = (key: string, fallback: number, max: number) => {
    const parsed = Number(params.get(key));
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= max ? parsed : fallback;
  };
  return {
    filters: { fromDate: params.get('fromDate') ?? '', toDate: params.get('toDate') ?? '', type: params.get('type') ?? 'all', status: params.get('status') ?? 'all' },
    page: numberParam('page', 1, 100000), limit: numberParam('limit', 10, 50),
  };
};
function writeUrlState(filters: TeamFilters, page: number, limit: number) {
  const url = new URL(window.location.href);
  const values: Record<string, string> = { fromDate: filters.fromDate, toDate: filters.toDate, type: filters.type, status: filters.status, page: String(page), limit: String(limit) };
  Object.entries(values).forEach(([key, value]) => { if (!value || value === 'all' || (key === 'page' && value === '1') || (key === 'limit' && value === '10')) url.searchParams.delete(key); else url.searchParams.set(key, value); });
  window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

export default function TeamLeaveView() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [initial] = useState(readUrlState);
  const [filters, setFilters] = useState<TeamFilters>(initial.filters);
  const [page, setPage] = useState(initial.page);
  const [limit, setLimit] = useState(initial.limit);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const appliedFilters: LeaveApprovalFilters = useMemo(() => ({ ...filters, page, limit }), [filters, page, limit]);
  const queryKey = ['team-leave-approvals', user.id, appliedFilters] as const;
  const query = useQuery<ApprovalInboxResult>({ queryKey, queryFn: () => getTeamLeaveApprovals(appliedFilters) });
  const leaveTypes = useLeaveTypes();
  useEffect(() => {
    const restore = () => { const state = readUrlState(); setFilters(state.filters); setPage(state.page); setLimit(state.limit); };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const mutation = useMutation<unknown, Error, { id: string; decision: 'approve' | 'reject'; reason?: string }, { previous?: ApprovalInboxResult }>({
    mutationFn: ({ id, decision, reason }) => decision === 'approve' ? approveManagerLeaveRequest(id) : rejectManagerLeaveRequest(id, reason ?? ''),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ApprovalInboxResult>(queryKey);
      if (previous) queryClient.setQueryData(queryKey, { ...previous, data: previous.data.filter((item) => item.id !== id), pagination: { ...previous.pagination, total: Math.max(0, previous.pagination.total - 1) } });
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      setToast({ kind: 'error', message: error.message || 'Leave request could not be processed.' });
      window.setTimeout(() => setToast(null), 5000);
    },
    onSuccess: (_result, variables) => {
      setToast({ kind: 'success', message: variables.decision === 'approve' ? 'Request approved and forwarded to HR.' : 'Leave request rejected.' });
      const updated = queryClient.getQueryData<ApprovalInboxResult>(queryKey);
      if (page > 1 && updated?.data.length === 0) setPage((current) => Math.max(1, current - 1));
      window.setTimeout(() => setToast(null), 4000);
    },
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: ['team-leave-approvals', user.id] }); void queryClient.invalidateQueries({ queryKey: ['leave'] }); },
  });
  const result = query.data;
  const records = result?.data ?? [];
  const total = result?.pagination.total ?? 0;
  const totalPages = Math.max(1, result?.pagination.totalPages ?? 1);
  const invalidDateRange = Boolean(filters.fromDate && filters.toDate && filters.fromDate > filters.toDate);

  function changeFilter<Key extends keyof TeamFilters>(key: Key, value: TeamFilters[Key]) {
    const nextFilters = { ...filters, [key]: value };
    setFilters(nextFilters);
    setPage(1);
    writeUrlState(nextFilters, 1, limit);
  }

  function changePage(nextPage: number) { setPage(nextPage); writeUrlState(filters, nextPage, limit); }
  function changeLimit(nextLimit: number) { setLimit(nextLimit); setPage(1); writeUrlState(filters, 1, nextLimit); }
  function resetFilters() { setFilters(emptyFilters); setPage(1); setLimit(10); writeUrlState(emptyFilters, 1, 10); }

  return <div className="mx-auto max-w-6xl space-y-6">
    {toast && <div role={toast.kind === 'error' ? 'alert' : 'status'} className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.kind === 'success' ? 'bg-emerald-700' : 'bg-rose-700'}`}>{toast.message}</div>}
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Team Leave Approvals</h1><p className="mt-1 text-sm text-slate-500">Review requests assigned to you as Reporting Manager.</p></div><div className="rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm"><p className="text-xs font-medium text-slate-500">Assigned requests</p><p className="mt-1 text-xl font-bold text-slate-900">{query.isLoading ? '—' : total}</p></div></div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Requests awaiting RM review</h2><p className="mt-1 text-xs text-slate-500">Only requests assigned to your account are shown.</p></div><div className="flex flex-wrap gap-2">
        <label className="text-xs text-slate-500">From<input aria-label="Filter from date" type="date" value={filters.fromDate} onChange={(event) => changeFilter('fromDate', event.target.value)} className="ml-2 rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-700" /></label>
        <label className="text-xs text-slate-500">To<input aria-label="Filter to date" type="date" value={filters.toDate} onChange={(event) => changeFilter('toDate', event.target.value)} className="ml-2 rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-700" /></label>
        <select aria-label="Filter by leave type" value={filters.type} onChange={(event) => changeFilter('type', event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All leave types</option>{(leaveTypes.data ?? []).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
        <select aria-label="Filter by status" value={filters.status} onChange={(event) => changeFilter('status', event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="PENDING_RM">Pending RM</option></select>
        <button type="button" onClick={resetFilters} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Reset filters</button>
      </div>{invalidDateRange && <p role="alert" className="text-sm text-rose-700">From date must be on or before the to date.</p>}</div>
      {query.isLoading ? <p className="px-5 py-10 text-center text-sm text-slate-500">Loading team leave requests...</p> : query.isError ? <div className="px-5 py-10 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load team leave requests.</p><button onClick={() => void query.refetch()} className="mt-3 text-sm font-medium text-indigo-700">Try again</button></div> : invalidDateRange || !records.length ? <p className="px-5 py-12 text-center text-sm text-slate-500">No assigned leave requests match these filters.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Employee Name', 'Leave Type', 'From Date', 'To Date', 'Number of Days', 'Reason', 'Applied Date', 'Status', 'Actions'].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{records.map((request) => <LeaveApprovalCard key={request.id} request={request} leaveTypeName={leaveTypes.data?.find((type) => type.id === request.leaveTypeId)?.name ?? request.leaveTypeId} isProcessing={mutation.isPending} onApprove={async () => { await mutation.mutateAsync({ id: request.id, decision: 'approve' }); }} onReject={async (reason) => { await mutation.mutateAsync({ id: request.id, decision: 'reject', reason }); }} />)}</tbody></table></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm"><span className="text-slate-500">{total ? `Showing ${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total} requests` : '0 requests'}</span><div className="flex items-center gap-2"><label className="text-xs text-slate-500">Rows<select aria-label="Page size" value={limit} onChange={(event) => changeLimit(Number(event.target.value))} className="ml-2 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></label><button type="button" disabled={page <= 1 || query.isFetching} onClick={() => changePage(Math.max(1, page - 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Previous</button><span className="text-slate-600">Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages || query.isFetching} onClick={() => changePage(Math.min(totalPages, page + 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Next</button></div></div>
    </section>
  </div>;
}
