import { useRef, useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import LeaveBalanceCard from './LeaveBalanceCard';
import LeaveApplyForm from './LeaveApplyForm';
import LeaveHistoryTable from './LeaveHistoryTable';
import PendingLeaveList from './PendingLeaveList';
import LeaveCalendarView from './LeaveCalendarView';
import LeaveRequestDetailModal from './LeaveRequestDetailModal';
import { useApplyLeave, useLeaveBalance, useLeaveHistory, useLeaveTypes } from './useLeave';
import { navigate } from '../../routes/navigation';
import type { LeaveStatusCode } from './types';
import Link from '../../routes/Link';
import { useAuth } from '../../hooks/useAuth';

export default function LeaveDashboard() {
  const { user } = useAuth();
  const isProbation = user.employmentType.trim().toUpperCase() === 'PROBATION';
  const [showForm, setShowForm] = useState(false);
  const [applySuccess, setApplySuccess] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<LeaveStatusCode | 'all'>('all');
  const [selectedRequest, setSelectedRequest] = useState<import('./types').LeaveApplication | null>(null);
  const historyRef = useRef<HTMLElement>(null);
  const types = useLeaveTypes();
  const balances = useLeaveBalance();
  const history = useLeaveHistory({ page, limit, type: typeFilter, status: statusFilter });
  const apply = useApplyLeave();

  const leaveTypes = types.data ?? [];
  const cards = (balances.data ?? []).filter((balance) => !isProbation || balance.leaveTypeId.toUpperCase() === 'SL' || balance.leaveTypeName.toUpperCase().includes('SICK'));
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
        <div className="flex flex-wrap gap-2"><Link to="/leave/stats" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">View statistics</Link><Link to="/leave/policy-ledger" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Leave policy ledger</Link><button onClick={() => { setShowForm((value) => !value); apply.reset(); setApplySuccess(''); }} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={17} /> Apply for leave
        </button></div>
      </div>

      {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><span>Unable to load leave information. If you turned mock data off, check that the API server is running.</span><button type="button" onClick={() => { void types.refetch(); void balances.refetch(); }} className="font-semibold underline">Try again</button></div>}
      {applySuccess && <p role="status" className="fixed bottom-5 right-5 z-50 max-w-sm rounded-lg bg-emerald-700 px-4 py-3 text-sm font-medium text-white shadow-lg">{applySuccess}</p>}

      {showForm && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">New leave application</h2>
          <LeaveApplyForm
            onSubmit={async (values) => {
              const submitted = await apply.mutateAsync(values);
              setShowForm(false);
              setApplySuccess(submitted.status === 'PENDING_MD' ? 'Application submitted and waiting for MD approval.' : 'Application submitted and waiting for your Reporting Manager.');
              setTypeFilter('all');
              setStatusFilter('all');
              setPage(1);
              window.setTimeout(() => setApplySuccess(''), 5000);
              navigate('/leave/history');
              window.setTimeout(() => historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading leave balances">{Array.from({ length: 3 }, (_, index) => <div key={index} className="animate-pulse rounded-xl border border-slate-200 bg-white p-5"><div className="h-4 w-32 rounded bg-slate-100" /><div className="mt-6 h-8 w-16 rounded bg-slate-100" /><div className="mt-2 h-3 w-24 rounded bg-slate-100" /><div className="mt-5 h-2 rounded-full bg-slate-100" /></div>)}</div>
        ) : cards.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map((balance) => <LeaveBalanceCard key={balance.leaveTypeId} balance={balance} />)}</div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center"><CalendarDays className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm text-slate-600">No leave types are available yet.</p></div>
        )}
      </section>

      <LeaveCalendarView />

      <PendingLeaveList />

      <section ref={historyRef} id="leave-history" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">Your leave history</h2>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by leave type" value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All types</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
            <select aria-label="Filter by leave status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as LeaveStatusCode | 'all'); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option></select>
            <select aria-label="Rows per page" value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value={10}>10 per page</option><option value={20}>20 per page</option><option value={50}>50 per page</option></select>
          </div>
        </div>
        {history.isError ? <div className="px-5 py-8 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load leave history.</p><button type="button" onClick={() => void history.refetch()} className="mt-2 text-sm font-semibold text-indigo-700">Try again</button></div> : <LeaveHistoryTable records={records} leaveTypes={leaveTypes} isLoading={history.isLoading} onSelect={setSelectedRequest} />}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm"><span className="text-slate-500">{pagination ? `${pagination.total} application${pagination.total === 1 ? '' : 's'}` : `Page ${page}`}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || history.isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Previous</button><span className="px-2 py-1.5 text-slate-600">Page {page}{pagination ? ` of ${pagination.totalPages}` : ''}</span><button type="button" disabled={page >= totalPages || history.isFetching} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 disabled:opacity-40">Next</button></div></div>
      </section>
      {selectedRequest && <LeaveRequestDetailModal application={selectedRequest} leaveType={leaveTypes.find((type) => type.id === selectedRequest.leaveTypeId)} onClose={() => setSelectedRequest(null)} />}
    </div>
  );
}
