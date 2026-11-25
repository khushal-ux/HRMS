# HRMS feature modules

## Expenses
- `expensesApi.ts`: Axios API methods for expenses, categories, and receipt uploads.
- `ExpensesDashboard.tsx`: My Expenses, Claims, and Advances tabs.
- `ExpenseItemForm.tsx`: React Hook Form + Zod validated expense form.

## Leave
- `leaveApi.ts`: Axios API methods for leave types, balance, applications, and history.
- `LeaveDashboard.tsx`: leave balance summary and leave history.
- `LeaveBalanceCard.tsx`: individual balance card and usage progress.

## API configuration
Set `VITE_API_BASE_URL` in your frontend `.env` file to your backend API base URL. If omitted, requests use `/api`.

The endpoint paths and response shapes are starter contracts; align them with the backend routes and DTOs used by your team.
