/**
 * Mock persistence for attendance. One localStorage record PER EMPLOYEE holds only
 * what that employee actually did in the app (clock-ins and requests).
 * Past days they never touched are derived on read (see resolveDay).
 */
import partialDaySeed from '../../../data/partialDayRequests.json';
import regularizationSeed from '../../../data/regularizationRequests.json';
import { getAllEmployees, isAdminUser, isHrUser } from '../../auth/auth';
import { getApproverChain, isApprover } from '../utils/ownershipGuard';
import { readApplications } from '../../leave/leaveStore';
import { addDaysISO, isWeekend, todayISO } from '../../../utils/date';
import { ApiError } from '../../../utils/apiError';
import { hasKey, readJSON, storageKey, writeJSON } from '../../../utils/storage';
import { generateWorkdayLog, getHoliday, hasProfile, hoursBetween } from './attendanceSeed';
import { getCurrentUser } from '../../auth/auth';
import type {
  AttendanceLogRecord,
  AttendanceSession,
  DayType,
  PartialDayRequestInput,
  PartialDayRequestRecord,
  RegularizationBalance,
  RegularizationRequestInput,
  RegularizationRequestRecord,
  TeamPartialDayRequest,
  TeamRegularizationRequest,
  TodayState,
  WorkMode,
} from '../types/attendance.types';

const DOMAIN = 'attendance';
const FULL_DAY_HOURS = 6;
const PARTIAL_DAY_MONTHLY_QUOTA = 3;
/** Per regularization type (TYPE_A and TYPE_B each get this many per month). */
export const REGULARIZATION_MONTHLY_QUOTA = 2;
function assertSelf(employeeId: string) {
  if (getCurrentUser()?.employeeId !== employeeId) throw new Error('Attendance actions are limited to your signed-in account.');
}

interface EmployeeAttendanceState {
  logs: AttendanceLogRecord[];
  partialDayRequests: PartialDayRequestRecord[];
  regularizationRequests: RegularizationRequestRecord[];
}

function readState(employeeId: string): EmployeeAttendanceState {
  const key = storageKey(DOMAIN, employeeId);
  if (!hasKey(key)) {
    const initial: EmployeeAttendanceState = {
      logs: [],
      partialDayRequests: (partialDaySeed as PartialDayRequestRecord[]).filter((item) => item.employee_id === employeeId),
      regularizationRequests: (regularizationSeed as RegularizationRequestRecord[]).filter((item) => item.employee_id === employeeId),
    };
    writeJSON(key, initial);
    return initial;
  }
  return readJSON<EmployeeAttendanceState>(key, { logs: [], partialDayRequests: [], regularizationRequests: [] });
}

function writeState(employeeId: string, state: EmployeeAttendanceState) {
  writeJSON(storageKey(DOMAIN, employeeId), state);
}

function joiningDateOf(employeeId: string): string {
  return getAllEmployees().find((employee) => employee.employeeId === employeeId)?.joiningDate ?? '1970-01-01';
}

/** All weekdays covered by this employee's APPROVED leave. */
function approvedLeaveDates(employeeId: string): Set<string> {
  const dates = new Set<string>();
  readApplications(employeeId)
    .filter((item) => ['Approved', 'APPROVED'].includes(item.status ?? ''))
    .forEach((item) => {
      for (let cursor = item.startDate; cursor <= item.endDate; cursor = addDaysISO(cursor, 1)) {
        if (!isWeekend(cursor)) dates.add(cursor);
      }
    });
  return dates;
}

interface ResolveContext {
  employeeId: string;
  today: string;
  joiningDate: string;
  stored: Map<string, AttendanceLogRecord>;
  leaveDates: Set<string>;
  approvedRegularizations: Map<string, RegularizationRequestRecord>;
}

function buildContext(employeeId: string): ResolveContext {
  const state = readState(employeeId);
  return {
    employeeId,
    today: todayISO(),
    joiningDate: joiningDateOf(employeeId),
    stored: new Map(state.logs.map((log) => [log.log_date, log])),
    leaveDates: approvedLeaveDates(employeeId),
    approvedRegularizations: new Map(
      state.regularizationRequests
        .filter((req) => req.overall_status === 'APPROVED' && req.reg_type === 'TYPE_A' && req.proposed_clock_in && req.proposed_clock_out)
        .map((req) => [req.request_date, req])
    ),
  };
}

