import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ClipboardList, Gauge, ClipboardCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth';
import { getAllEmployees, isAdminUser, isHrUser, type HrmsUser } from '../../auth/auth';
import { notifyUser } from '../../notifications/notificationStore';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';
import { addDaysISO, todayISO } from '../../../utils/date';
import Link from '../../../routes/Link';
import { AttendanceCalendar } from '../components/AttendanceCalendar';
import { AttendancePageBoundary } from '../components/AttendancePageBoundary';
import { AttendanceRequestsFeed } from '../components/AttendanceRequestsFeed';
import { AttendanceStatsGrid } from '../components/AttendanceStatsGrid';
import { RegularizationBalanceCard } from '../components/RegularizationBalanceCard';
import { RegularizationRequestDetailModal } from '../components/RegularizationRequestDetailModal';
import { TodayStatusBanner } from '../components/TodayStatusBanner';
import { AttendanceSummaryCalendar } from '../components/AttendanceSummaryCalendar';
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
  useTeamPartialDayRequests,
  useTeamRegularizationRequests,
  useTodayStatus,
} from '../hooks/useAttendanceQueries';
import { buildCalendarCells, computeMonthStats, countPending, monthBounds, monthLabel } from '../utils/attendanceSelectors';
import type { WorkMode } from '../types/attendance.types';

interface AttendanceViewProps {
  employeeId: string;
  /** true when the signed-in employee is looking at their own data (the only case where they can act). */
  isSelf: boolean;
}

function notifyAttendanceApprovers(employee: HrmsUser, requestType: string, requestDate: string) {
  const employees = getAllEmployees();
  const approverIds = new Set<string>();
  const managerId = employee.reportingManagerId ?? employee.managerId;
  const manager = employees.find((person) => person.id === managerId && person.status === 'Active');

  if (manager) approverIds.add(manager.id);
  if (!manager || !isAdminUser(manager)) {
    employees
      .filter((person) => person.status === 'Active' && (isAdminUser(person) || isHrUser(person)))
      .forEach((person) => approverIds.add(person.id));
  }

  const employeeName = `${employee.firstName} ${employee.lastName}`;
  approverIds.delete(employee.id);
  const approvalPath = requestType === 'partial-day'
    ? '/attendance/partial-day/approvals'
    : '/attendance/regularization/approvals';
  approverIds.forEach((approverId) => {
    notifyUser(approverId, `${employeeName} submitted a ${requestType} request for ${requestDate}.`, approvalPath);
  });
}

