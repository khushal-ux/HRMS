import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';
import { formatDisplayDate } from '../../../utils/date';
import Link from '../../../routes/Link';
import { OwnershipGuard } from '../components/OwnershipGuard';
import { Spinner } from '../components/Spinner';
import { useCancelPartialDayRequest, usePartialDayRequests } from '../hooks/useAttendanceQueries';
import type { PartialDayStatus } from '../types/attendance.types';

const PAGE_SIZE = 8;
const FILTERS: ('ALL' | PartialDayStatus)[] = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
const chip: Record<PartialDayStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
};

/** Employee view: the signed-in employee's own partial-day requests, paginated, filterable by status. */
export default function PartialDayListPage() {
  const { user } = useAuth();
  const query = usePartialDayRequests(user.employeeId);
  const cancel = useCancelPartialDayRequest(user.employeeId);
  const [filter, setFilter] = useState<'ALL' | PartialDayStatus>('ALL');
  const [page, setPage] = useState(1);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const rows = useMemo(() => (query.data ?? []).filter((row) => filter === 'ALL' || row.status === filter), [query.data, filter]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleCancel(id: string) {
    setCancellingId(id);
    try {
      await cancel.mutateAsync(id);
      toast.success('Partial-day request cancelled.');
    } catch (error) {
      toast.error(getAttendanceErrorMessage(error));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">My Partial-Day Requests</h2>
          <p className="text-xs text-slate-500">Late arrival, early departure and mid-day absence requests</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            Status
            <select value={filter} onChange={(event) => { setFilter(event.target.value as typeof filter); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
              {FILTERS.map((item) => <option key={item} value={item}>{item === 'ALL' ? 'All statuses' : item}</option>)}
            </select>
          </label>
          <Link to="/attendance" className="text-xs font-medium text-blue-600 hover:underline">← Back to attendance</Link>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              {['Date', 'Absence type', 'From', 'To', 'Reason', 'Status', 'Action'].map((heading) => <th key={heading} scope="col" className="px-4 py-2.5 font-semibold">{heading}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {query.isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>}
            {query.isError && <tr><td colSpan={7} role="alert" className="px-4 py-8 text-center text-rose-600">
              {getAttendanceErrorMessage(query.error)} <button type="button" onClick={() => void query.refetch()} className="ml-2 underline">Retry</button>
            </td></tr>}
            {!query.isLoading && !query.isError && pageRows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No partial-day requests found.</td></tr>}
            {pageRows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap px-4 py-3">{formatDisplayDate(row.request_date)}</td>
                <td className="whitespace-nowrap px-4 py-3">{row.absence_type}</td>
                <td className="px-4 py-3">{row.start_time.slice(0, 5)}</td>
                <td className="px-4 py-3">{row.end_time.slice(0, 5)}</td>
                <td className="max-w-xs px-4 py-3">
                  <span className="block truncate" title={row.reason}>{row.reason}</span>
                  {row.status === 'REJECTED' && row.rejection_reason && <span className="block text-[11px] text-rose-600">Rejected: {row.rejection_reason}</span>}
                </td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${chip[row.status]}`}>{row.status}</span></td>
                <td className="px-4 py-3">
                  {/* OwnershipGuard: only the owner of the request gets an action */}
                  <OwnershipGuard ownerEmployeeId={row.employee_id}>
                    {row.status === 'PENDING' ? (
                      <button type="button" disabled={cancellingId === row.id} onClick={() => void handleCancel(row.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">
                        {cancellingId === row.id && <Spinner className="h-3 w-3" />}Cancel
                      </button>
                    ) : <span className="text-slate-300">—</span>}
                  </OwnershipGuard>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>{rows.length} request{rows.length === 1 ? '' : 's'} · page {safePage} of {totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Previous</button>
          <button type="button" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}