function dayTypeOf(ctx: ResolveContext, date: string): { dayType: DayType; holidayName?: string } {
  if (isWeekend(date)) return { dayType: 'WEEKEND' };
  const holidayName = getHoliday(date);
  if (holidayName) return { dayType: 'HOLIDAY', holidayName };
  if (ctx.leaveDates.has(date)) return { dayType: 'ON_LEAVE' };
  return { dayType: 'WORKDAY' };
}

const emptyLog = (employeeId: string, date: string, status: AttendanceLogRecord['status']): AttendanceLogRecord => ({
  id: `log-${employeeId}-${date}`, employee_id: employeeId, log_date: date, clock_in: null, clock_out: null, total_hours: 0, status,
});

/** The attendance record for one date, or null when there is nothing to show (future, today before clock-in, before joining). */
function resolveDay(ctx: ResolveContext, date: string): AttendanceLogRecord | null {
  if (date < ctx.joiningDate || date > ctx.today) return null;

  const regularized = ctx.approvedRegularizations.get(date);
  if (regularized) {
    const hours = hoursBetween(regularized.proposed_clock_in ?? null, regularized.proposed_clock_out ?? null);
    return {
      id: `log-${ctx.employeeId}-${date}`, employee_id: ctx.employeeId, log_date: date,
      clock_in: regularized.proposed_clock_in ?? null, clock_out: regularized.proposed_clock_out ?? null,
      total_hours: hours, status: hours > 0 && hours < FULL_DAY_HOURS ? 'PARTIAL' : 'PRESENT',
    };
  }

  const stored = ctx.stored.get(date);
  if (stored) return stored;

  const { dayType } = dayTypeOf(ctx, date);
  if (dayType === 'WEEKEND') return emptyLog(ctx.employeeId, date, 'WEEKEND');
  if (dayType === 'HOLIDAY') return emptyLog(ctx.employeeId, date, 'HOLIDAY');
  if (dayType === 'ON_LEAVE') return emptyLog(ctx.employeeId, date, 'ON_LEAVE');

  if (date === ctx.today) return null; // today, not clocked in yet
  return hasProfile(ctx.employeeId) ? generateWorkdayLog(ctx.employeeId, date) : emptyLog(ctx.employeeId, date, 'ABSENT');
}

/* ------------------------------ queries ------------------------------ */

export function getEmployeeLogs(employeeId: string, from: string, to: string): AttendanceLogRecord[] {
  const ctx = buildContext(employeeId);
  const rows: AttendanceLogRecord[] = [];
  for (let cursor = from; cursor <= to; cursor = addDaysISO(cursor, 1)) {
    const row = resolveDay(ctx, cursor);
    if (row) rows.push(row);
  }
  return rows;
}

export function getTodayState(employeeId: string): TodayState {
  const ctx = buildContext(employeeId);
  const date = ctx.today;
  const { dayType, holidayName } = dayTypeOf(ctx, date);
  return { date, dayType, holidayName, record: resolveDay(ctx, date) };
}

/* ------------------------------ clock in / out ------------------------------ */

