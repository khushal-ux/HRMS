import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PendingLeaveList from '../../features/leave/PendingLeaveList';
import type { LeaveApplication } from '../../features/leave/types';

const mocks = vi.hoisted(() => ({
  getPendingLeave: vi.fn(),
  getLeaveTypes: vi.fn(),
  cancelLeave: vi.fn(),
}));

vi.mock('../../features/leave/leaveApi', () => ({
  getPendingLeave: mocks.getPendingLeave,
  getLeaveTypes: mocks.getLeaveTypes,
  cancelLeave: mocks.cancelLeave,
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'USR-MANAGER', employeeId: 'EMP-MANAGER' },
  }),
}));

const pendingRequest: LeaveApplication = {
  id: 'LEAVE-TO-CANCEL',
  employeeId: 'EMP-MANAGER',
  leaveTypeId: 'LT001',
  startDate: '2026-12-10',
  endDate: '2026-12-10',
  reason: 'Personal appointment',
  status: 'PENDING_RM',
};

function renderPendingList() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PendingLeaveList />
    </QueryClientProvider>
  );
}

describe('PendingLeaveList cancellation', () => {
  let pendingItems: LeaveApplication[];

  beforeEach(() => {
    pendingItems = [{ ...pendingRequest }];
    mocks.getPendingLeave.mockReset().mockImplementation(async () => [...pendingItems]);
    mocks.getLeaveTypes.mockReset().mockResolvedValue([{ id: 'LT001', name: 'Casual Leave' }]);
    mocks.cancelLeave.mockReset().mockImplementation(async (_employeeId: string, id: string) => {
      const cancelled = pendingItems.find((item) => item.id === id);
      pendingItems = pendingItems.filter((item) => item.id !== id);
      return { ...cancelled, status: 'CANCELLED' };
    });
  });

  it('asks for confirmation, fires cancellation, and removes the item after success', async () => {
    const user = userEvent.setup();
    renderPendingList();

    expect(await screen.findByText('Casual Leave')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('alertdialog', { name: 'Cancel this leave request?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm cancel' }));

    await waitFor(() => {
      expect(mocks.cancelLeave).toHaveBeenCalledWith('EMP-MANAGER', 'LEAVE-TO-CANCEL');
    });
    expect(await screen.findByText('No pending leave applications.')).toBeInTheDocument();
    expect(screen.queryByText('Casual Leave')).not.toBeInTheDocument();
  });
});
