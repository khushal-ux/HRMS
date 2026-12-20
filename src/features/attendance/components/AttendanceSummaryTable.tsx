import type { AttendanceLogRecord, AttendanceStatus } from '../types/attendance.types';
import { formatHours, formatTime, parseISODate } from '../../../utils/date';

interface AttendanceSummaryTableProps {
  rows?: AttendanceLogRecord[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

const statusStyles: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-emerald-50 text-emerald-700',
  WFH: 'bg-blue-50 text-blue-700',
  ABSENT: 'bg-rose-50 text-rose-700',
  ON_LEAVE: 'bg-orange-50 text-orange-700',
  HOLIDAY: 'bg-purple-50 text-purple-700',
  WEEKEND: 'bg-slate-100 text-slate-600',
  PARTIAL: 'bg-amber-50 text-amber-800',
};

function getWeekdayShort(dateStr: string): string {
  const date = parseISODate(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export function AttendanceSummaryTable({ rows = [], isLoading = false, errorMessage = null, onRetry }: AttendanceSummaryTableProps) {
  // Newest first. Only real records are shown - no placeholder rows are invented.
  const displayRows = [...rows].sort((a, b) => b.log_date.localeCompare(a.log_date));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">30-Day Attendance Summary</h2>
          <p className="text-xs text-slate-500">Daily status for the last 30 days</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{displayRows.length} days</span>
      </div>

      <div className="max-h-[460px] overflow-auto">
        <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
          <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {['Date', 'Day', 'Status', 'In', 'Out', 'Hours'].map((heading) => <th key={heading} scope="col" className="px-4 py-3">{heading}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 8 }, (_, i) => (
                <tr key={`skeleton-${i}`} className="animate-pulse">
                  {Array.from({ length: 6 }, (_, j) => <td key={j} className="px-4 py-3"><div className="h-4 w-14 rounded bg-slate-200" /></td>)}
                </tr>
              ))
            ) : errorMessage ? (
              <tr><td colSpan={6} role="alert" className="px-5 py-8 text-center text-rose-600">
                {errorMessage}{onRetry && <button type="button" onClick={onRetry} className="ml-2 underline">Retry</button>}
              </td></tr>
            ) : displayRows.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-400">No attendance records yet.</td></tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-slate-800">{row.log_date}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{getWeekdayShort(row.log_date)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusStyles[row.status]}`}>{row.status.replace('_', ' ')}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatTime(row.clock_in)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatTime(row.clock_out)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{row.total_hours > 0 ? formatHours(row.total_hours) : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
