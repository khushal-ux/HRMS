import { CalendarDays, Coffee, House, Sun, type LucideIcon } from 'lucide-react';
import { addDaysISO, formatHours, formatTime, parseISODate, todayISO } from '../../../utils/date';
import type { AttendanceLogRecord, AttendanceStatus } from '../types/attendance.types';

interface Props {
  rows?: AttendanceLogRecord[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

/** Colour tokens: one place to change the palette. */
const statusToken: Record<AttendanceStatus, { label: string; cell: string; badge: string }> = {
  PRESENT:  { label: 'Present', cell: 'border-emerald-200 bg-emerald-50/60', badge: 'bg-emerald-100 text-emerald-700' },
  WFH:      { label: 'WFH',     cell: 'border-blue-200 bg-blue-50/60',       badge: 'bg-blue-100 text-blue-700' },
  PARTIAL:  { label: 'Partial', cell: 'border-amber-200 bg-amber-50/60',     badge: 'bg-amber-100 text-amber-800' },
  ABSENT:   { label: 'Absent',  cell: 'border-rose-200 bg-rose-50/60',       badge: 'bg-rose-100 text-rose-700' },
  ON_LEAVE: { label: 'Leave',   cell: 'border-orange-200 bg-orange-50/60',   badge: 'bg-orange-100 text-orange-700' },
  HOLIDAY:  { label: 'Holiday', cell: 'border-purple-200 bg-purple-50/60',   badge: 'bg-purple-100 text-purple-700' },
  WEEKEND:  { label: 'Weekend', cell: 'border-slate-200 bg-slate-50',        badge: 'bg-slate-200 text-slate-600' },
};

const statusIcon: Partial<Record<AttendanceStatus, LucideIcon>> = {
  WFH: House,
  HOLIDAY: Sun,
  WEEKEND: Coffee,
};

export function AttendanceSummaryCalendar({ rows = [], isLoading = false, errorMessage = null, onRetry }: Props) {
  const today = todayISO();
  const byDate = new Map(rows.map((row) => [row.log_date, row]));
  // 30 dates ending today, oldest first
  const dates = Array.from({ length: 30 }, (_, i) => addDaysISO(today, i - 29));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-base font-semibold text-slate-900">Last 30 days</h2>
      <p className="text-xs text-slate-500">Status for each day</p>

      {isLoading ? (
        // Loading skeleton: 30 ghost cells
        <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-10" aria-busy="true">
          {Array.from({ length: 30 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : errorMessage ? (
        <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
          <p>{errorMessage}</p>
          {onRetry && <button type="button" onClick={onRetry} className="mt-2 underline">Retry</button>}
        </div>
      ) : rows.length === 0 ? (
        // Empty state with illustration
        <div className="mt-6 flex flex-col items-center py-10 text-center">
          <CalendarDays size={48} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-700">No attendance recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">Clock in to start building your history.</p>
        </div>
      ) : (
        // 30-cell grid: date + status badge in colour tokens
        <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-10">
          {dates.map((date) => {
            const row = byDate.get(date);
            const token = row ? statusToken[row.status] : null;
            const Icon = row ? statusIcon[row.status] : undefined;
            const day = parseISODate(date);
            const tooltip = `${date} · ${token?.label ?? 'No record'}\nClock in: ${formatTime(row?.clock_in)}\nClock out: ${formatTime(row?.clock_out)}\nTotal hours: ${row ? formatHours(row.total_hours) : '—'}`;
            return (
              <div
                key={date}
                title={tooltip}
                aria-label={tooltip.replaceAll('\n', ', ')}
                className={`flex h-16 flex-col items-center justify-center rounded-lg border text-center ${date === today ? 'ring-2 ring-blue-500 ring-offset-1' : ''} ${token?.cell ?? 'border-dashed border-slate-200 bg-white'}`}
              >
                <span className="text-xs font-semibold text-slate-800">
                  {day.getDate()}{' '}
                  <span className="font-normal text-slate-400">{day.toLocaleDateString('en-US', { month: 'short' })}</span>
                </span>
                {token ? (
                  <span className={`mt-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${token.badge}`}>{Icon && <Icon size={9} aria-hidden="true" />}{token.label}</span>
                ) : (
                  <span className="mt-1 text-[9px] text-slate-300">—</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}