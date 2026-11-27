import HRMSLayout from '../components/HRMSLayout';
import AttendanceDashboard from '../features/attendance/pages/AttendanceDashboard';
import ExpensesDashboard from '../features/expenses/ExpensesDashboard';
import LeaveDashboard from '../features/leave/LeaveDashboard';
import OverviewPage from '../pages/OverviewPage';
import ComingSoonPage from '../pages/ComingSoonPage';
import { OnboardingPage } from '../features/onboarding/pages/OnboardingPage';
import { usePathname } from './navigation';

const matches = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export default function AppRoutes() {
  const path = usePathname();

  if (matches(path, '/attendance')) {
    return <HRMSLayout activePath="/attendance" pageName="Attendance"><AttendanceDashboard /></HRMSLayout>;
  }
  if (matches(path, '/leave')) {
    return <HRMSLayout activePath="/leave" pageName="Leave Management"><LeaveDashboard /></HRMSLayout>;
  }
  if (matches(path, '/expenses')) {
    return <HRMSLayout activePath="/expenses" pageName="Expenses"><ExpensesDashboard /></HRMSLayout>;
  }
  if (matches(path, '/onboarding')) {
    return <HRMSLayout activePath="/onboarding" pageName="Onboarding"><OnboardingPage /></HRMSLayout>;
  }
  if (matches(path, '/assets')) {
    return <HRMSLayout activePath="/assets" pageName="Assets"><ComingSoonPage title="Assets" /></HRMSLayout>;
  }
  return <HRMSLayout activePath="/" pageName="Overview"><OverviewPage /></HRMSLayout>;
}
