import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import LeaveDashboard from '../../features/leave/LeaveDashboard';
import { leaveKeys } from '../../features/leave/useLeave';
import type { LeaveApplication, LeaveHistoryFilters, LeaveHistoryResult } from '../../features/leave/types';
import { createTestQueryClient } from '../testUtils';

const api = vi.hoisted(() => ({ getLeaveHistory: vi.fn() }));
vi.mock('../../features/leave/leaveApi', async (importOriginal) => ({ ...await importOriginal<typeof import('../../features/leave/leaveApi')>(), getLeaveHistory: api.getLeaveHistory }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { employeeId: 'EMP-500', employmentType: 'Full-time' } }) }));
vi.mock('../../features/leave/useLeave', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../features/leave/useLeave')>(),
  useLeaveTypes: () => ({ data: [{ id: 'AL', name: 'Annual Leave' }], isLoading: false, isError: false }),
  useLeaveBalance: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('../../features/leave/LeaveBalanceCard', () => ({ default: () => <div /> }));
vi.mock('../../features/leave/LeaveApplyForm', () => ({ default: () => <div /> }));
vi.mock('../../features/leave/LeaveCalendarView', () => ({ default: () => <div /> }));
vi.mock('../../features/leave/PendingLeaveList', () => ({ default: () => <div /> }));
vi.mock('../../features/leave/LeaveRequestDetailModal', () => ({ default: () => <div /> }));

const fixture: LeaveApplication[] = Array.from({ length: 27 }, (_, index) => {
  const status = index < 13 ? 'PENDING_RM' : index < 17 ? 'APPROVED' : index < 22 ? 'REJECTED' : 'CANCELLED';
  const monthDay = String((index % 27) + 1).padStart(2, '0');
  return { id: `leave-${index + 1}`, leaveTypeId: 'AL', startDate: `2026-12-${monthDay}`, endDate: `2026-12-${monthDay}`, reason: `Request ${index + 1}`, status, createdAt: `2026-11-${monthDay}T10:00:00.000Z` };
});

function resultFor(filters: LeaveHistoryFilters = {}): LeaveHistoryResult {
  const requestedStatus = filters.status?.toUpperCase();
  const selected = fixture.filter((item) => !requestedStatus || requestedStatus === 'ALL' || (requestedStatus === 'PENDING' ? item.status?.startsWith('PENDING') : item.status === requestedStatus));
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 10;
  return { data: selected.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: selected.length, totalPages: Math.ceil(selected.length / limit) } };
}

function renderDashboard() {
  const client = createTestQueryClient();
  render(<QueryClientProvider client={client}><LeaveDashboard /></QueryClientProvider>);
  return client;
}

describe('LeaveDashboard history filters and pagination', () => {
  beforeEach(() => {
    api.getLeaveHistory.mockReset().mockImplementation((_employeeId: string, filters: LeaveHistoryFilters) => Promise.resolve(resultFor(filters)));
    window.history.replaceState({}, '', '/leave');
  });

  it.each(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const)('updates the query key and API filter for %s', async (status) => {
    const user = userEvent.setup();
    const client = renderDashboard();
    await screen.findByRole('button', { name: 'View leave request leave-1' });
    await user.selectOptions(screen.getByLabelText('Filter by leave status'), status);
    await waitFor(() => expect(api.getLeaveHistory).toHaveBeenLastCalledWith('EMP-500', expect.objectContaining({ page: 1, limit: 10, type: 'all', status })));
    expect(client.getQueryCache().find({ queryKey: leaveKeys.history('EMP-500', { page: 1, limit: 10, type: 'all', status }) })).toBeDefined();
    expect(screen.getByLabelText('Filter by leave status')).toHaveValue(status);
    // History filtering is represented by React Query state and API params; this page does not synchronize these controls to the URL.
    expect(window.location.search).toBe('');
  });

  it('paginates server-side, retains the selected status, resets after page-size changes, and disables controls while fetching', async () => {
    const user = userEvent.setup();
    let resolvePage!: (result: LeaveHistoryResult) => void;
    let holdFirstPageTwo = true;
    api.getLeaveHistory.mockImplementation((_employeeId: string, filters: LeaveHistoryFilters) => {
      if (filters.page === 2 && filters.status === 'PENDING' && holdFirstPageTwo) {
        holdFirstPageTwo = false;
        return new Promise((resolve) => { resolvePage = resolve; });
      }
      return Promise.resolve(resultFor(filters));
    });
    const client = renderDashboard();
    await screen.findByRole('button', { name: 'View leave request leave-1' });
    await user.selectOptions(screen.getByLabelText('Filter by leave status'), 'PENDING');
    await screen.findByRole('button', { name: 'View leave request leave-1' });
    expect(screen.queryByRole('button', { name: 'View leave request leave-11' })).not.toBeInTheDocument();

    const next = screen.getByRole('button', { name: 'Next' });
    await user.click(next);
    await waitFor(() => expect(api.getLeaveHistory).toHaveBeenLastCalledWith('EMP-500', expect.objectContaining({ page: 2, limit: 10, status: 'PENDING' })));
    expect(next).toBeDisabled();
    resolvePage(resultFor({ page: 2, limit: 10, status: 'PENDING' }));
    await screen.findByRole('button', { name: 'View leave request leave-11' });
    expect(screen.getByLabelText('Filter by leave status')).toHaveValue('PENDING');
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await screen.findByRole('button', { name: 'View leave request leave-1' });

    await user.selectOptions(screen.getByLabelText('Rows per page'), '20 per page');
    await waitFor(() => expect(api.getLeaveHistory).toHaveBeenLastCalledWith('EMP-500', expect.objectContaining({ page: 1, limit: 20, status: 'PENDING' })));
    expect(screen.getByLabelText('Rows per page')).toHaveValue('20');
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'View leave request leave-13' })).toBeInTheDocument();
    expect(client.getQueryCache().find({ queryKey: leaveKeys.history('EMP-500', { page: 1, limit: 20, type: 'all', status: 'PENDING' }) })).toBeDefined();

    await user.selectOptions(screen.getByLabelText('Rows per page'), '10 per page');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('button', { name: 'View leave request leave-11' });
    await user.selectOptions(screen.getByLabelText('Filter by leave status'), 'APPROVED');
    await waitFor(() => expect(api.getLeaveHistory).toHaveBeenLastCalledWith('EMP-500', expect.objectContaining({ page: 1, limit: 10, status: 'APPROVED' })));
    expect(screen.getByLabelText('Filter by leave status')).toHaveValue('APPROVED');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(client.getQueryCache().find({ queryKey: leaveKeys.history('EMP-500', { page: 1, limit: 10, type: 'all', status: 'APPROVED' }) })).toBeDefined();
  });
});
