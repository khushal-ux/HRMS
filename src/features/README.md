# HRMS feature modules

Every module follows the same shape so data stays per employee:

```
<module>/
  types.ts            domain types
  …Store.ts           mock persistence, one localStorage record per employee (employeeId)
  …Api.ts             async API (mock store, or Axios when VITE_USE_MOCK_DATA=false)
  use….ts             React Query hooks; employeeId is part of every query key
  …Dashboard.tsx      UI (gets the signed-in user from useAuth())
```

- **auth** – login, registration, session, `isHrUser`.
- **leave** – balances (calculated), apply, cancel pending, history.
- **expenses** – list, submit, withdraw pending, totals in INR.
- **attendance** – clock in/out, calendar, stats, 30-day table, partial-day and regularization requests.
  HR users can open any employee read-only; all other users only see themselves.

  
# Attendance components

Presentational components for the attendance feature. None of them fetch data or call APIs: the parent passes data and callbacks in as props.

Location: `src/features/attendance/components/`

- [ClockInOutCard](#clockinoutcard)
- [AttendanceSummaryCalendar](#attendancesummarycalendar)
- [TodayStatusBanner](#todaystatusbanner)

---

## ClockInOutCard

Shows today's attendance: current time, clock-in/out times, hours worked against an 8h target, and the action button.

### Props

| Prop | Type | Description |
|------|------|-------------|
| `today` | `TodayState \| undefined` | Today's record and day type. `undefined` while loading or on error. |
| `isLoading` | `boolean` (default `false`) | Shows the skeleton. |
| `canAct` | `boolean` | `false` when an HR user is only viewing someone else's attendance. Hides the buttons. |
| `busy` | `boolean` | A mutation is in flight. Disables the action button and shows "Updating...". |
| `error` | `string \| null` | Error message. Shown as an alert, or as the full error card if `today` is missing. |
| `onRetry` | `() => void` | Called by the Retry button in the error card. |
| `onClockIn` | `(mode: WorkMode) => void \| Promise<void>` | Called with `'PRESENT'` (Office) or `'WFH'`. |
| `onClockOut` | `() => void \| Promise<void>` | Called after the user confirms in the dialog. |

### States

| State | How to get it | What renders |
|-------|---------------|--------------|
| **Not clocked in** | `today.record = null`, `busy = false` | "Not clocked in" badge, work-mode select, **→ Clock In** button |
| **Clocked in** | latest session has `clock_in` and no `clock_out` | Green "Clocked in" badge, live "Worked" timer, **→ Clock Out** button (opens a confirm dialog) |
| **Loading** | `isLoading = true` | Grey pulsing skeleton, no buttons |
| Busy | `busy = true` | Action button disabled, label "Updating..." |
| Session completed | latest session has `clock_out` | "Session completed" badge, button reads **→ Clock In Again** |
| Weekend / holiday / leave | `today.dayType` is `WEEKEND`, `HOLIDAY` or `ON_LEAVE` | Message instead of buttons |
| Load error | `today = undefined`, `isLoading = false` | Red alert with optional Retry |
| View only | `canAct = false` | "Viewing another employee - clocking is disabled." |

### Mock data

```tsx
import { ClockInOutCard } from './ClockInOutCard';
import type { TodayState } from '../types/attendance.types';

const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000).toISOString();

const notClockedIn = {
  date: '2026-12-03',
  dayType: 'WORKDAY',
  record: null,
} as unknown as TodayState;

const clockedIn = {
  date: '2026-12-03',
  dayType: 'WORKDAY',
  record: {
    clock_in: twoHoursAgo,
    clock_out: null,
    total_hours: 0,
    sessions: [{ clock_in: twoHoursAgo, clock_out: null }],
  },
} as unknown as TodayState;

// Not clocked in
<ClockInOutCard today={notClockedIn} canAct busy={false} onClockIn={fn} onClockOut={fn} />

// Clocked in
<ClockInOutCard today={clockedIn} canAct busy={false} onClockIn={fn} onClockOut={fn} />

// Loading
<ClockInOutCard today={undefined} isLoading canAct busy={false} onClockIn={fn} onClockOut={fn} />
```

### Notes

- Clocking out always asks for confirmation first, so `onClockOut` only fires after "Yes, clock out".
- The card re-renders every second to update the clock and the worked-hours counter.
- Tests: `src/tests/attendance/ClockInOutCard.test.tsx`

---

## AttendanceSummaryCalendar

A 30-day grid ending **today** (oldest first). Each cell shows the date and a status badge. Colour is never the only signal: every badge has a text label, and every cell has an `aria-label`.

### Props

| Prop | Type | Description |
|------|------|-------------|
| `rows` | `AttendanceLogRecord[]` (default `[]`) | Log records. Matched to cells by `log_date` (`YYYY-MM-DD`). |
| `isLoading` | `boolean` | Shows 30 skeleton cells (`aria-busy="true"`). |
| `errorMessage` | `string \| null` | Shows a red alert. |
| `onRetry` | `() => void` | Adds a Retry button to the error alert. |

### Status colours

| Status | Label | Colour |
|--------|-------|--------|
| `PRESENT` | Present | Green (emerald) |
| `WFH` | WFH | **Blue** |
| `PARTIAL` | Partial | Amber |
| `ABSENT` | Absent | **Red** (rose) |
| `ON_LEAVE` | Leave | Orange |
| `HOLIDAY` | Holiday | Purple |
| `WEEKEND` | Weekend | Grey (slate) |
| *(no record)* | — | Dashed border, white |

Today's cell has a blue ring (`ring-2 ring-blue-500`).

### States

| State | How to get it |
|-------|---------------|
| **Full month** | `rows` with records for the last 30 days |
| Loading | `isLoading = true` |
| Error | `errorMessage = '...'` |
| Empty | `rows = []`, with an empty-state message and icon |

Priority when several apply: loading, then error, then empty, then the grid.

### Full-month mock data

The window always ends today, so generate the data relative to today:

```tsx
import { addDaysISO, parseISODate, todayISO } from '../../../utils/date';
import type { AttendanceLogRecord, AttendanceStatus } from '../types/attendance.types';

const weekdayPattern: AttendanceStatus[] = [
  'PRESENT', 'PRESENT', 'WFH', 'PRESENT', 'PARTIAL',
  'PRESENT', 'WFH', 'PRESENT', 'ABSENT', 'PRESENT',
  'ON_LEAVE', 'PRESENT', 'HOLIDAY', 'WFH',
];

function buildMonth(): AttendanceLogRecord[] {
  const today = todayISO();
  let weekdayIndex = 0;

  return Array.from({ length: 30 }, (_, i) => {
    const date = addDaysISO(today, i - 29);
    const dow = parseISODate(date).getDay(); // 0 = Sun, 6 = Sat
    const status: AttendanceStatus =
      dow === 0 || dow === 6 ? 'WEEKEND' : weekdayPattern[weekdayIndex++ % weekdayPattern.length];

    const worked = status === 'PRESENT' || status === 'WFH' || status === 'PARTIAL';
    return {
      log_date: date,
      status,
      clock_in: worked ? `${date}T09:0${i % 6}:00` : null,
      clock_out: worked ? `${date}T${status === 'PARTIAL' ? '13:00' : '18:00'}:00` : null,
      total_hours: worked ? (status === 'PARTIAL' ? 4 : 8.5) : 0,
    } as unknown as AttendanceLogRecord;
  });
}

<AttendanceSummaryCalendar rows={buildMonth()} />
```

This covers all 7 statuses plus weekends across the 30 days.

### Notes

- Hovering a cell shows a tooltip with clock-in, clock-out and total hours.
- Tests: `src/tests/attendance/AttendanceSummaryCalendar.test.tsx` (freezes today at 2026-12-02)

---

## TodayStatusBanner

A one-line strip at the top of the dashboard showing today's real status and the clock-in / clock-out times. Missing punches show `–:–`.

Unlike the other two components, it **fetches its own data**: it calls `useTodayStatus(employeeId)` from `../hooks/useAttendanceQueries`.

### Props

| Prop | Type | Description |
|------|------|-------------|
| `employeeId` | `string` | Whose status to show. Passed to `useTodayStatus`. |

### The 7 status variants

The status text is chosen in this order: day type first (weekend, holiday, leave), then the punches.

| # | Status text | When |
|---|-------------|------|
| 1 | **Weekend** | `dayType === 'WEEKEND'` |
| 2 | **Holiday** (or **Holiday · Name**) | `dayType === 'HOLIDAY'`, with `holidayName` appended if present |
| 3 | **On approved leave** | `dayType === 'ON_LEAVE'` |
| 4 | **Day completed** | record has `clock_out` |
| 5 | **Working from home** | record has `clock_in`, no `clock_out`, and `record.status === 'WFH'` |
| 6 | **Working** | record has `clock_in`, no `clock_out`, any other status |
| 7 | **Not clocked in yet** | normal working day, no `clock_in` |

Day type wins over punches: on a weekend, holiday or leave day the status ignores the record.

### Other states

| State | How to get it | What renders |
|-------|---------------|--------------|
| Loading | `isLoading = true` | Grey pulsing skeleton strip |
| Error | `isError = true` or no `data` | Red alert: "Could not load today's status." |

### Mock data for each variant

Because the component calls a hook, mock the hook (shown with Vitest) and return the shape below. Fields not listed are not read by the component.

```tsx
import { vi } from 'vitest';
import { useTodayStatus } from '../hooks/useAttendanceQueries';

vi.mock('../hooks/useAttendanceQueries');

const mockToday = (data: unknown, flags = { isLoading: false, isError: false }) =>
  vi.mocked(useTodayStatus).mockReturnValue({ data, ...flags } as any);

const base = { date: '2026-12-03', dayType: 'WORKDAY', record: null };

// 1. Weekend
mockToday({ ...base, dayType: 'WEEKEND' });

// 2. Holiday (with name)
mockToday({ ...base, dayType: 'HOLIDAY', holidayName: 'Diwali' });

// 3. On approved leave
mockToday({ ...base, dayType: 'ON_LEAVE' });

// 4. Day completed
mockToday({
  ...base,
  record: { status: 'PRESENT', clock_in: '2026-12-03T09:00:00', clock_out: '2026-12-03T18:00:00' },
});

// 5. Working from home
mockToday({
  ...base,
  record: { status: 'WFH', clock_in: '2026-12-03T09:00:00', clock_out: null },
});

// 6. Working (in office)
mockToday({
  ...base,
  record: { status: 'PRESENT', clock_in: '2026-12-03T09:00:00', clock_out: null },
});

// 7. Not clocked in yet
mockToday(base);

// Loading / error
mockToday(undefined, { isLoading: true, isError: false });
mockToday(undefined, { isLoading: false, isError: true });

render(<TodayStatusBanner employeeId="emp-1" />);
```

If you'd rather not mock the hook, wrap the banner in a `QueryClientProvider` and mock the API call that `useTodayStatus` makes.

### Notes

- The banner has `aria-label="Today's status"` and the error state has `role="alert"`.