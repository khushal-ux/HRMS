# HRMS Login + per-employee mock data

## Run
1. In the project root, keep `.env` with `VITE_USE_MOCK_DATA=true`.
2. Run `npm install` if dependencies are not installed.
3. Run `npm run dev`.
4. Open `http://localhost:5173/`.

## Demo account
- Email: `aarav.sharma@example.com`
- Password: `Welcome@123`

All 10 seeded employee accounts in `src/data/users.json` use `Welcome@123` for this mock demo. Their account data is seeded into browser localStorage on first use. A newly registered employee can use their own email and password.

## Register
Choose **New employee** on the login page, fill in the details, and submit. The new employee account is saved in localStorage and signed in automatically.

## Per-user data
Leave balances are stored under a separate localStorage key for each employee. Leave history and expenses include an owner user ID and dashboards filter records to the currently signed-in employee. New submissions are saved in localStorage and survive refreshes in the same browser.

## Reset demo data
In browser DevTools Console run:
`localStorage.clear(); location.reload();`

## Important limitations
This is mock frontend authentication only. Passwords are stored in browser localStorage and must never be used for real accounts. It does not provide secure authorization, password hashing, server-side validation, or cross-device persistence. A production backend must authenticate users and enforce ownership on every API request. Mock data is stored per browser, not shared between employees' different devices.
