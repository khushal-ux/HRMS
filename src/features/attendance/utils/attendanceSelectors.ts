/** Pure functions that turn one employee's records into what the dashboard shows. */
import { addDaysISO, formatHours, formatTime, isWeekend, parseISODate, toLocalISODate } from '../../../utils/date';
import { getHoliday } from '../api/attendanceSeed';
import type { LeaveApplication } from '../../leave/types';
import type { HrmsUser } from '../../auth/auth';
import type {
  AttendanceLogItem,
  AttendanceLogRecord,
  AttendanceStatMetric,
  CalendarDayCell,
  DayMarkerType,
  PartialDayRequestRecord,
  RegularizationRequestRecord,
  TeamRegularizationRequest,
} from '../types/attendance.types';

export type AttendanceLogEmployee = Pick<HrmsUser, 'id' | 'employeeId' | 'firstName' | 'lastName' | 'reportingManagerId' | 'managerId'>;

export function selectAttendanceLogEmployees(
  employees: AttendanceLogEmployee[],
  user: AttendanceLogEmployee,
  isHr: boolean,
  isAdmin: boolean,
  isManager: boolean
): AttendanceLogEmployee[] {
  if (isHr || isAdmin) return employees;
  if (!isManager) return [];
  return [
    user,
    ...employees.filter((employee) =>
      employee.employeeId !== user.employeeId
      && (employee.reportingManagerId ?? employee.managerId) === user.id
    ),
  ];
}

export function attendanceLogsToCsv(rows: AttendanceLogRecord[]): string {
  const csvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return [
    ['Date', 'Status', 'Clock in', 'Clock out', 'Hours'].map(csvCell).join(','),
    ...rows.map((row) => [
      row.log_date,
      row.status.replace('_', ' '),
      formatTime(row.clock_in),
      formatTime(row.clock_out),
      row.total_hours > 0 ? formatHours(row.total_hours) : '—',
    ].map(csvCell).join(',')),
  ].join('\r\n');
}

export function filterRegularizationApprovals(
  requests: TeamRegularizationRequest[],
  organizationView: boolean
): TeamRegularizationRequest[] {
  if (organizationView) return [...requests];
  return requests.filter((request) =>
    request.my_step === 'RM'
      ? request.overall_status === 'PENDING_RM' || request.overall_status === 'PENDING_DLM'
      : request.overall_status === 'PENDING_DLM'
  );
}

export function monthBounds(year: number, month: number): { from: string; to: string } {
  return { from: toLocalISODate(new Date(year, month, 1)), to: toLocalISODate(new Date(year, month + 1, 0)) };
}

const markerFor = (status: AttendanceLogRecord['status']): DayMarkerType => status;

function punchSummary(row: AttendanceLogRecord | undefined, date: string, today: string): string {
  if (!row) {
    if (date > today) return 'Upcoming';
    if (date === today) return 'Not clocked in yet';
    return 'No record';
  }
  const times = `${formatTime(row.clock_in)} - ${row.clock_out ? formatTime(row.clock_out) : 'still working'}`;
  switch (row.status) {
    case 'WEEKEND': return 'Weekend';
    case 'HOLIDAY': return getHoliday(date) ?? 'Company holiday';
    case 'ON_LEAVE': return 'On approved leave';
    case 'ABSENT': return 'Absent / unlogged';
    case 'WFH': return `WFH • ${times}`;
    case 'PARTIAL': return `Partial day • ${times} (${formatHours(row.total_hours)})`;
    default: return row.clock_in ? `${times} (${formatHours(row.total_hours)})` : 'Present';
  }
}

/** Sunday-first calendar grid (full weeks) for the given month. */
export function buildCalendarCells(year: number, month: number, rows: AttendanceLogRecord[], today: string): CalendarDayCell[] {
  const byDate = new Map(rows.map((row) => [row.log_date, row]));
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  const end = new Date(last);
  end.setDate(last.getDate() + (6 - last.getDay()));

  const cells: CalendarDayCell[] = [];
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const date = toLocalISODate(cursor);
    const inCurrentMonth = cursor.getMonth() === month;
    const row = inCurrentMonth ? byDate.get(date) : undefined;
    cells.push({
      date,
      day: cursor.getDate(),
      inCurrentMonth,
      isToday: date === today,
      marker: row ? markerFor(row.status) : 'NONE',
      punchSummary: inCurrentMonth ? punchSummary(row, date, today) : undefined,
      clockIn: row?.clock_in,
      clockOut: row?.clock_out,
      totalHours: row?.total_hours,
    });
  }
  return cells;
}

export interface PendingBreakdown {
  regularization: number;
  partialDay: number;
  leave: number;
}

export function countPending(
  partial: PartialDayRequestRecord[],
  regularization: RegularizationRequestRecord[],
  leaves: LeaveApplication[]
): PendingBreakdown {
  return {
    partialDay: partial.filter((item) => item.status === 'PENDING').length,
    regularization: regularization.filter((item) => item.overall_status === 'PENDING_RM' || item.overall_status === 'PENDING_DLM').length,
    leave: leaves.filter((item) => (item.status ?? 'Pending') === 'Pending').length,
  };
}

/** Working days (Mon-Fri, excluding company holidays) from the month start up to `until`. */
function workingDaysElapsed(monthStart: string, monthEnd: string, today: string): number {
  const until = today < monthEnd ? today : monthEnd;
  let count = 0;
  for (let cursor = monthStart; cursor <= until; cursor = addDaysISO(cursor, 1)) {
    if (!isWeekend(cursor) && !getHoliday(cursor)) count += 1;
  }
  return count;
}

