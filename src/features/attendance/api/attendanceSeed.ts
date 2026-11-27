/**
 * Deterministic demo history. Each seeded employee has a profile in
 * data/attendanceProfiles.json; their past working days are generated from it,
 * relative to the real calendar, so the data never goes stale.
 * Real clock-ins made in the app are stored separately (mockAttendanceStore.ts)
 * and always win over generated history.
 */
import profilesData from '../../../data/attendanceProfiles.json';
import holidaysData from '../../../data/holidays.json';
import { dayOrdinal, localDateTimeISO } from '../../../utils/date';
import type { AttendanceLogRecord, AttendanceStatus } from '../types/attendance.types';

interface AttendanceProfile {
  employeeId: string;
  weekdayPattern: string[];
  baseInMinute: number;
  outHour: number;
  outMinute: number;
}

const profiles = new Map((profilesData as AttendanceProfile[]).map((profile) => [profile.employeeId, profile]));
const holidays = new Map((holidaysData as { date: string; name: string }[]).map((item) => [item.date, item.name]));

export function getHoliday(date: string): string | undefined {
  return holidays.get(date);
}

export function hasProfile(employeeId: string): boolean {
  return profiles.has(employeeId);
}

export function hoursBetween(clockIn: string | null, clockOut: string | null): number {
  if (!clockIn || !clockOut) return 0;
  const start = new Date(clockIn).getTime();
  const end = new Date(clockOut).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Number(((end - start) / 3_600_000).toFixed(2));
}

/** Generated record for a past working day of a profiled employee. */
export function generateWorkdayLog(employeeId: string, date: string): AttendanceLogRecord {
  const profile = profiles.get(employeeId);
  const empNumber = Number(employeeId.replace(/\D/g, '')) || 0;
  const ordinal = dayOrdinal(date);
  const base = { id: `log-${employeeId}-${date}`, employee_id: employeeId, log_date: date };

  if (!profile) return { ...base, clock_in: null, clock_out: null, total_hours: 0, status: 'ABSENT' };

  const status = profile.weekdayPattern[(ordinal + empNumber) % profile.weekdayPattern.length] as AttendanceStatus;
  if (status === 'ABSENT') return { ...base, clock_in: null, clock_out: null, total_hours: 0, status };

  const inMinute = (profile.baseInMinute + ((ordinal * 7 + empNumber) % 20)) % 50;
  const clockIn = localDateTimeISO(date, 9, inMinute);

  const outTotalMinutes = status === 'PARTIAL'
    ? 13 * 60 + 15 + (empNumber % 3) * 30
    : profile.outHour * 60 + profile.outMinute + ((ordinal * 3) % 20);
  const clockOut = localDateTimeISO(date, Math.floor(outTotalMinutes / 60), outTotalMinutes % 60);

  return { ...base, clock_in: clockIn, clock_out: clockOut, total_hours: hoursBetween(clockIn, clockOut), status };
}
