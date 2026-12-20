import { useState } from 'react';
import { Coffee, House, Sun, type LucideIcon } from 'lucide-react';
import type { CalendarDayCell, DayMarkerType } from '../types/attendance.types';
import { formatDisplayDate, formatHours, formatTime } from '../../../utils/date';

interface AttendanceCalendarProps {
  days: CalendarDayCell[];
  monthTitle: string;
  isLoading?: boolean;
  canGoNext: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  initialSelectedDate: string;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const markerDotClass: Record<DayMarkerType, string> = {
  PRESENT: 'bg-emerald-500',
  WFH: 'bg-blue-600',
  PARTIAL: 'bg-amber-500',
  ABSENT: 'bg-rose-500',
  ON_LEAVE: 'bg-orange-500',
  HOLIDAY: 'bg-purple-600',
  WEEKEND: 'bg-slate-400',
  NONE: 'bg-transparent',
};

const markerIcon: Partial<Record<DayMarkerType, LucideIcon>> = {
  WFH: House,
  HOLIDAY: Sun,
  WEEKEND: Coffee,
};

const markerLabel: Partial<Record<DayMarkerType, string>> = {
  WFH: 'WFH',
  HOLIDAY: 'Holiday',
  WEEKEND: 'Weekend',
};

const cellTintClass = (cell: CalendarDayCell, selected: boolean): string => {
  if (selected) return 'ring-2 ring-blue-500 bg-blue-50/60 text-slate-900 font-semibold';
  if (cell.isToday) return 'bg-blue-600 text-white font-semibold';
  if (!cell.inCurrentMonth) return 'bg-slate-50/60 text-slate-300';
  switch (cell.marker) {
    case 'PRESENT': return 'bg-emerald-50/70 text-emerald-700 font-medium';
    case 'WFH': return 'bg-blue-50/70 text-blue-700 font-medium';
    case 'PARTIAL': return 'bg-amber-50/70 text-amber-800 font-medium';
    case 'ABSENT': return 'bg-rose-50/70 text-rose-700 font-medium';
    case 'ON_LEAVE': return 'bg-orange-50/80 text-orange-800 font-medium';
    case 'HOLIDAY': return 'bg-purple-50/80 text-purple-800 font-medium';
    default: return 'bg-slate-50/80 text-slate-600';
  }
};

const legend: { label: string; color: string }[] = [
  { label: 'Present', color: 'bg-emerald-500' },
  { label: 'WFH', color: 'bg-blue-600' },
  { label: 'Partial', color: 'bg-amber-500' },
  { label: 'Absent', color: 'bg-rose-500' },
  { label: 'Leave', color: 'bg-orange-500' },
  { label: 'Holiday', color: 'bg-purple-600' },
  { label: 'Weekend', color: 'bg-slate-400' },
];

/** The parent gives this component a new `key` per month, so the selected day resets when the month changes. */
export function AttendanceCalendar({ days, monthTitle, isLoading = false, canGoNext, onPrevMonth, onNextMonth, initialSelectedDate }: AttendanceCalendarProps) {
  const [selectedDate, setSelectedDate] = useState(initialSelectedDate);
  const activeCell = days.find((cell) => cell.inCurrentMonth && cell.date === selectedDate);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Monthly Attendance Calendar</h2>
          <p className="text-xs text-slate-500">Click any day to inspect punch logs</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
          <button type="button" aria-label="Previous month" onClick={onPrevMonth} className="px-1 hover:text-slate-950">&lsaquo;</button>
          <span className="min-w-28 text-center">{monthTitle}</span>
          <button type="button" aria-label="Next month" onClick={onNextMonth} disabled={!canGoNext} className="px-1 hover:text-slate-950 disabled:opacity-30">&rsaquo;</button>
        </div>
      </div>

      {/* < 768px: the 7-column grid is too cramped, so the month reflows into a single-column list */}
      <ul className={`mt-4 divide-y divide-slate-100 md:hidden ${isLoading ? 'opacity-60' : ''}`} aria-label={`${monthTitle} attendance`}>
        {days.filter((cell) => cell.inCurrentMonth).map((cell) => (
          <li key={cell.date} className={`flex items-center gap-3 py-2.5 text-xs ${cell.isToday ? 'font-semibold text-blue-700' : 'text-slate-700'}`}>
            <span className={`h-2 w-2 shrink-0 rounded-full ${markerDotClass[cell.marker]}`} />
            <span className="w-24 shrink-0">{formatDisplayDate(cell.date)}</span>
            <span className="min-w-0 flex-1 truncate text-slate-500">{cell.isToday ? 'Today · ' : ''}{cell.punchSummary}</span>
          </li>
        ))}
      </ul>

      <div className={`mt-5 hidden grid-cols-7 gap-2 text-center md:grid ${isLoading ? 'opacity-60' : ''}`}>
                {WEEKDAYS.map((day) => <div key={day} className="text-[11px] font-semibold text-slate-400">{day}</div>)}
        {days.map((cell) => {
          const selected = cell.inCurrentMonth && cell.date === selectedDate;
          const Icon = markerIcon[cell.marker];
          const tooltip = `${formatDisplayDate(cell.date)} · ${markerLabel[cell.marker] ?? cell.marker}\nClock in: ${formatTime(cell.clockIn)}\nClock out: ${formatTime(cell.clockOut)}\nTotal hours: ${cell.totalHours === undefined ? '—' : formatHours(cell.totalHours)}`;
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => cell.inCurrentMonth && setSelectedDate(cell.date)}
              aria-pressed={selected}
              aria-label={tooltip.replaceAll('\n', ', ')}
              title={tooltip}
              className={`flex h-12 flex-col items-center justify-center rounded-lg text-xs transition ${cellTintClass(cell, selected)}`}
            >
              <span>{cell.day}</span>
              {cell.isToday ? (
                <span className="text-[9px] font-semibold uppercase tracking-wide">TODAY</span>
              ) : Icon ? (
                <span className="mt-0.5 inline-flex items-center gap-0.5 text-[8px] leading-none"><Icon size={9} aria-hidden="true" />{markerLabel[cell.marker]}</span>
              ) : (
                <span className={`mt-1 h-1.5 w-1.5 rounded-full ${markerDotClass[cell.marker]}`} />
              )}
            </button>
          );
        })}
      </div>

      {activeCell?.punchSummary && (
        <p className="mt-3 hidden rounded-lg md:block bg-slate-50 px-3 py-2 text-xs text-slate-600">          <strong className="font-semibold text-slate-800">{formatDisplayDate(activeCell.date)}:</strong> {activeCell.punchSummary}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
        {legend.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${item.color}`} /> {item.label}</span>
        ))}
      </div>
    </div>
  );
}
