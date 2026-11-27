import { useEffect, useState } from 'react';
import { formatHours, formatTime } from '../../../utils/date';
import type { TodayState, WorkMode } from '../types/attendance.types';

const TARGET_HOURS = 8;

interface ClockInOutCardProps {
  today: TodayState | undefined;
  isLoading?: boolean;
  /** false when an HR user is only viewing somebody else's attendance. */
  canAct: boolean;
  busy: boolean;
  error?: string | null;
  onClockIn: (mode: WorkMode) => void | Promise<void>;
  onClockOut: () => void | Promise<void>;
}

const dayMessage = (today: TodayState): string | null => {
  switch (today.dayType) {
    case 'WEEKEND': return 'Today is a weekend.';
    case 'HOLIDAY': return `Today is a company holiday${today.holidayName ? `: ${today.holidayName}` : ''}.`;
    case 'ON_LEAVE': return 'You are on approved leave today.';
    default: return null;
  }
};

export function ClockInOutCard({ today, isLoading = false, canAct, busy, error, onClockIn, onClockOut }: ClockInOutCardProps) {
  const [mode, setMode] = useState<WorkMode>('PRESENT');
  const [now, setNow] = useState(() => Date.now());
  const record = today?.record ?? null;
  const clockedIn = Boolean(record?.clock_in);
  const clockedOut = Boolean(record?.clock_out);
  const running = clockedIn && !clockedOut;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  if (isLoading || !today) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const workedHours = running && record?.clock_in
    ? Math.max(0, (now - new Date(record.clock_in).getTime()) / 3_600_000)
    : record?.total_hours ?? 0;
  const progress = Math.min(100, Math.round((workedHours / TARGET_HOURS) * 100));
  const blocked = dayMessage(today);
  const label = clockedOut ? 'Clocked out' : clockedIn ? 'Clocked in' : 'Not clocked in';

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Today · {today.date}</p>
            <p className="mt-0.5 text-xs text-slate-500">General shift (09:00 - 18:00)</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${running ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${running ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {blocked ?? label}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <div><p className="text-xs text-slate-500">Clock in</p><p className="mt-1 text-base font-bold text-slate-900">{formatTime(record?.clock_in)}</p></div>
          <div><p className="text-xs text-slate-500">Clock out</p><p className="mt-1 text-base font-bold text-slate-900">{formatTime(record?.clock_out)}</p></div>
          <div><p className="text-xs text-slate-500">Worked</p><p className="mt-1 text-base font-bold text-blue-600">{formatHours(workedHours)}</p></div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-slate-500"><span>Daily target {TARGET_HOURS}h</span><span>{progress}%</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} /></div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        {!canAct ? (
          <span className="text-xs text-slate-500">Viewing another employee - clocking is disabled.</span>
        ) : blocked ? (
          <span className="text-xs text-slate-500">{blocked}</span>
        ) : clockedOut ? (
          <span className="text-xs font-medium text-emerald-700">✓ Day completed</span>
        ) : clockedIn ? (
          <button type="button" disabled={busy} onClick={() => void onClockOut()} className="ml-auto rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
            {busy ? 'Updating...' : '→ Clock Out'}
          </button>
        ) : (
          <>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              Work mode
              <select value={mode} onChange={(event) => setMode(event.target.value as WorkMode)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option value="PRESENT">Office</option>
                <option value="WFH">Work from home</option>
              </select>
            </label>
            <button type="button" disabled={busy} onClick={() => void onClockIn(mode)} className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
              {busy ? 'Updating...' : '→ Clock In'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
