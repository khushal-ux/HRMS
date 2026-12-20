
import { apiClient } from '../../../api/client';
import type { AdminEmployee } from '../types/admin.types';
import { getCurrentUser, isAdminUser, isHrUser } from '../../auth/auth';

function requireOnboardingAdmin() {
  const user = getCurrentUser();
  if (!user || (!isAdminUser(user) && !isHrUser(user))) throw new Error('Only HR and Admin users can access onboarding administration.');
}

export async function getAdminEmployees(): Promise<AdminEmployee[]> {
  requireOnboardingAdmin();
  const { data } = await apiClient.get<AdminEmployee[]>('/onboarding/admin/employees');
  if (!Array.isArray(data)) {
    throw new Error('The server returned an invalid onboarding employees response.');
  }
  return data;
}
export async function sendOnboardingReminder(employeeId: string): Promise<void> {
  requireOnboardingAdmin();
  await apiClient.post(`/onboarding/admin/remind/${encodeURIComponent(employeeId)}`);
}



