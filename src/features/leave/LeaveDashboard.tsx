import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import HRMSLayout from '../../components/HRMSLayout';
import LeaveBalanceCard from './LeaveBalanceCard';
import { getLeaveBalance, getLeaveHistory, getLeaveTypes } from './leaveApi';
import type { LeaveApplication, LeaveBalance, LeaveType } from './types';
import type { HrmsUser } from '../auth/auth';

export default function LeaveDashboard({ user, onLogout }: { user: HrmsUser; onLogout: () => void }) {
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [history, setHistory] = useState<LeaveApplication[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getLeaveTypes(), getLeaveBalance(), getLeaveHistory()])
      .then(([types, leaveBalances, leaveHistory]) => {
        setLeaveTypes(types);
        setBalances(leaveBalances);
        setHistory(leaveHistory);
      })
      .catch(() => setError('Unable to load leave information. Check that the API server is running.'));
  }, []);

  const cards = balances.length ? balances : leaveTypes.map((type) => ({
    leaveTypeId: type.id, leaveTypeName: type.name, balanceRemaining: 0, accrued: 0, used: 0,
  }));

  return (
    <HRMSLayout activePath="/leave" section="Workspace" pageName="Leave Management" userName={`${user.firstName} ${user.lastName}`} userRole={user.role} onLogout={onLogout}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div><h1 className="text-2xl font-bold text-slate-900">Leave Management</h1><p className="mt-1 text-sm text-slate-500">View your leave balances and application history</p></div>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Your leave balance</h2><span className="text-xs text-slate-500">{cards.length} leave types</span></div>
          {cards.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map((balance) => <LeaveBalanceCard key={balance.leaveTypeId} balance={balance} />)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center"><CalendarDays className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm text-slate-600">No leave types are available yet.</p></div>}
        </section>
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Leave history</h2></div>
          {history.length ? <div className="divide-y divide-slate-100">{history.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm font-medium text-slate-800">{leaveTypes.find((type) => type.id === item.leaveTypeId)?.name ?? 'Leave'}</p><p className="mt-1 text-xs text-slate-500">{item.startDate} – {item.endDate}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{item.status ?? 'Pending'}</span></div>)}</div> : <p className="px-5 py-8 text-center text-sm text-slate-500">No leave applications found.</p>}
        </section>
      </div>
    </HRMSLayout>
  );
}
