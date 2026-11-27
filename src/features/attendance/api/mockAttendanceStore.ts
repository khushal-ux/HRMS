/**
 * Mock persistence for attendance. One localStorage record PER EMPLOYEE holds only
 * what that employee actually did in the app (clock-ins and requests).
 * Past days they never touched are derived on read (see resolveDay).
 */
import partialDaySeed from '../../../data/partialDayRequests.json';
import regularizationSeed from '../../../data/regularizationRequests.json';
import { getAllEmployees } from '../../auth/auth';
import { readApplications } from '../../leave/leaveStore';
import { addDaysISO, isWeekend, todayISO } from '../../../utils/date';
import { hasKey, readJSON, storageKey, writeJSON } from '../../../utils/storage';
import { generateWorkdayLog, getHoliday, hasProfile, hoursBetween } from './attendanceSeed';
import type {
  AttendanceLogRecord,
  DayType,
  PartialDayRequestInput,
  PartialDayRequestRecord,
  RegularizationRequestInput,
  RegularizationRequestRecord,
  TodayState,
  WorkMode,
} from '../types/attendance.types';

const DOMAIN = 'attendance';
const FULL_DAY_HOURS = 6;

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
    .filter((item) => item.status === 'Approved')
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
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  const { dayType } = dayTypeOf(ctx, ctx.today);
  if (dayType === 'WEEKEND') throw new Error('Today is a weekend - clocking in is not required.');
  if (dayType === 'HOLIDAY') throw new Error('Today is a company holiday - clocking in is not required.');
  if (dayType === 'ON_LEAVE') throw new Error('You are on approved leave today.');
  if (state.logs.some((log) => log.log_date === ctx.today && log.clock_in)) throw new Error('You have already clocked in today.');

  const row: AttendanceLogRecord = {
    id: `log-${employeeId}-${ctx.today}`, employee_id: employeeId, log_date: ctx.today,
    clock_in: new Date().toISOString(), clock_out: null, total_hours: 0, status: mode,
  };
  writeState(employeeId, { ...state, logs: [...state.logs.filter((log) => log.log_date !== ctx.today), row] });
  return row;
}

export function clockOutEmployee(employeeId: string): AttendanceLogRecord {
  const state = readState(employeeId);
  const today = todayISO();
  const row = state.logs.find((log) => log.log_date === today);
  if (!row?.clock_in) throw new Error('Clock in first before clocking out.');
  if (row.clock_out) throw new Error('You have already clocked out today.');

  const clockOut = new Date().toISOString();
  const hours = hoursBetween(row.clock_in, clockOut);
  const updated: AttendanceLogRecord = {
    ...row, clock_out: clockOut, total_hours: hours,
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
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  const { dayType } = dayTypeOf(ctx, payload.request_date);
  if (dayType !== 'WORKDAY') throw new Error('Partial-day requests can only be raised for working days.');
  if (payload.request_date < ctx.joiningDate) throw new Error('The date is before your joining date.');
  if (state.partialDayRequests.some((req) => req.request_date === payload.request_date && (req.status === 'PENDING' || req.status === 'APPROVED'))) {
    throw new Error('You already have an open partial-day request for this date.');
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
  const state = readState(employeeId);
  const ctx = buildContext(employeeId);
  if (payload.request_date > ctx.today) throw new Error('You cannot regularize a future date.');
  if (payload.request_date < ctx.joiningDate) throw new Error('The date is before your joining date.');
  const { dayType } = dayTypeOf(ctx, payload.request_date);
  if (dayType !== 'WORKDAY') throw new Error('Regularization is only needed for working days.');
  if (state.regularizationRequests.some((req) => req.request_date === payload.request_date && (req.overall_status === 'PENDING_RM' || req.overall_status === 'PENDING_DLM'))) {
    throw new Error('A regularization request for this date is already pending.');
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
