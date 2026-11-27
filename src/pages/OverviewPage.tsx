import { useAuth } from '../hooks/useAuth';
import Link from '../routes/Link';
import { useLeaveBalance, useLeaveHistory } from '../features/leave/useLeave';
import { useExpenses } from '../features/expenses/useExpenses';
import { useTodayStatus } from '../features/attendance/hooks/useAttendanceQueries';
import { amountInInr } from '../features/expenses/expenseStore';
import { formatTime } from '../utils/date';

function Card({ to, title, value, hint }: { to: string; title: string; value: string; hint: string }) {
  return (
    <Link to={to} className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:bg-indigo-50">
      <h2 className="text-sm font-semibold text-slate-500">{title}</h2>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Link>
  );
}

export default function OverviewPage() {
  const { user } = useAuth();
  const balances = useLeaveBalance().data ?? [];
  const history = useLeaveHistory({ page: 1, limit: 10000 }).data?.data ?? [];
  const expenses = useExpenses().data ?? [];
  const today = useTodayStatus(user.employeeId).data;

  const leaveLeft = balances.reduce((sum, item) => sum + item.balanceRemaining, 0);
  const pendingLeave = history.filter((item) => (item.status ?? 'Pending') === 'Pending').length;
  const pendingClaims = expenses.filter((item) => (item.status ?? 'Pending') === 'Pending');
  const pendingAmount = pendingClaims.reduce((sum, item) => sum + amountInInr(item), 0);

  const attendanceValue = !today ? '...'
    : today.dayType !== 'WORKDAY' ? (today.holidayName ?? today.dayType.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()))
    : today.record?.clock_out ? 'Day completed'
    : today.record?.clock_in ? `In at ${formatTime(today.record.clock_in)}`
    : 'Not clocked in';

  return (
    <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-semibold text-indigo-600">WELCOME TO HRMS</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Hello, {user.firstName}!</h1>
      <p className="mt-2 text-sm text-slate-500">
        {user.employeeId} · {user.designation}, {user.department}{user.location ? ` · ${user.location}` : ''}. Everything below is your own data.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card to="/attendance" title="Today's attendance" value={attendanceValue} hint="Open attendance" />
        <Card to="/leave" title="Leave days available" value={String(leaveLeft)} hint={`${pendingLeave} application${pendingLeave === 1 ? '' : 's'} pending`} />
        <Card to="/expenses" title="Pending expense claims" value={`₹${pendingAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} hint={`${pendingClaims.length} claim${pendingClaims.length === 1 ? '' : 's'} awaiting approval`} />
      </div>
    </div>
  );
}
