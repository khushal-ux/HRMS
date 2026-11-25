import { useState } from 'react';
import ExpensesDashboard from './features/expenses/ExpensesDashboard';
import LeaveDashboard from './features/leave/LeaveDashboard';
import HRMSLayout from './components/HRMSLayout';
import LoginPage from './features/auth/LoginPage';
import { getCurrentUser, logoutUser, type HrmsUser } from './features/auth/auth';

export default function App() {
  const [user, setUser] = useState<HrmsUser | null>(() => getCurrentUser());
  const path = window.location.pathname;
  function handleLogout() { logoutUser(); setUser(null); window.history.replaceState({}, '', '/'); }
  if (!user) return <LoginPage onLogin={setUser}/>;
  if (path.startsWith('/expenses')) return <ExpensesDashboard user={user} onLogout={handleLogout}/>;
  if (path.startsWith('/leave')) return <LeaveDashboard user={user} onLogout={handleLogout}/>;
  return <HRMSLayout activePath="/attendance" section="Workspace" pageName="Attendance" userName={`${user.firstName} ${user.lastName}`} userRole={user.role} onLogout={handleLogout}>
    <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><p className="text-sm font-semibold text-indigo-600">WELCOME TO HRMS</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Hello, {user.firstName}!</h1><p className="mt-2 text-sm text-slate-500">You are signed in as {user.designation} in {user.department}. Use the sidebar to open your Leave and Expenses workspaces.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><a href="/leave" className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:bg-indigo-50"><h2 className="font-semibold text-slate-900">Leave management</h2><p className="mt-1 text-sm text-slate-500">View your leave balance and history</p></a><a href="/expenses" className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:bg-indigo-50"><h2 className="font-semibold text-slate-900">Expenses</h2><p className="mt-1 text-sm text-slate-500">Submit and track your expenses</p></a></div></div>
  </HRMSLayout>;
}