/** Everything on this page is fetched for `employeeId` only. The parent re-mounts it (via key) when that changes. */
function AttendanceView({ employeeId, isSelf }: AttendanceViewProps) {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<'attendance' | 'requests' | 'balance'>('attendance');
  const [isRequestFormOpen, setIsRequestFormOpen] = useState(false);
  const requestFormRef = useRef<HTMLDivElement>(null);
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

  const [openRegularizationId, setOpenRegularizationId] = useState<string | null>(null);
  const regularizationIds = useMemo(() => new Set(feed.regularization.map((item) => item.id)), [feed.regularization]);
  const openRegularization = feed.regularization.find((item) => item.id === openRegularizationId) ?? null;

  useEffect(() => {
    if (isRequestFormOpen) {
      requestFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isRequestFormOpen]);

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
    try {
      await clockIn.mutateAsync(mode);
      toast.success('You are clocked in.');
    } catch (error) {
      toast.error(getAttendanceErrorMessage(error));
    }
  }

  async function handleClockOut() {
    try {
      const updated = await clockOut.mutateAsync();
      toast.success(`Clocked out. Hours logged: ${updated.total_hours.toFixed(2)}h`);
    } catch (error) {
      toast.error(getAttendanceErrorMessage(error));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <TodayStatusBanner employeeId={employeeId} />

      {/* On phones the grid wrapper is `contents`, so the clock card can stay sticky for the whole page scroll */}
      <div className="grid grid-cols-1 gap-6 max-md:contents xl:grid-cols-2">
        <div className="max-md:sticky max-md:top-[4.25rem] max-md:z-[5] max-md:rounded-xl max-md:shadow-md">
          <ClockInOutCard
            today={todayQuery.data}
            isLoading={todayQuery.isLoading}
            canAct={isSelf}
            busy={clockIn.isPending || clockOut.isPending}
            error={todayQuery.isError ? getAttendanceErrorMessage(todayQuery.error) : null}
            onRetry={() => void todayQuery.refetch()}
            onClockIn={handleClockIn}
            onClockOut={handleClockOut}
          />
        </div>
        {monthQuery.isError ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-white p-5 text-xs text-rose-700">
            <p>{getAttendanceErrorMessage(monthQuery.error)}</p>
            <button type="button" onClick={() => void monthQuery.refetch()} className="mt-3 rounded-lg border border-rose-300 px-3 py-1.5 font-semibold hover:bg-rose-50">Retry</button>
          </div>
        ) : <AttendanceStatsGrid metrics={stats} />}
      </div>

      <nav aria-label="Attendance sections" className="flex overflow-x-auto border-b border-slate-200">
        {([
          { id: 'attendance', label: 'Attendance', Icon: CalendarDays },
          { id: 'requests', label: 'Requests', Icon: ClipboardList },
          { id: 'balance', label: 'Balance', Icon: Gauge },
        ] as const).map(({ id, label, Icon }) => {
          const selected = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => setActiveSection(id)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                selected
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </nav>

      {activeSection === 'attendance' && (
        <AttendancePageBoundary>
        <div className="space-y-6">
          <AttendanceSummaryCalendar
            rows={last30Query.data}
            isLoading={last30Query.isLoading}
            errorMessage={last30Query.isError ? getAttendanceErrorMessage(last30Query.error) : null}
            onRetry={() => void last30Query.refetch()}
          />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {monthQuery.isError ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-white p-5 text-xs text-rose-700">
                <p>{getAttendanceErrorMessage(monthQuery.error)}</p>
                <button type="button" onClick={() => void monthQuery.refetch()} className="mt-3 rounded-lg border border-rose-300 px-3 py-1.5 font-semibold hover:bg-rose-50">Retry</button>
              </div>
            ) : (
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
            )}
            <AttendanceSummaryTable
              rows={last30Query.data}
              isLoading={last30Query.isLoading}
              errorMessage={last30Query.isError ? getAttendanceErrorMessage(last30Query.error) : null}
              onRetry={() => void last30Query.refetch()}
            />
          </div>
        </div>
        </AttendancePageBoundary>
      )}

      {activeSection === 'requests' && (
        <AttendancePageBoundary>
        <div className="space-y-6">
          <div id="requests-feed">
            {feed.isError ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                <p>{getAttendanceErrorMessage(feed.error)}</p>
                <button type="button" onClick={feed.retry} className="mt-2 underline">Retry</button>
              </div>
            ) : <AttendanceRequestsFeed
              items={feed.items}
              clickableIds={regularizationIds}
              onSelect={setOpenRegularizationId}
              isAddingRequest={isRequestFormOpen}
              onAddRequest={isSelf ? () => setIsRequestFormOpen((isOpen) => !isOpen) : undefined}
            />}
          </div>
          {isSelf && isRequestFormOpen ? (
            <div ref={requestFormRef} id="attendance-request-forms" className="grid scroll-mt-24 grid-cols-1 gap-6 xl:grid-cols-2">
              <PartialDayRequestForm
                isSubmitting={partialMutation.isPending}
                serverError={partialMutation.error ? getAttendanceErrorMessage(partialMutation.error) : null}
                onSubmit={async (values) => {
                  await partialMutation.mutateAsync(values);
                  notifyAttendanceApprovers(user, 'partial-day', values.request_date);
                  toast.success('Partial-day request submitted.');
                  setIsRequestFormOpen(false);
                }}
              />
              <RegularizationRequestForm
                employeeId={employeeId}
                isSubmitting={regMutation.isPending}
                serverError={regMutation.error ? getAttendanceErrorMessage(regMutation.error) : null}
                onSubmit={async (values) => {
                  await regMutation.mutateAsync(values);
                  notifyAttendanceApprovers(user, 'regularization', values.request_date);
                  toast.success('Regularization request submitted.');
                  setIsRequestFormOpen(false);
                }}
              />
            </div>
          ) : !isSelf ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
              You are viewing another employee&apos;s attendance in read-only mode. Requests can only be raised by the employee themselves.
            </div>
          ) : null}
        </div>
        </AttendancePageBoundary>
      )}

      {activeSection === 'balance' && (
        <AttendancePageBoundary>
        <div className="max-w-2xl">
          <RegularizationBalanceCard employeeId={employeeId} />
        </div>
        </AttendancePageBoundary>
      )}

      <RegularizationRequestDetailModal request={openRegularization} onClose={() => setOpenRegularizationId(null)} />
    </div>
  );
}

