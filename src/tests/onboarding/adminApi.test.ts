import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('../../api/client', () => ({
  apiClient: { get: mockGet, post: mockPost },
}));

vi.mock('../../features/auth/auth', () => ({
  getCurrentUser: () => ({ id: 'admin-1', employeeId: 'admin-1' }),
  isAdminUser: () => true,
  isHrUser: () => false,
}));

import { getAdminEmployees, sendOnboardingReminder } from '../../features/onboarding/api/adminApi';

describe('onboarding admin API', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset().mockResolvedValue({});
  });

  it('loads employee onboarding progress from the backend contract', async () => {
    const employees = [{
      id: 'employee-1',
      name: 'Asha Verma',
      department: 'Engineering',
      date_of_joining: '2026-01-02',
      days_since_joining: 30,
      completion_pct: 55,
      incomplete_sections: ['Documents'],
    }];
    mockGet.mockResolvedValue({ data: employees });

    await expect(getAdminEmployees()).resolves.toEqual(employees);
    expect(mockGet).toHaveBeenCalledWith('/onboarding/admin/employees');
  });

  it('sends reminders to the backend for the selected employee', async () => {
    const employeeId = '123e4567-e89b-12d3-a456-426614174000';

    await sendOnboardingReminder(employeeId);

    expect(mockPost).toHaveBeenCalledWith(`/onboarding/admin/remind/${employeeId}`);
  });
});
