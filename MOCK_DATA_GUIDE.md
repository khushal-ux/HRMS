# HRMS frontend mock data

The frontend now runs with local JSON mock data by default. No backend server is needed to view the Leave and Expenses dashboards.

## Run
1. Keep `VITE_USE_MOCK_DATA=true` in `.env`.
2. Run `npm install` (if needed).
3. Run `npm run dev`.
4. Open `/leave` and `/expenses`.

## Mock files
- `src/data/leaveTypes.json`
- `src/data/leaveBalances.json`
- `src/data/leaveHistory.json`
- `src/data/expenses.json`
- `src/data/expenseCategories.json`

## Switch to real backend later
When the backend APIs are ready, change `.env` to:
`VITE_USE_MOCK_DATA=false`
and set `VITE_API_BASE_URL` to the actual backend URL. Restart Vite after changing `.env`.

Mock updates are held in browser memory and reset after a page refresh. They are not saved to a database or local storage.
