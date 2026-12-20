import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TeamLeaveView from '../../features/leave/TeamLeaveView';

const mocks = vi.hoisted(() => ({ getTeamLeaveApprovals: vi.fn() }));

vi.mock('../../features/approvals/approvalsApi', () => ({
  getTeamLeaveApprovals: mocks.getTeamLeaveApprovals,
  approveManagerLeaveRequest: vi.fn(),
  rejectManagerLeaveRequest: vi.fn(),
}));

vi.mock('../../features/leave/useLeave', () => ({
  useLeaveTypes: () => ({ data: [{ id: 'LT001', name: 'Casual Leave' }, { id: 'LT003', name: 'Earned Leave' }] }),
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'USR-MANAGER', employeeId: 'EMP-MANAGER' } }),
}));

const assignedRequest = {
  id: 'TEAM-LEAVE-1',
  employeeId: 'EMP-TEAM-MEMBER',
  employeeName: 'Asha TeamMember',
  leaveTypeId: 'LT001',
  startDate: '2026-12-10',
  endDate: '2026-12-11',
  reason: 'Family event',
  status: 'PENDING_RM',
  approvalStage: 'RM',
  currentApproverId: 'USR-MANAGER',
};

const inboxResult = {
  data: [assignedRequest],
  pagination: { page: 1, limit: 10, total: 35, totalPages: 4 },
};

function renderTeamLeaveView() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TeamLeaveView />
    </QueryClientProvider>
  );
}

describe('TeamLeaveView', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/approvals/team-leaves');
    mocks.getTeamLeaveApprovals.mockReset().mockResolvedValue(inboxResult);
  });

  it('renders the team-scoped results returned by the approvals query', async () => {
    renderTeamLeaveView();

    expect(await screen.findByText('Asha TeamMember')).toBeInTheDocument();
    expect(screen.queryByText('An unrelated employee')).not.toBeInTheDocument();
    expect(mocks.getTeamLeaveApprovals).toHaveBeenCalled();
  });

  it('applies date filters to the approval query and keeps URL parameters through page navigation', async () => {
    const user = userEvent.setup();
    const view = renderTeamLeaveView();
    await screen.findByText('Asha TeamMember');
    const fromDate = screen.getByLabelText('Filter from date');
    const toDate = screen.getByLabelText('Filter to date');

    fireEvent.change(fromDate, { target: { value: '2026-12-01' } });
    fireEvent.change(toDate, { target: { value: '2026-12-31' } });
    await user.selectOptions(screen.getByLabelText('Filter by leave type'), 'LT003');

    await waitFor(() => {
      expect(mocks.getTeamLeaveApprovals).toHaveBeenLastCalledWith(expect.objectContaining({
        fromDate: '2026-12-01',
        toDate: '2026-12-31',
        type: 'LT003',
        page: 1,
      }));
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(mocks.getTeamLeaveApprovals).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));

    const params = new URLSearchParams(window.location.search);
    expect(params.get('fromDate')).toBe('2026-12-01');
    expect(params.get('toDate')).toBe('2026-12-31');
    expect(params.get('type')).toBe('LT003');
    expect(params.get('page')).toBe('2');

    view.unmount();
    renderTeamLeaveView();
    await screen.findByText('Asha TeamMember');
    expect(screen.getByLabelText('Filter from date')).toHaveValue('2026-12-01');
    expect(screen.getByLabelText('Filter to date')).toHaveValue('2026-12-31');
    expect(screen.getByLabelText('Filter by leave type')).toHaveValue('LT003');
    expect(screen.getByText('Page 2 of 4')).toBeInTheDocument();
  });
});