export function computeMonthStats(
  rows: AttendanceLogRecord[],
  year: number,
  month: number,
  today: string,
  pending: PendingBreakdown
): AttendanceStatMetric[] {
  const { from, to } = monthBounds(year, month);
  const workingDays = workingDaysElapsed(from, to, today);
  const office = rows.filter((row) => row.status === 'PRESENT' || row.status === 'PARTIAL').length;
  const wfh = rows.filter((row) => row.status === 'WFH').length;
  const absent = rows.filter((row) => row.status === 'ABSENT').length;
  const onLeave = rows.filter((row) => row.status === 'ON_LEAVE').length;
  const worked = rows.filter((row) => row.total_hours > 0);
  const averageHours = worked.length ? worked.reduce((sum, row) => sum + row.total_hours, 0) / worked.length : 0;
  const attendancePct = workingDays > 0 ? Math.round(((office + wfh) / workingDays) * 100) : 0;
  const totalPending = pending.regularization + pending.partialDay + pending.leave;

  return [
    { id: 'present-days', title: 'Present Days', value: String(office), subValue: `/ ${workingDays} working days`, footnote: `${attendancePct}% attendance this month`, accentColor: 'emerald' },
    { id: 'wfh', title: 'Work From Home', value: String(wfh), subValue: 'days this month', footnote: `${absent} absent · ${onLeave} on leave`, accentColor: 'indigo' },
    { id: 'avg-hours', title: 'Average Hours', value: averageHours ? formatHours(averageHours) : '--', subValue: '/ day', footnote: `Based on ${worked.length} logged day${worked.length === 1 ? '' : 's'}`, accentColor: 'violet' },
    { id: 'pending-requests', title: 'Pending Requests', value: String(totalPending), subValue: 'awaiting approval', footnote: `${pending.regularization} regularization, ${pending.partialDay} partial-day, ${pending.leave} leave`, accentColor: 'amber' },
  ];
}

const partialLabel: Record<PartialDayRequestRecord['absence_type'], string> = {
  LATE_ARRIVAL: 'Late arrival',
  EARLY_DEPARTURE: 'Early departure',
  MID_DAY: 'Mid-day absence',
};

/** One merged, newest-first feed of the employee's own requests (partial-day, regularization, leave). */
export function buildRequestFeed(
  partial: PartialDayRequestRecord[],
  regularization: RegularizationRequestRecord[],
  leaves: LeaveApplication[],
  leaveTypeName: (id: string) => string,
  limit = 8
): AttendanceLogItem[] {
  const entries: { sortKey: string; item: AttendanceLogItem }[] = [];

  partial.forEach((req) => {
    const status = req.status === 'PENDING' ? 'Pending' : req.status === 'APPROVED' ? 'Approved' : req.status === 'REJECTED' ? 'Rejected' : 'Cancelled';
    entries.push({ sortKey: req.created_at, item: {
      id: req.id, status,
      title: `Partial-Day • ${req.request_date}`,
      subtitle: `${partialLabel[req.absence_type]} (${req.start_time.slice(0, 5)} - ${req.end_time.slice(0, 5)}) · ${req.reason}`,
      stageOrMeta: status === 'Pending' ? 'Stage: Manager approval' : status === 'Rejected' && req.rejection_reason ? `Rejected: ${req.rejection_reason}` : `Status: ${status}`,
      tone: status === 'Approved' ? 'emerald' : status === 'Rejected' ? 'rose' : status === 'Cancelled' ? 'slate' : 'indigo',
    } });
  });

  regularization.forEach((req) => {
    const status = req.overall_status === 'APPROVED' ? 'Approved' : req.overall_status === 'REJECTED' ? 'Rejected' : 'Pending';
    entries.push({ sortKey: req.created_at, item: {
      id: req.id, status,
      title: `Regularization • ${req.request_date}`,
      subtitle: req.note,
      stageOrMeta: req.overall_status === 'PENDING_RM' ? 'Stage: RM approval' : req.overall_status === 'PENDING_DLM' ? 'Stage: Final approval' : status === 'Rejected' && req.rejection_reason ? `Rejected: ${req.rejection_reason}` : `Status: ${status}`,
      tone: status === 'Approved' ? 'emerald' : status === 'Rejected' ? 'rose' : 'amber',
    } });
  });

  leaves.forEach((item) => {
    const code = (item.status ?? 'Pending').toUpperCase();
    const status = code === 'APPROVED' ? 'Approved' : code === 'REJECTED' ? 'Rejected' : code === 'CANCELLED' ? 'Cancelled' : 'Pending';
    const progress = code === 'PENDING_RM' ? 'Submitted — waiting for RM' : code === 'PENDING_HR' ? 'RM approved — waiting for HR' : code === 'PENDING_MD' ? 'Submitted — waiting for MD' : status === 'Rejected' && item.rejectionReason ? `Rejected: ${item.rejectionReason}` : `Status: ${status}`;
    entries.push({ sortKey: item.startDate, item: {
      id: item.id, status,
      title: `${leaveTypeName(item.leaveTypeId)} • ${item.startDate}${item.endDate !== item.startDate ? ` to ${item.endDate}` : ''}`,
      subtitle: item.reason,
      stageOrMeta: progress,
      tone: status === 'Approved' ? 'emerald' : status === 'Rejected' ? 'rose' : status === 'Cancelled' ? 'slate' : 'amber',
    } });
  });

  return entries
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function monthLabel(year: number, month: number): string {
  return parseISODate(toLocalISODate(new Date(year, month, 1))).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}
