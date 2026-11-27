import { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import LeaveBalanceCard from './LeaveBalanceCard';
import LeaveApplyForm from './LeaveApplyForm';
import LeaveHistoryTable from './LeaveHistoryTable';
import PendingLeaveList from './PendingLeaveList';
import { useApplyLeave, useLeaveBalance, useLeaveHistory, useLeaveTypes } from './useLeave';
import type { LeaveStatusCode } from './types';

export default function LeaveDashboard() {
  const [showForm, setShowForm] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<LeaveStatusCode | 'all'>('all');
  const types = useLeaveTypes();
  const balances = useLeaveBalance();
  const history = useLeaveHistory({ page, limit, type: typeFilter, status: statusFilter });
  const apply = useApplyLeave();

  const leaveTypes = types.data ?? [];
  const cards = balances.data ?? [];
  const records = history.data?.data ?? [];
  const pagination = history.data?.pagination;
  const totalPages = pagination?.totalPages ?? (records.length === limit ? page + 1 : page);
  const loadError = types.isError || balances.isError;
  const loading = types.isLoading || balances.isLoading;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leave Management</h1>
          <p className="mt-1 text-sm text-slate-500">Your leave balances and application history</p>
        </div>
        <button onClick={() => { setShowForm((value) => !value); apply.reset(); setApplySuccess(false); }} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={17} /> Apply for leave
        </button>
      </div>

      {loadError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Unable to load leave information. If you turned mock data off, check that the API server is running.</p>}
      {applySuccess && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">Your leave application was submitted successfully.</p>}

      {showForm && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">New leave application</h2>
          <LeaveApplyForm
            serverError={apply.error?.message ?? null}
            onSubmit={async (values) => {
              await apply.mutateAsync(values);
              setShowForm(false);
              setApplySuccess(true);
            }}
          />
        </section>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Your leave balance · {new Date().getFullYear()}</h2>
          <span className="text-xs text-slate-500">{cards.length} leave types</span>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Loading your leave balance...</p>
        ) : cards.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map((balance) => <LeaveBalanceCard key={balance.leaveTypeId} balance={balance} />)}</div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center"><CalendarDays className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm text-slate-600">No leave types are available yet.</p></div>
        )}
      </section>

      <PendingLeaveList />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">Your leave history</h2>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by leave type" value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All types</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
            <select aria-label="Filter by leave status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as LeaveStatusCode | 'all'); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option></select>
            <select aria-label="Rows per page" value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value={10}>10 per page</option><option value={20}>20 per page</option><option value={50}>50 per page</option></select>
          </div>
        </div>
        {history.isError ? <p role="alert" className="px-5 py-8 text-center text-sm text-rose-700">Unable to load leave history. Please try again.</p> : <LeaveHistoryTable records={records} leaveTypes={leaveTypes} isLoading={history.isLoading} />}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm"><span className="text-slate-500">{pagination ? `${pagination.total} application${pagination.total === 1 ? '' : 's'}` : `Page ${page}`}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || history.isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Previous</button><span className="px-2 py-1.5 text-slate-600">Page {page}{pagination ? ` of ${pagination.totalPages}` : ''}</span><button type="button" disabled={page >= totalPages || history.isFetching} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Next</button></div></div>
      </section>
    </div>
  );
}
