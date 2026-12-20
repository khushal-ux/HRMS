import { useState } from 'react';
import { CalendarDays, CalendarCheck,ShieldCheck, UserRoundPlus, Receipt, Laptop, Building2, LayoutDashboard, ChevronDown, FileCheck2, UsersRound, ChartNoAxesCombined, type LucideIcon } from 'lucide-react';
import Link from '../routes/Link';

export type NavigationItem = {
  label: string;
  path: string;
  icon: LucideIcon;
};

const navigationItems: NavigationItem[] = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Attendance', path: '/attendance', icon: CalendarDays },
  { label: 'Leave', path: '/leave', icon: CalendarCheck },
  { label: 'Onboarding', path: '/onboarding', icon: UserRoundPlus },
  { label: 'Expenses', path: '/expenses', icon: Receipt },
  { label: 'Assets', path: '/assets', icon: Laptop },
];

export interface SidebarProps { activePath?: string; userName?: string; userSubtitle?: string; isHr?: boolean; isManager?: boolean; isAdmin?: boolean; }

export default function Sidebar({ activePath = '/', userName = 'Employee', userSubtitle = 'Employee Portal', isHr = false, isManager = false, isAdmin = false }: SidebarProps) {
  const onApprovalPage = activePath.startsWith('/approvals/');
  const [expanded, setExpanded] = useState(onApprovalPage);
  const [hovered, setHovered] = useState(false);
  const showSubmenu = onApprovalPage || expanded || hovered;
  const initials = userName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-60 flex-col border-r border-slate-200 bg-white max-md:w-16">
      <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5 max-md:justify-center max-md:px-2">
        <Building2 className="shrink-0 text-indigo-600" size={24} />
        <span className="whitespace-nowrap text-base font-bold tracking-tight text-slate-800 max-md:hidden">
          Enterprise HRMS
        </span>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Main navigation">
        {navigationItems.map(({ label: itemLabel, path, icon: Icon }) => {
          const label = itemLabel === 'Assets' && isAdmin ? 'My Assets' : itemLabel;
          const active = activePath === path;
          return (
            <Link key={path} to={path}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors max-md:justify-center max-md:px-2 ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
              aria-current={active ? 'page' : undefined} title={label}>
              <Icon size={20} strokeWidth={1.8} className="shrink-0" />
              <span className="max-md:hidden">{label}</span>
            </Link>
          );
        })}
        {(isHr || isAdmin) && <Link to="/expenses/admin-reports" aria-current={activePath === '/expenses/admin-reports' ? 'page' : undefined} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/expenses/admin-reports' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><ChartNoAxesCombined size={20} /><span className="max-md:hidden">Expense Reports</span></Link>}
        {isHr && <div>
          <Link to="/admin/assets" aria-current={activePath === '/admin/assets' ? 'page' : undefined} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/admin/assets' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><Laptop size={20} /><span className="max-md:hidden">Asset Management</span></Link>
          <Link to="/onboarding/admin" aria-current={activePath === '/onboarding/admin' ? 'page' : undefined} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/onboarding/admin' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><UserRoundPlus size={20} /><span className="max-md:hidden">Onboarding Progress</span></Link>
          <Link to="/onboarding/admin/documents" aria-current={activePath === '/onboarding/admin/documents' ? 'page' : undefined} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/onboarding/admin/documents' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><FileCheck2 size={20} /><span className="max-md:hidden">Document Verification</span></Link>
          <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
          <button type="button" aria-expanded={showSubmenu} aria-controls="approval-submenu" onClick={() => { setHovered(false); setExpanded((value) => !value); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors max-md:justify-center max-md:px-2 ${onApprovalPage ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`} title="Approval">
            <FileCheck2 size={20} strokeWidth={1.8} className="shrink-0" /><span className="flex-1 max-md:hidden">Approval</span><ChevronDown size={15} className={`max-md:hidden transition-transform ${showSubmenu ? 'rotate-180' : ''}`} />
          </button>
          {showSubmenu && <div id="approval-submenu" className="ml-9 mt-1 space-y-1 max-md:absolute max-md:left-16 max-md:top-44 max-md:z-30 max-md:ml-0 max-md:w-40 max-md:rounded-lg max-md:border max-md:border-slate-200 max-md:bg-white max-md:p-2 max-md:shadow-lg">
            {[['Expenses', '/approvals/expenses'], ['Leaves', '/approvals/leaves'], ['HR Admin Leaves', '/admin/approvals/hr-leaves'], ['Finance', '/approvals/finance'], ['Finance Advances', '/approvals/advance-finance']].map(([child, childPath]) => {
              const active = activePath === childPath;
              return <Link key={childPath} to={childPath} aria-current={active ? 'page' : undefined} className={`block rounded-lg px-3 py-2 text-sm font-medium max-md:px-3 ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>{child}</Link>;
            })}
          </div>}
          </div>
        </div>}
        {isManager && <div className="pt-2"><p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 max-md:hidden">My Approvals</p><Link to="/approvals/team-leaves" aria-current={activePath === '/approvals/team-leaves' ? 'page' : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/approvals/team-leaves' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><CalendarCheck size={20} /><span className="max-md:hidden">Team Leaves</span></Link><Link to="/approvals/expense-claims" aria-current={activePath === '/approvals/expense-claims' ? 'page' : undefined} className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/approvals/expense-claims' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><Receipt size={20} /><span className="max-md:hidden">Expense Claims</span></Link><Link to="/approvals/advance-rm" aria-current={activePath === '/approvals/advance-rm' ? 'page' : undefined} className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === '/approvals/advance-rm' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><Receipt size={20} /><span className="max-md:hidden">Advance Requests</span></Link></div>}
        {isAdmin && <div className="pt-2"><p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 max-md:hidden">Administration</p>{[['Admin Dashboard', '/admin', ShieldCheck], ['Asset Management', '/admin/assets', Laptop], ['MD Leave Approvals', '/admin/approvals/leaves', CalendarCheck], ['Expense Approvals (HR)', '/admin/approvals/expenses', Receipt], ['Expense Claim Approvals', '/approvals/expense-claims', Receipt], ['Document Approvals', '/admin/approvals/documents', FileCheck2], ['User Management', '/admin/users', UsersRound], ['Organization Management', '/admin/organization', Building2]].map(([label, path, Icon]) => <Link key={path as string} to={path as string} aria-current={activePath === path ? 'page' : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activePath === path ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><Icon size={20} /><span className="max-md:hidden">{label as string}</span></Link>)}</div>}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-2.5 max-md:justify-center max-md:px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
            {initials}
          </div>

          <div className="min-w-0 max-md:hidden">
            <p className="truncate text-sm font-semibold text-slate-800">
              {userName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {userSubtitle}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
