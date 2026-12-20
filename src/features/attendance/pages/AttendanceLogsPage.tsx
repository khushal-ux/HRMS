import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { getAllEmployees } from '../../auth/auth';
import { addDaysISO, formatHours, formatTime, parseISODate, todayISO } from '../../../utils/date';
import { useAttendanceRange } from '../hooks/useAttendanceQueries';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';
import { attendanceLogsToCsv, selectAttendanceLogEmployees } from '../utils/attendanceSelectors';

const PAGE_SIZE = 10;

export default function AttendanceLogsPage() {
  const { user, isHr, isAdmin, isManager } = useAuth();
  const employees = useMemo(
    () => selectAttendanceLogEmployees(getAllEmployees(), user, isHr, isAdmin, isManager),
    [user, isHr, isAdmin, isManager]
  );
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Initial values come from the URL: /attendance/logs?employeeId=EMP-1002&from=2026-11-01&to=2026-11-26
  const [employeeId, setEmployeeId] = useState(() => {
    const requestedEmployeeId = new URLSearchParams(window.location.search).get('employeeId');
    return employees.some((employee) => employee.employeeId === requestedEmployeeId)
      ? requestedEmployeeId!
      : user.employeeId;
  });
  const [from, setFrom] = useState(() => new URLSearchParams(window.location.search).get('from') ?? addDaysISO(todayISO(), -29));
  const [to, setTo] = useState(() => new URLSearchParams(window.location.search).get('to') ?? todayISO());
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(employeeSearch.trim().toLowerCase()), 300);
    return () => window.clearTimeout(timer);
  }, [employeeSearch]);

  const matchingEmployees = useMemo(() => {
    if (!debouncedSearch) return employees;
    return employees.filter((employee) =>
      `${employee.employeeId} ${employee.firstName} ${employee.lastName}`.toLowerCase().includes(debouncedSearch)
    );
  }, [employees, debouncedSearch]);

  const query = useAttendanceRange(employeeId, from, to);
  const rows = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => b.log_date.localeCompare(a.log_date)),
    [query.data]
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function update(next: { employeeId?: string; from?: string; to?: string }) {
    const id = next.employeeId ?? employeeId;
    const f = next.from ?? from;
    const t = next.to ?? to;
    setEmployeeId(id);
    setFrom(f);
    setTo(t);
    setPage(1);
    window.history.replaceState({}, '', `/attendance/logs?employeeId=${id}&from=${f}&to=${t}`);
  }

  function applyDatePreset(preset: 'today' | 'week' | '7days' | 'month') {
    const today = todayISO();
    const mondayOffset = (parseISODate(today).getDay() + 6) % 7;
    const start = preset === 'today'
      ? today
      : preset === 'week'
        ? addDaysISO(today, -mondayOffset)
        : preset === '7days'
          ? addDaysISO(today, -6)
          : `${today.slice(0, 7)}-01`;
    update({ from: start, to: today });
  }

  function exportVisibleRows() {
    const csv = attendanceLogsToCsv(rows);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `attendance-${employeeId}-${from}-to-${to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!isHr && !isAdmin && !isManager) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        This page is only available to HR, Admin, and managers.
      </p>
    );
  }

  const field = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs';

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Attendance Logs</h1>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="text-xs font-medium text-slate-700">
          Employee
          <br />
          <input
            type="search"
            aria-label="Search employees"
            placeholder="Search name or ID"
            value={employeeSearch}
            onChange={(event) => setEmployeeSearch(event.target.value)}
            className={`${field} mb-1 block w-full`}
          />
          <select className={field} value={employeeId} onChange={(e) => update({ employeeId: e.target.value })}>
            {!matchingEmployees.some((employee) => employee.employeeId === employeeId) && (
              <option value={employeeId}>{employees.find((employee) => employee.employeeId === employeeId)?.employeeId ?? employeeId} — current employee</option>
            )}
            {matchingEmployees.map((emp) => (
              <option key={emp.employeeId} value={emp.employeeId}>
                {emp.employeeId} — {emp.firstName} {emp.lastName}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-700">
          From
          <br />
          <input type="date" className={field} value={from} max={to} onChange={(e) => update({ from: e.target.value })} />
        </label>
        <label className="text-xs font-medium text-slate-700">
          To
          <br />
          <input type="date" className={field} value={to} min={from} max={todayISO()} onChange={(e) => update({ to: e.target.value })} />
        </label>
        <div className="flex flex-wrap gap-1.5" aria-label="Date range presets">
          {([
            ['Today', 'today'],
            ['This Week', 'week'],
            ['Last 7 Days', '7days'],
            ['This Month', 'month'],
          ] as const).map(([label, preset]) => (
            <button key={preset} type="button" onClick={() => applyDatePreset(preset)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={exportVisibleRows} disabled={pageRows.length === 0} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
          <Download size={14} aria-hidden="true" /> Export CSV
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {['Date', 'Status', 'Clock in', 'Clock out', 'Hours'].map((heading) => (
                <th key={heading} className="px-4 py-3">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {query.isLoading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>
            ) : query.isError ? (
              <tr><td colSpan={5} role="alert" className="px-4 py-8 text-center text-rose-600">
                {getAttendanceErrorMessage(query.error)} <button type="button" onClick={() => void query.refetch()} className="ml-2 underline">Retry</button>
              </td></tr>
            ) : pageRows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No logs in this range.</td></tr>
            ) : (
              pageRows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-mono">{row.log_date}</td>
                  <td className="px-4 py-3">{row.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3">{formatTime(row.clock_in)}</td>
                  <td className="px-4 py-3">{formatTime(row.clock_out)}</td>
                  <td className="px-4 py-3">{row.total_hours > 0 ? formatHours(row.total_hours) : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>{rows.length} records · page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40">Previous</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}