export function AttendanceDashboard() {
  const { user, isHr, isAdmin, isManager } = useAuth();
  const allEmployees = useMemo(() => (isHr || isAdmin || isManager ? getAllEmployees() : []), [isHr, isAdmin, isManager]);
  const employees = useMemo(() => {
    if (isHr || isAdmin) return allEmployees;
    if (isManager) return [user, ...allEmployees.filter((person) => (person.reportingManagerId ?? person.managerId) === user.id)];
    return [];
  }, [allEmployees, isHr, isAdmin, isManager, user]);
  const [inspectedId, setInspectedId] = useState(user.employeeId);

  const canInspectOthers = isHr || isAdmin || isManager;
  const employeeId = canInspectOthers && employees.some((person) => person.employeeId === inspectedId) ? inspectedId : user.employeeId;
  const subject = employees.find((employee) => employee.employeeId === employeeId) ?? user;
  const isSelf = employeeId === user.employeeId;

  const teamPartialDayRequests = useTeamPartialDayRequests(user.employeeId);
  const teamRegularizationRequests = useTeamRegularizationRequests(user.employeeId);
  const pendingPartialDayCount = useMemo(() => teamPartialDayRequests.data?.filter((request) => request.status === 'PENDING').length ?? 0, [teamPartialDayRequests.data]);
  const pendingRegularizationCount = useMemo(() => teamRegularizationRequests.data?.filter((request) =>
    request.overall_status === 'PENDING_RM' || request.overall_status === 'PENDING_DLM'
  ).length ?? 0, [teamRegularizationRequests.data]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {isSelf ? 'My Attendance' : 'Employee Attendance'} · {subject.firstName} {subject.lastName} ({subject.employeeId})
          </h2>
          <p className="text-xs text-slate-500">
            {isHr || isAdmin
              ? 'HR and Admin can review attendance across the organization. Actions remain limited to your own account.'
              : isManager
                ? 'You can review your own attendance and the attendance of employees reporting to you.'
                : `${subject.designation} · ${subject.department}`}
          </p>
        </div>

        {canInspectOthers && employees.length > 1 && (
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

      {/* New shortcuts section */}
      {(isHr || isAdmin || isManager) && (
        <nav aria-label="Attendance approval pages" className="flex items-center gap-2">
          <Link
            to="/attendance/partial-day/approvals"
            title="Partial-Day Request approvals"
            className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-emerald-700 transition hover:bg-slate-50"
          >
            <ClipboardCheck size={19} aria-hidden="true" />
            <span>Partial-Day Request</span>
            {pendingPartialDayCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                {pendingPartialDayCount}
              </span>
            )}
          </Link>
          <Link
            to="/attendance/regularization/approvals"
            title="Regularization Request approvals"
            className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-blue-700 transition hover:bg-slate-50"
          >
            <ClipboardCheck size={19} aria-hidden="true" />
            <span>Regularization Request</span>
            {pendingRegularizationCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
                {pendingRegularizationCount}
              </span>
            )}
          </Link>
        </nav>
      )}

      <AttendanceView key={employeeId} employeeId={employeeId} isSelf={isSelf} />
    </section>
  );
}

export default AttendanceDashboard;