# HRMS Frontend (React + TypeScript + Vite)

Employee self-service HRMS: **Attendance, Leave and Expenses**, all driven by per-employee mock data
that lives in `src/data/*.json` and in the browser's `localStorage`. No backend is needed to run it.

## Run

```bash
npm install
cp .env.example .env     # VITE_USE_MOCK_DATA=true by default
npm run dev              # http://localhost:5173
```

## Demo accounts

Pick any employee on the login page (all use the password `Welcome@123`).
`aarav.sharma@example.com` is the **HR Manager** (can review everyone's attendance); everyone else is a
regular employee who only ever sees their own data. You can also create a new employee with **New employee**.

## How user-specific data works

| Layer | What it does |
| --- | --- |
| `features/auth/auth.ts` | Login/registration. Session stores only the user id (never the password). |
| `context/AuthProvider.tsx` + `hooks/useAuth.ts` | Gives every page the signed-in `user`. Clears the React Query cache on login/logout. |
| `features/*/…Store.ts` | Mock persistence. Each employee has their own record: `hrms:v2:<module>:<employeeId>`. |
| `features/*/…Api.ts` | Async API. Takes the `employeeId`; a real backend identifies the employee from the auth token. |
| `features/*/use…ts` | React Query hooks. **The employeeId is part of every query key.** |

Everything is keyed by **`employeeId`** (e.g. `EMP-1002`).

### Seed data (src/data)

| File | Content |
| --- | --- |
| `users.json` | The 10 demo employees (role, department, manager, joining date) |
| `leaveTypes.json` / `leaveBalances.json` | Leave types and each employee's yearly entitlement |
| `leaveHistory.json` | Leave applications, each with an `employeeId` |
| `expenses.json` / `expenseCategories.json` | Expense claims, each with an `employeeId` |
| `attendanceProfiles.json` | Per-employee working pattern used to generate past attendance |
| `partialDayRequests.json` / `regularizationRequests.json` | Attendance requests (`employee_id`) |
| `holidays.json` | Company holidays (sample dates) |

Leave balances are **calculated** (entitlement − approved days − pending days) from that employee's own leave history,
so they can never get out of sync. Attendance for past days is generated from the profile; real clock-ins/requests
are saved per employee and always win over generated history. Approved leave shows as *On leave* in the calendar.

## Switching to a real backend

Set `VITE_USE_MOCK_DATA=false` and `VITE_API_BASE_URL=<your API>` in `.env`. The `…Api.ts` files already contain the
Axios calls (starter contracts - align paths/DTOs with your backend). Attendance still uses the mock store only.
The backend must authenticate each request and enforce ownership server-side.

## Reset demo data

Browser console: `Object.keys(localStorage).filter(k => k.startsWith('hrms:')).forEach(k => localStorage.removeItem(k)); location.reload()`

## Limitations (mock only)

- Passwords of newly registered employees are kept in `localStorage` in plain text. Never use real passwords.
- There is no approval workflow yet: submitted leave/expense/attendance requests stay *Pending*.
- Data lives in one browser and is not shared between devices.
