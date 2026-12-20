import HRMSLayout from '../components/HRMSLayout';
import AttendanceDashboard from '../features/attendance/pages/AttendanceDashboard';
import AttendanceLogsPage from '../features/attendance/pages/AttendanceLogsPage';
import PartialDayListPage from '../features/attendance/pages/PartialDayListPage';
import PartialDayApprovalPage from '../features/attendance/pages/PartialDayApprovalPage';
import RegularizationApprovalPage from '../features/attendance/pages/RegularizationApprovalPage';
import ExpensesDashboard from '../features/expenses/ExpensesDashboard';
import LeaveDashboard from '../features/leave/LeaveDashboard';
import OverviewPage from '../pages/OverviewPage';
import { OnboardingPage } from '../features/onboarding/pages/OnboardingPage';
import AdminDashboardPage from '../features/onboarding/pages/AdminDashboardPage';
import DocumentVerificationPage from '../features/onboarding/pages/DocumentVerificationPage';
import { usePathname } from './navigation';
import MyAssetsPage from '../features/assets/pages/MyAssetsPage';
import AdminAssetsPage from '../features/assets/pages/AdminAssetsPage';
import { useAuth } from '../hooks/useAuth';
import TeamLeaveApprovals from '../features/approvals/TeamLeaveApprovals';
import AdminLeaveApprovals from '../features/approvals/AdminLeaveApprovals';
import AdminExpenseApprovals from '../features/approvals/AdminExpenseApprovals';
import UserManagement from '../features/admin/UserManagement';
import OrganizationManagement from '../features/admin/OrganizationManagement';
import ExpensesApproval from '../features/approvals/ExpensesApproval';
import DocumentsApproval from '../features/approvals/DocumentsApproval';
import LeavesApproval from '../features/approvals/LeavesApproval';
import ClaimApprovalPage from '../features/approvals/ClaimApprovalPage';
import LeaveStatsPage from '../features/leave/LeaveStatsPage';
import LeavePolicyLedger from '../features/leave/LeavePolicyLedger';
import FinanceApprovalPage from '../features/approvals/FinanceApprovalPage';
import AdvanceApprovalPage from '../features/approvals/AdvanceApprovalPage';
import LeaveWorkflowInbox from '../features/approvals/LeaveWorkflowInbox';
import AdminReportsPage from '../features/expenses/AdminReportsPage';
import { AttendancePageBoundary } from '../features/attendance/components/AttendancePageBoundary';

function AccessDenied({ message }: { message: string }) {
  return (
    <HRMSLayout activePath="/" pageName="Access denied">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Access denied</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
      </div>
    </HRMSLayout>
  );
}

