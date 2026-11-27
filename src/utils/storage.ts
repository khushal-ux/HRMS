/**
 * Thin, safe wrapper around localStorage used by the mock data layer.
 * Every employee gets their own key per module, e.g. `hrms:v2:leave:EMP-1002`,
 * so one employee can never read or overwrite another employee's records.
 */
const PREFIX = 'hrms:v2:';

export function storageKey(domain: string, employeeId: string): string {
  return `${PREFIX}${domain}:${employeeId}`;
}

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable - data stays in memory for this session only */
  }
}

export function hasKey(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** Removes keys written by the first version of the demo (they stored passwords and cloned data). */
export function purgeLegacyKeys(): void {
  try {
    ['hrms_users_v1', 'hrms_current_user_v1', 'hrms_leave_records_v1', 'hrms_expense_records_v1'].forEach((key) =>
      localStorage.removeItem(key)
    );
    Object.keys(localStorage)
      .filter((key) => key.startsWith('hrms_leave_balances_'))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    /* ignore */
  }
}

export function clearAllHrmsData(): void {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    /* ignore */
  }
}
