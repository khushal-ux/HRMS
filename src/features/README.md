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
