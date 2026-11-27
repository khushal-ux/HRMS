/**
 * Date helpers. All dates are handled as LOCAL calendar dates in "YYYY-MM-DD" form.
 * (`new Date().toISOString().slice(0, 10)` returns the UTC date, which is the wrong
 * day for users in India between 00:00 and 05:30 - so it is never used for "today".)
 */
const pad = (value: number) => String(value).padStart(2, '0');

export function toLocalISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(): string {
  return toLocalISODate(new Date());
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function addDaysISO(value: string, days: number): string {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toLocalISODate(date);
}

export function isWeekend(value: string): boolean {
  const day = parseISODate(value).getDay();
  return day === 0 || day === 6;
}

/** Whole days since 1970-01-01 for a local calendar date (stable, timezone independent). */
export function dayOrdinal(value: string): number {
  const date = parseISODate(value);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** Builds an ISO timestamp for a local date + time of day. */
export function localDateTimeISO(date: string, hour: number, minute: number): string {
  const base = parseISODate(date);
  base.setHours(hour, minute, 0, 0);
  return base.toISOString();
}

/** Number of Mon-Fri days between two dates, both inclusive. */
export function countWeekdays(start: string, end: string): number {
  if (end < start) return 0;
  let count = 0;
  for (let cursor = start; cursor <= end; cursor = addDaysISO(cursor, 1)) {
    if (!isWeekend(cursor)) count += 1;
  }
  return count;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '--:--';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDisplayDate(value: string): string {
  const parsed = parseISODate(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)}h ${String(totalMinutes % 60).padStart(2, '0')}m`;
}
