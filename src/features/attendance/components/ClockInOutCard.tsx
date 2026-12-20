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
  onRetry?: () => void;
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

export function ClockInOutCard({ today, isLoading = false, canAct, busy, error, onRetry, onClockIn, onClockOut }: ClockInOutCardProps) {
  const [mode, setMode] = useState<WorkMode>('PRESENT');
  const [now, setNow] = useState(() => Date.now());
  const [confirmClockOut, setConfirmClockOut] = useState(false);
  const record = today?.record ?? null;
  const sessions = record?.sessions ?? (record?.clock_in ? [{ clock_in: record.clock_in, clock_out: record.clock_out }] : []);
  const latestSession = sessions.at(-1);
  const clockedOut = Boolean(latestSession?.clock_out);
  const running = Boolean(latestSession && !latestSession.clock_out);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!isLoading && !today) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-white p-5 text-xs text-rose-700">
        <p className="font-medium">{error ?? 'Could not load today’s attendance status.'}</p>
        {onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded-lg border border-rose-300 px-3 py-1.5 font-semibold hover:bg-rose-50">Retry</button>}
      </div>
    );
  }
  if (isLoading || !today) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const workedHours = (record?.total_hours ?? 0) + (running && latestSession
    ? Math.max(0, (now - new Date(latestSession.clock_in).getTime()) / 3_600_000)
    : 0);
  const progress = Math.min(100, Math.round((workedHours / TARGET_HOURS) * 100));
  const blocked = dayMessage(today);
  const label = clockedOut ? 'Session completed' : running ? 'Clocked in' : 'Not clocked in';
  const currentTime = new Date(now);

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Today · {today.date}</p>
            <p className="mt-0.5 text-xs text-slate-500">General shift (09:00 - 18:00)</p>
            <p className="mt-2 flex items-baseline gap-2" aria-label="Current local time">
              <span className="text-[11px] text-slate-500">Current time</span>
              <time dateTime={currentTime.toISOString()} className="font-mono text-lg font-semibold tabular-nums text-slate-900">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </time>
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${running ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${running ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {blocked ?? label}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <div><p className="text-xs text-slate-500">{sessions.length > 1 ? 'Latest clock in' : 'Clock in'}</p><p className="mt-1 text-base font-bold text-slate-900">{formatTime(latestSession?.clock_in)}</p></div>
          <div><p className="text-xs text-slate-500">{sessions.length > 1 ? 'Latest clock out' : 'Clock out'}</p><p className="mt-1 text-base font-bold text-slate-900">{formatTime(latestSession?.clock_out)}</p></div>
          <div><p className="text-xs text-slate-500">Worked</p><p className="mt-1 text-base font-bold text-blue-600">{formatHours(workedHours)}</p></div>
        </div>

        {sessions.length > 1 && (
          <ol aria-label="Today's work sessions" className="mt-3 space-y-1.5">
            {sessions.map((session, index) => (
              <li key={`${session.clock_in}-${index}`} className="flex items-center justify-between gap-3 text-[11px] text-slate-500">
                <span>Session {index + 1}</span>
                <span className="font-medium text-slate-700">{formatTime(session.clock_in)} – {formatTime(session.clock_out)}</span>
              </li>
            ))}
          </ol>
        )}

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
        ) : running ? (
          <button type="button" disabled={busy} onClick={() => setConfirmClockOut(true)} className="ml-auto rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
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
              {busy ? 'Updating...' : clockedOut ? '→ Clock In Again' : '→ Clock In'}
            </button>
          </>
        )}
      </div>

      {confirmClockOut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="clock-out-confirm-title" className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
            <h2 id="clock-out-confirm-title" className="text-base font-semibold text-slate-900">Clock out now?</h2>
            <p className="mt-2 text-sm text-slate-600">Are you sure you want to clock out? This session will end, and you can clock in again later today if needed.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirmClockOut(false)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">
                Cancel
              </button>
              <button type="button" disabled={busy} onClick={() => { setConfirmClockOut(false); void onClockOut(); }} className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
                Yes, clock out
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