export function clockInEmployee(employeeId: string, mode: WorkMode = 'PRESENT'): AttendanceLogRecord {
  assertSelf(employeeId);
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  const { dayType } = dayTypeOf(ctx, ctx.today);
  if (dayType === 'WEEKEND') throw new Error('Today is a weekend - clocking in is not required.');
  if (dayType === 'HOLIDAY') throw new Error('Today is a company holiday - clocking in is not required.');
  if (dayType === 'ON_LEAVE') throw new Error('You are on approved leave today.');
  const existing = state.logs.find((log) => log.log_date === ctx.today);
  const sessions: AttendanceSession[] = existing?.sessions ?? (existing?.clock_in
    ? [{ clock_in: existing.clock_in, clock_out: existing.clock_out }]
    : []);
  if (sessions.at(-1)?.clock_out === null) throw new Error('You are already clocked in. Clock out before starting another session.');

  const clockIn = new Date().toISOString();
  const completedHours = sessions.reduce((sum, session) =>
    session.clock_out ? sum + hoursBetween(session.clock_in, session.clock_out) : sum, 0);
  const row: AttendanceLogRecord = {
    id: `log-${employeeId}-${ctx.today}`, employee_id: employeeId, log_date: ctx.today,
    clock_in: sessions[0]?.clock_in ?? clockIn, clock_out: null, total_hours: completedHours, status: mode,
    sessions: [...sessions, { clock_in: clockIn, clock_out: null }],
  };
  writeState(employeeId, { ...state, logs: [...state.logs.filter((log) => log.log_date !== ctx.today), row] });
  return row;
}

export function clockOutEmployee(employeeId: string): AttendanceLogRecord {
  assertSelf(employeeId);
  const state = readState(employeeId);
  const today = todayISO();
  const row = state.logs.find((log) => log.log_date === today);
  if (!row?.clock_in) throw new Error('Clock in first before clocking out.');
  const sessions: AttendanceSession[] = row.sessions ?? [{ clock_in: row.clock_in, clock_out: row.clock_out }];
  const activeIndex = sessions.findLastIndex((session) => session.clock_out === null);
  if (activeIndex < 0) throw new Error('You are already clocked out. Clock in again to start another session.');
  const clockOut = new Date().toISOString();
  const updatedSessions = sessions.map((session, index) => index === activeIndex ? { ...session, clock_out: clockOut } : session);
  const hours = updatedSessions.reduce((sum, session) =>
    session.clock_out ? sum + hoursBetween(session.clock_in, session.clock_out) : sum, 0);
  const updated: AttendanceLogRecord = {
    ...row, clock_out: clockOut, total_hours: hours, sessions: updatedSessions,
    status: row.status === 'WFH' ? 'WFH' : hours < FULL_DAY_HOURS ? 'PARTIAL' : 'PRESENT',
  };
  writeState(employeeId, { ...state, logs: state.logs.map((log) => (log.log_date === today ? updated : log)) });
  return updated;
}

/* ------------------------------ requests ------------------------------ */

