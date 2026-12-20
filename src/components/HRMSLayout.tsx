
import type { ReactNode } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useAuth } from '../hooks/useAuth';

export interface HRMSLayoutProps {
  activePath?: string;
  section?: string;
  pageName?: string;
  children?: ReactNode;
}

export default function HRMSLayout({
  activePath = '/',
  section = 'Workspace',
  pageName = 'Overview',
  children,
}: HRMSLayoutProps) {
  const { user, logout, isHr, isManager, isAdmin } = useAuth();
  const userName = `${user.firstName} ${user.lastName}`;

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        activePath={activePath}
        userName={userName}
        userSubtitle={user.designation}
        isHr={isHr}
        isManager={isManager}
        isAdmin={isAdmin}
      />

      <div className="ml-60 flex min-h-screen flex-col max-md:ml-16">
        <Topbar
          section={section}
          pageName={pageName}
          userName={userName}
          userRole={user.role}
          userId={user.id}
          onLogout={logout}
        />

        <main className="flex-1 p-6 max-sm:p-4">{children}</main>
      </div>
    </div>
  );
}
