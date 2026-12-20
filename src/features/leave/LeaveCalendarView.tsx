import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { formatDisplayDate, toLocalISODate } from '../../utils/date';
import { useLeaveTypes, useApprovedLeave } from './useLeave';
import { workingDays } from './leaveStore';
import LeaveStatusBadge from './LeaveStatusBadge';
import type { LeaveApplication } from './types';

const leaveTypePalette = [
  { dot: 'bg-indigo-500', chip: 'bg-indigo-50 text-indigo-700', marker: 'bg-indigo-500' },
  { dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700', marker: 'bg-emerald-500' },
  { dot: 'bg-violet-500', chip: 'bg-violet-50 text-violet-700', marker: 'bg-violet-500' },
  { dot: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700', marker: 'bg-sky-500' },
];
const dateKey = (date: Date) => toLocalISODate(date);
const datesInMonth = (year: number, month: number) => {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - startOffset);
  const cellCount = Math.ceil((startOffset + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
};
const includesDate = (leave: LeaveApplication, date: string) => leave.startDate <= date && leave.endDate >= date;

export default function LeaveCalendarView() {
  const [month, setMonth] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1); });
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const approved = useApprovedLeave();
  const types = useLeaveTypes();
  const calendarDays = useMemo(() => datesInMonth(month.getFullYear(), month.getMonth()), [month]);
  const leaveTypes = types.data ?? [];
  const leaves = approved.data ?? [];
  const colorFor = (leaveTypeId: string) => leaveTypePalette[Math.max(0, leaveTypes.findIndex((type) => type.id === leaveTypeId)) % leaveTypePalette.length];
  const selectedLeaves = leaves.filter((leave) => includesDate(leave, selectedDate));

  function shiftMonth(amount: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next);
    setSelectedDate(dateKey(next));
  }

  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
      <div><h2 className="font-semibold text-slate-900">Approved leave calendar</h2><p className="mt-1 text-sm text-slate-500">Only fully approved leave is shown.</p></div>
      <div className="flex items-center gap-2"><button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><ChevronLeft size={18} /></button><p className="min-w-36 text-center text-sm font-semibold text-slate-800">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p><button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><ChevronRight size={18} /></button></div>
    </div>
    {approved.isLoading || types.isLoading ? <div className="grid grid-cols-7 gap-px bg-slate-100 p-px" aria-label="Loading approved leave calendar">{calendarDays.map((date) => <div key={dateKey(date)} className="h-14 animate-pulse bg-white p-1.5 sm:h-16 sm:p-2"><div className="h-4 w-5 rounded bg-slate-100" /></div>)}</div>
    : approved.isError || types.isError ? <div className="p-8 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load the approved leave calendar.</p><button type="button" onClick={() => { void approved.refetch(); void types.refetch(); }} className="mt-3 text-sm font-medium text-indigo-700">Try again</button></div>
    : <>
      <div className="grid grid-cols-7 border-b border-slate-100 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="py-2">{day}</div>)}</div>
      <div className="grid grid-cols-7 gap-px bg-slate-100 p-px">{calendarDays.map((date) => {
        const key = dateKey(date);
        const dayLeaves = leaves.filter((leave) => includesDate(leave, key));
        const inMonth = date.getMonth() === month.getMonth();
        return <button key={key} type="button" aria-pressed={selectedDate === key} onClick={() => setSelectedDate(key)} className={`h-14 min-w-0 overflow-hidden bg-white p-1 text-left transition hover:bg-indigo-50/40 focus:z-10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 sm:h-16 sm:p-1.5 ${inMonth ? '' : 'text-slate-300'} ${selectedDate === key ? 'ring-2 ring-inset ring-indigo-500' : ''}`}>
          <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] sm:text-xs ${key === dateKey(new Date()) ? 'bg-indigo-600 font-semibold text-white' : ''}`}>{date.getDate()}</span>
          {dayLeaves.length > 0 && <div className="mt-0.5 flex min-w-0 items-center gap-1"><span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${colorFor(dayLeaves[0].leaveTypeId).marker}`} /><span className="truncate text-[9px] leading-3 text-slate-600 sm:text-[10px]">{dayLeaves.length > 1 ? `${dayLeaves.length} leaves` : leaveTypes.find((type) => type.id === dayLeaves[0].leaveTypeId)?.name ?? 'Leave'}</span></div>}
        </button>;
      })}</div>
      <div className="border-t border-slate-100 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-slate-800">{formatDisplayDate(selectedDate)}</h3>
        {selectedLeaves.length ? <ul className="mt-2 space-y-1.5">{selectedLeaves.map((leave) => {
          const type = leaveTypes.find((item) => item.id === leave.leaveTypeId);
          const color = colorFor(leave.leaveTypeId);
          return <li key={leave.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2"><div className="flex min-w-0 items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${color.dot}`} /><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{type?.name ?? 'Leave'}</p><p className="text-xs text-slate-500">{formatDisplayDate(leave.startDate)} – {formatDisplayDate(leave.endDate)} · {workingDays(leave)} day{workingDays(leave) === 1 ? '' : 's'}</p><p className="break-words text-xs text-slate-500">{leave.reason}</p></div></div><LeaveStatusBadge status={leave.status} /></li>;
        })}</ul> : <div className="flex items-center gap-2 py-4 text-sm text-slate-500"><CalendarDays size={17} />No approved leave on this date.</div>}
      </div>
      {leaveTypes.length > 0 && <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 px-4 py-2.5 sm:px-5">{leaveTypes.map((type) => <span key={type.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-600"><span className={`h-2 w-2 rounded-full ${colorFor(type.id).marker}`} />{type.name}</span>)}</div>}
    </>}
  </section>;
}