export function listPartialDayRequests(employeeId: string): PartialDayRequestRecord[] {
  return [...readState(employeeId).partialDayRequests].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function savePartialDayRequest(employeeId: string, payload: PartialDayRequestInput): PartialDayRequestRecord {
  assertSelf(employeeId);
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  const { dayType } = dayTypeOf(ctx, payload.request_date);
  if (dayType !== 'WORKDAY') throw new Error('Partial-day requests can only be raised for working days.');
  if (payload.request_date < ctx.joiningDate) throw new Error('The date is before your joining date.');
  if (state.partialDayRequests.some((req) => req.request_date === payload.request_date && (req.status === 'PENDING' || req.status === 'APPROVED'))) {
    throw new ApiError('You already have an open partial-day request for this date.', 409);  }

  // 422 - monthly quota
  const month = payload.request_date.slice(0, 7);
  const usedThisMonth = state.partialDayRequests.filter(
    (req) => req.request_date.startsWith(month) && (req.status === 'PENDING' || req.status === 'APPROVED')
  ).length;
  if (usedThisMonth >= PARTIAL_DAY_MONTHLY_QUOTA) {
    throw new ApiError(`Monthly partial-day quota (${PARTIAL_DAY_MONTHLY_QUOTA}) exceeded for ${month}.`, 422);
  }

  const created: PartialDayRequestRecord = {
    id: `pdr-${employeeId.slice(-4)}-${Date.now()}`, employee_id: employeeId, ...payload,
    status: 'PENDING', reviewed_by: null, rejection_reason: null, reviewed_at: null, created_at: new Date().toISOString(),
  };
  writeState(employeeId, { ...state, partialDayRequests: [created, ...state.partialDayRequests] });
  return created;
}

export function listRegularizationRequests(employeeId: string): RegularizationRequestRecord[] {
  return [...readState(employeeId).regularizationRequests].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function saveRegularizationRequest(employeeId: string, payload: RegularizationRequestInput): RegularizationRequestRecord {
  assertSelf(employeeId);
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  if (payload.request_date > ctx.today) throw new Error('You cannot regularize a future date.');
  if (payload.request_date < ctx.joiningDate) throw new Error('The date is before your joining date.');
  const { dayType } = dayTypeOf(ctx, payload.request_date);
  if (dayType !== 'WORKDAY') throw new Error('Regularization is only needed for working days.');
  if (state.regularizationRequests.some((req) => req.request_date === payload.request_date && (req.overall_status === 'PENDING_RM' || req.overall_status === 'PENDING_DLM'))) {
    throw new ApiError('A regularization request for this date is already pending.', 409);  }
    // 422 - monthly quota, counted separately for TYPE_A and TYPE_B
  const month = payload.request_date.slice(0, 7);
  const usedThisMonth = countRegularizationsUsed(state.regularizationRequests, month, payload.reg_type);
  if (usedThisMonth >= REGULARIZATION_MONTHLY_QUOTA) {
    throw new ApiError(`Monthly ${payload.reg_type} regularization quota (${REGULARIZATION_MONTHLY_QUOTA}) exceeded for ${month}.`, 422);
  }
  const created: RegularizationRequestRecord = {
    id: `reg-${employeeId.slice(-4)}-${Date.now()}`, employee_id: employeeId, ...payload,
    rm_status: 'PENDING', rm_actor_id: null, rm_acted_at: null,
    dlm_status: 'PENDING', dlm_actor_id: null, dlm_acted_at: null,
    overall_status: 'PENDING_RM', rejection_reason: null, created_at: new Date().toISOString(),
  };
  
  writeState(employeeId, { ...state, regularizationRequests: [created, ...state.regularizationRequests] });
  return created;
}

/* ------------------------------ regularization balance (GET /attendance/regularization/balance) ------------------------------ */

/** Rejected requests do not use up quota. */
function countRegularizationsUsed(requests: RegularizationRequestRecord[], month: string, type: RegularizationRequestRecord['reg_type']): number {
  return requests.filter((req) => req.reg_type === type && req.request_date.startsWith(month) && req.overall_status !== 'REJECTED').length;
}

export function getRegularizationBalance(employeeId: string, month: string = todayISO().slice(0, 7)): RegularizationBalance {
  const requests = readState(employeeId).regularizationRequests;
  return {
    month,
    quota: REGULARIZATION_MONTHLY_QUOTA,
    TYPE_A: { used: countRegularizationsUsed(requests, month, 'TYPE_A') },
    TYPE_B: { used: countRegularizationsUsed(requests, month, 'TYPE_B') },
  };
}

export function listTeamRegularizationRequests(): TeamRegularizationRequest[] {
  const me = getCurrentUser();
  if (!me) return [];
  return getAllEmployees()
    .filter((employee) => {
      if (isAdminUser(me) || isHrUser(me)) return employee.status === 'Active';
      const { rm, dlm } = getApproverChain(employee.employeeId);
      return rm?.id === me.id || dlm?.id === me.id;
    })
    .flatMap((employee) => {
      const { rm, dlm } = getApproverChain(employee.employeeId);
      return readState(employee.employeeId).regularizationRequests.map((request) => {
        const myStep: TeamRegularizationRequest['my_step'] = rm?.id === me.id
          ? 'RM'
          : dlm?.id === me.id
            ? 'DLM'
            : request.overall_status === 'PENDING_DLM' || request.dlm_status === 'APPROVED' || request.dlm_status === 'REJECTED'
              ? 'DLM'
              : 'RM';
        return {
          ...request,
          employee_name: `${employee.firstName} ${employee.lastName}`,
          my_step: myStep,
        };
      });
    })
    .sort((left, right) => right.created_at.localeCompare(left.created_at));
}

export function reviewRegularizationRequest(
  requestId: string,
  employeeId: string,
  decision: 'APPROVED' | 'REJECTED',
  rejectionReason?: string
): RegularizationRequestRecord {
  const me = getCurrentUser();
  const state = readState(employeeId);
  const target = state.regularizationRequests.find((request) => request.id === requestId);
  if (!target) throw new ApiError('Request not found.', 404);
  if (!me || !isApprover(me.id, target)) throw new ApiError('You are not allowed to review this request.', 403);
  if (decision === 'REJECTED' && !rejectionReason?.trim()) throw new ApiError('A rejection reason is required.', 422);

  const actedAt = new Date().toISOString();
  const isRmReview = target.overall_status === 'PENDING_RM';
  const isAdminFinalReview = isRmReview && isAdminUser(me);
  const updated: RegularizationRequestRecord = {
    ...target,
    ...(isRmReview
      ? { rm_status: decision, rm_actor_id: me.id, rm_acted_at: actedAt }
      : { dlm_status: decision, dlm_actor_id: me.id, dlm_acted_at: actedAt }),
    dlm_status: isAdminFinalReview ? 'NOT_REQUIRED' : target.dlm_status,
    overall_status: decision === 'REJECTED'
      ? 'REJECTED'
      : isRmReview
        ? (isAdminFinalReview ? 'APPROVED' : 'PENDING_DLM')
        : 'APPROVED',
    rejection_reason: decision === 'REJECTED' ? rejectionReason!.trim() : null,
  };
  writeState(employeeId, {
    ...state,
    regularizationRequests: state.regularizationRequests.map((request) => request.id === requestId ? updated : request),
  });
  return updated;
}

/* ------------------------------ partial-day: cancel (employee) and approve / reject (manager) ------------------------------ */

/** PATCH /attendance/partial-day/:id/cancel - only the owner, only while PENDING. */
export function cancelPartialDayRequest(employeeId: string, requestId: string): PartialDayRequestRecord {
  assertSelf(employeeId);
  const state = readState(employeeId);
  const target = state.partialDayRequests.find((req) => req.id === requestId);
  if (!target) throw new ApiError('Request not found.', 404);
  if (target.status !== 'PENDING') throw new ApiError('Only pending requests can be cancelled.', 409);
  const updated: PartialDayRequestRecord = { ...target, status: 'CANCELLED', reviewed_at: new Date().toISOString() };
  writeState(employeeId, { ...state, partialDayRequests: state.partialDayRequests.map((req) => (req.id === requestId ? updated : req)) });
  return updated;
}

/** Partial-day requests of everyone who reports to the signed-in manager (newest first). */
export function listTeamPartialDayRequests(): TeamPartialDayRequest[] {
  const me = getCurrentUser();
  if (!me) return [];
  return getAllEmployees()
    .filter((person) => {
      if (isAdminUser(me) || isHrUser(me)) return person.status === 'Active';
      return (person.reportingManagerId ?? person.managerId) === me.id;
    })
    .flatMap((person) =>
      readState(person.employeeId).partialDayRequests.map((req) => ({ ...req, employee_name: `${person.firstName} ${person.lastName}` }))
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** PATCH /attendance/partial-day/:id/approve | /reject - guarded by isApprover (the owner can never review their own request). */
export function reviewPartialDayRequest(requestId: string, employeeId: string, decision: 'APPROVED' | 'REJECTED', rejectionReason?: string): PartialDayRequestRecord {
  const me = getCurrentUser();
  const state = readState(employeeId);
  const target = state.partialDayRequests.find((req) => req.id === requestId);
  if (!target) throw new ApiError('Request not found.', 404);
  if (!me || !isApprover(me.id, target)) throw new ApiError('You are not allowed to review this request.', 403);
  if (decision === 'REJECTED' && !rejectionReason?.trim()) throw new ApiError('A rejection reason is required.', 422);
  const updated: PartialDayRequestRecord = {
    ...target,
    status: decision,
    reviewed_by: me.id,
    rejection_reason: decision === 'REJECTED' ? rejectionReason!.trim() : null,
    reviewed_at: new Date().toISOString(),
  };
  writeState(employeeId, { ...state, partialDayRequests: state.partialDayRequests.map((req) => (req.id === requestId ? updated : req)) });
  return updated;
}