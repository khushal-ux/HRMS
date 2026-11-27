import { useMemo, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { getAllEmployees } from '../../auth/auth';
import { addDaysISO, todayISO } from '../../../utils/date';
import { AttendanceCalendar } from '../components/AttendanceCalendar';
import { AttendanceRequestsFeed } from '../components/AttendanceRequestsFeed';
import { AttendanceStatsGrid } from '../components/AttendanceStatsGrid';
import { AttendanceSummaryTable } from '../components/AttendanceSummaryTable';
import { ClockInOutCard } from '../components/ClockInOutCard';
import { PartialDayRequestForm } from '../components/PartialDayRequestForm';
import { RegularizationRequestForm } from '../components/RegularizationRequestForm';
import {
  useAttendanceRange,
  useClockIn,
  useClockOut,
  useCreatePartialDayRequest,
  useCreateRegularizationRequest,
  useRequestFeed,
  useTodayStatus,
} from '../hooks/useAttendanceQueries';
import { buildCalendarCells, computeMonthStats, countPending, monthBounds, monthLabel } from '../utils/attendanceSelectors';
import type { WorkMode } from '../types/attendance.types';

interface AttendanceViewProps {
  employeeId: string;
  /** true when the signed-in employee is looking at their own data (the only case where they can act). */
  isSelf: boolean;
}

/** Everything on this page is fetched for `employeeId` only. The parent re-mounts it (via key) when that changes. */
function AttendanceView({ employeeId, isSelf }: AttendanceViewProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [view, setView] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const today = todayISO();
  const current = new Date();
  const monthIndex = view.year * 12 + view.month;
  const currentMonthIndex = current.getFullYear() * 12 + current.getMonth();
  const { from, to } = monthBounds(view.year, view.month);

  const todayQuery = useTodayStatus(employeeId);
  const monthQuery = useAttendanceRange(employeeId, from, to);
  const last30Query = useAttendanceRange(employeeId, addDaysISO(today, -29), today);
  const feed = useRequestFeed(employeeId);

  const clockIn = useClockIn(employeeId);
  const clockOut = useClockOut(employeeId);
  const partialMutation = useCreatePartialDayRequest(employeeId);
  const regMutation = useCreateRegularizationRequest(employeeId);

  const monthRows = useMemo(() => monthQuery.data ?? [], [monthQuery.data]);
  const stats = useMemo(
    () => computeMonthStats(monthRows, view.year, view.month, today, countPending(feed.partial, feed.regularization, feed.leaves)),
    [monthRows, view.year, view.month, today, feed.partial, feed.regularization, feed.leaves]
  );
  const cells = useMemo(() => buildCalendarCells(view.year, view.month, monthRows, today), [view.year, view.month, monthRows, today]);

  const shiftMonth = (delta: number) =>
    setView((value) => {
      const next = new Date(value.year, value.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });

  async function handleClockIn(mode: WorkMode) {
    setFeedback(null);
    try {
      await clockIn.mutateAsync(mode);
      setFeedback('You are clocked in. Have a productive day!');
    } catch { /* the message is shown on the clock card */ }
  }

  async function handleClockOut() {
    setFeedback(null);
    try {
      const updated = await clockOut.mutateAsync();
      setFeedback(`You are clocked out. Hours logged today: ${updated.total_hours.toFixed(2)}h.`);
    } catch { /* the message is shown on the clock card */ }
  }

  return (
    <div className="space-y-6">
      {feedback && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">{feedback}</div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ClockInOutCard
          today={todayQuery.data}
          isLoading={todayQuery.isLoading}
          canAct={isSelf}
          busy={clockIn.isPending || clockOut.isPending}
          error={clockIn.error?.message ?? clockOut.error?.message ?? null}
          onClockIn={handleClockIn}
          onClockOut={handleClockOut}
        />
        <AttendanceStatsGrid metrics={stats} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <AttendanceCalendar
          key={`${view.year}-${view.month}`}
          days={cells}
          monthTitle={monthLabel(view.year, view.month)}
          isLoading={monthQuery.isLoading}
          canGoNext={monthIndex < currentMonthIndex}
          onPrevMonth={() => shiftMonth(-1)}
          onNextMonth={() => shiftMonth(1)}
          initialSelectedDate={monthIndex === currentMonthIndex ? today : from}
        />
        <AttendanceRequestsFeed items={feed.items} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AttendanceSummaryTable rows={last30Query.data} isLoading={last30Query.isLoading} />

        {isSelf ? (
          <div className="space-y-6">
            <PartialDayRequestForm
              isSubmitting={partialMutation.isPending}
              serverError={partialMutation.error?.message ?? null}
              onSubmit={async (values) => {
                setFeedback(null);
                await partialMutation.mutateAsync(values);
                setFeedback(`Partial-day request for ${values.request_date} submitted for approval.`);
              }}
            />
            <RegularizationRequestForm
              isSubmitting={regMutation.isPending}
              serverError={regMutation.error?.message ?? null}
              onSubmit={async (values) => {
                setFeedback(null);
                await regMutation.mutateAsync(values);
                setFeedback(`Regularization request (${values.reg_type}) for ${values.request_date} submitted for approval.`);
              }}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            You are viewing another employee&apos;s attendance in read-only mode. Requests can only be raised by the employee themselves.
          </div>
        )}
      </div>
    </div>
  );
}

export function AttendanceDashboard() {
  const { user, isHr } = useAuth();
  const employees = useMemo(() => (isHr ? getAllEmployees() : []), [isHr]);
  const [inspectedId, setInspectedId] = useState(user.employeeId);

  // Non-HR employees can only ever see their own data, whatever state is set.
  const employeeId = isHr ? inspectedId : user.employeeId;
  const subject = employees.find((employee) => employee.employeeId === employeeId) ?? user;
  const isSelf = employeeId === user.employeeId;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {isSelf ? 'My Attendance' : 'Employee Attendance'} · {subject.firstName} {subject.lastName} ({subject.employeeId})
          </h2>
          <p className="text-xs text-slate-500">
            {isHr
              ? 'As HR you can review any employee. Everyone else only sees their own attendance.'
              : `${subject.designation} · ${subject.department} — only your own attendance data is shown.`}
          </p>
        </div>

        {isHr && (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span>View employee</span>
            <select
              value={employeeId}
              onChange={(event) => setInspectedId(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              {employees.map((employee) => (
                <option key={employee.employeeId} value={employee.employeeId}>
                  {employee.employeeId} — {employee.firstName} {employee.lastName} ({employee.department})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <AttendanceView key={employeeId} employeeId={employeeId} isSelf={isSelf} />
    </section>
  );
}

export default AttendanceDashboard;