const matches = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export default function AppRoutes() {
  const path = usePathname();
  const { isHr, isManager, isAdmin } = useAuth();

  if (path === '/admin' || path === '/admin/onboarding' || path === '/onboarding/admin') {
    if (!isAdmin && !isHr) return <AccessDenied message="Onboarding administration is available to HR and Admin users." />;
    return <HRMSLayout activePath={isAdmin ? '/admin' : '/onboarding/admin'} pageName="Onboarding Admin"><AdminDashboardPage /></HRMSLayout>;
  }
  if (path === '/onboarding/admin/documents') {
    if (!isAdmin && !isHr) return <AccessDenied message="Document verification is available to HR and Admin users." />;
    return <HRMSLayout activePath="/onboarding/admin/documents" pageName="Document Verification"><DocumentVerificationPage /></HRMSLayout>;
  }
  if (path === '/admin/approvals/documents' || path === '/approvals/documents') {
    if (!isAdmin) return <AccessDenied message="Document approvals are available to Admin users only." />;
    return <HRMSLayout activePath="/admin/approvals/documents" pageName="Document Approvals"><DocumentsApproval /></HRMSLayout>;
  }
  if (path === '/attendance/logs') {
    return <HRMSLayout activePath="/attendance" pageName="Attendance Logs"><AttendancePageBoundary><AttendanceLogsPage /></AttendancePageBoundary></HRMSLayout>;
  }
    if (path === '/attendance/partial-day') {
    return <HRMSLayout activePath="/attendance" pageName="Partial-Day Requests"><AttendancePageBoundary><PartialDayListPage /></AttendancePageBoundary></HRMSLayout>;
  }
  if (path === '/attendance/partial-day/approvals') {
    if (!isManager && !isAdmin && !isHr) return <AccessDenied message="Partial-day approvals are available to Reporting Managers, HR, and Admin users." />;
    return <HRMSLayout activePath="/attendance" pageName="Partial-Day Approvals"><AttendancePageBoundary><PartialDayApprovalPage /></AttendancePageBoundary></HRMSLayout>;
  }
  if (path === '/attendance/regularization/approvals') {
    if (!isManager && !isAdmin && !isHr) return <AccessDenied message="Regularization approvals are available to Reporting Managers, HR, and Admin users." />;
    return <HRMSLayout activePath="/attendance" pageName="Regularization Approvals"><AttendancePageBoundary><RegularizationApprovalPage /></AttendancePageBoundary></HRMSLayout>;
  }
  if (matches(path, '/attendance')) {
    return <HRMSLayout activePath="/attendance" pageName="Attendance"><AttendancePageBoundary><AttendanceDashboard /></AttendancePageBoundary></HRMSLayout>;
  }
  if (path === '/approvals/team-leaves') {
    if (!isManager) return <AccessDenied message="Team leave approvals are available to Reporting Managers." />;
    return <HRMSLayout activePath={path} pageName="Team Leave Approvals"><TeamLeaveApprovals /></HRMSLayout>;
  }
  if (path === '/approvals/expense-claims') {
    if (!isManager && !isAdmin) return <AccessDenied message="Expense claim approvals are available to Reporting Managers and assigned Admin approvers." />;
    return <HRMSLayout activePath={path} pageName="Expense Claim Approvals"><ClaimApprovalPage /></HRMSLayout>;
  }
  if (path === '/approvals/finance') {
    if (!isHr && !isAdmin) return <AccessDenied message="Finance approvals are available to HR and Admin users." />;
    return <HRMSLayout activePath={path} pageName="Finance Approval"><FinanceApprovalPage /></HRMSLayout>;
  }
  if (path === '/approvals/advance-rm') {
    if (!isManager) return <AccessDenied message="Advance approvals are available to Reporting Managers." />;
    return <HRMSLayout activePath={path} pageName="Advance RM Approvals"><AdvanceApprovalPage stage="rm" /></HRMSLayout>;
  }
  if (path === '/approvals/advance-finance') {
    if (!isHr && !isAdmin) return <AccessDenied message="Advance Finance approvals are available to HR and Admin users." />;
    return <HRMSLayout activePath={path} pageName="Advance Finance Approvals"><AdvanceApprovalPage stage="finance" /></HRMSLayout>;
  }
  if (path === '/admin/approvals/leaves') {
    if (!isAdmin) return <AccessDenied message="MD leave approvals are available to Admin users only." />;
    return <HRMSLayout activePath={path} pageName="MD Leave Approvals"><AdminLeaveApprovals /></HRMSLayout>;
  }
  if (path === '/admin/approvals/expenses') {
    if (!isAdmin) return <AccessDenied message="MD expense approvals are available to Admin users only." />;
    return <HRMSLayout activePath={path} pageName="Expense Approvals (HR)"><AdminExpenseApprovals /></HRMSLayout>;
  }
  if (path === '/admin/approvals/hr-leaves') {
    if (!isHr) return <AccessDenied message="HR Admin leave approvals are available to HR users." />;
    return <HRMSLayout activePath={path} pageName="HR Admin Leave Approvals"><LeaveWorkflowInbox level="hr-admin" /></HRMSLayout>;
  }
  if (path === '/admin/users') {
    if (!isAdmin) return <AccessDenied message="User management is available to Admin users only." />;
    return <HRMSLayout activePath={path} pageName="User Management"><UserManagement /></HRMSLayout>;
  }
  if (path === '/admin/assets') {
    if (!isAdmin && !isHr) return <AccessDenied message="Asset management is available to HR and Admin users." />;
    return <HRMSLayout activePath={path} pageName="Asset Management"><AdminAssetsPage /></HRMSLayout>;
  }
  if (path === '/admin/organization') {
    if (!isAdmin) return <AccessDenied message="Organization management is available to Admin users only." />;
    return <HRMSLayout activePath={path} pageName="Organization Management"><OrganizationManagement /></HRMSLayout>;
  }
  if (path === '/expenses/admin-reports') {
    if (!isHr && !isAdmin) return <AccessDenied message="Expense reports are available to HR and Admin users only." />;
    return <HRMSLayout activePath={path} pageName="Expense Reports"><AdminReportsPage /></HRMSLayout>;
  }
  if (matches(path, '/approvals')) {
    if (!isHr) return <AccessDenied message="Expense and HR leave approvals are available to HR users." />;
    if (path === '/approvals/expenses') return <HRMSLayout activePath={path} pageName="Expense Approvals"><ExpensesApproval /></HRMSLayout>;
    if (path === '/approvals/leaves') return <HRMSLayout activePath={path} pageName="Leave Approvals"><LeavesApproval /></HRMSLayout>;
    return <HRMSLayout activePath="/approvals/expenses" pageName="Approval Center"><ExpensesApproval /></HRMSLayout>;
  }
  if (matches(path, '/leave')) {
    if (path === '/leave/stats') return <HRMSLayout activePath="/leave" pageName="Leave Statistics"><LeaveStatsPage /></HRMSLayout>;
    if (path === '/leave/policy-ledger') return <HRMSLayout activePath="/leave" pageName="Leave Policy Ledger"><LeavePolicyLedger /></HRMSLayout>;
    return <HRMSLayout activePath="/leave" pageName={path === '/leave/history' ? 'Leave History' : 'Leave Management'}><LeaveDashboard /></HRMSLayout>;
  }
  if (matches(path, '/expenses')) {
    return <HRMSLayout activePath="/expenses" pageName="Expenses"><ExpensesDashboard /></HRMSLayout>;
  }
  if (matches(path, '/onboarding')) {
    return <HRMSLayout activePath="/onboarding" pageName="Onboarding"><OnboardingPage /></HRMSLayout>;
  }
  if (matches(path, '/assets')) {
    return <HRMSLayout activePath="/assets" pageName="My Assets"><MyAssetsPage /></HRMSLayout>;
  }
  return <HRMSLayout activePath="/" pageName="Overview"><OverviewPage /></HRMSLayout>;
}
