import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import LeaveApprovalCard from '../../features/leave/LeaveApprovalCard';
import TeamLeaveView from '../../features/leave/TeamLeaveView';
import type { ApprovalLeave } from '../../features/approvals/approvalsApi';
import { createTestQueryClient } from '../testUtils';

const api = vi.hoisted(() => ({ getTeamLeaveApprovals: vi.fn(), rejectManagerLeaveRequest: vi.fn(), approveManagerLeaveRequest: vi.fn() }));
vi.mock('../../features/approvals/approvalsApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../features/approvals/approvalsApi')>(),
  getTeamLeaveApprovals: api.getTeamLeaveApprovals,
  rejectManagerLeaveRequest: api.rejectManagerLeaveRequest,
  approveManagerLeaveRequest: api.approveManagerLeaveRequest,
}));
vi.mock('../../features/leave/useLeave', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../features/leave/useLeave')>(),
  useLeaveTypes: () => ({ data: [{ id: 'LT001', name: 'Annual Leave' }], isLoading: false }),
}));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'manager-1', employeeId: 'M-1' } }) }));

const request: ApprovalLeave = {
  id: 'leave-123', employeeId: 'E-123', employeeName: 'Asha Rao', leaveTypeId: 'LT001',
  startDate: '2026-12-07', endDate: '2026-12-08', reason: 'Personal work', status: 'PENDING_RM',
  approvalStage: 'RM', createdAt: '2026-12-01T10:00:00.000Z',
};
function renderCard(props: Partial<React.ComponentProps<typeof LeaveApprovalCard>> = {}) {
  const callbacks = { onApprove: vi.fn().mockResolvedValue(undefined), onReject: vi.fn().mockResolvedValue(undefined) };
  render(<table><tbody><LeaveApprovalCard request={request} leaveTypeName="Annual Leave" {...callbacks} {...props} /></tbody></table>);
  return callbacks;
}

describe('LeaveApprovalCard', () => {
  beforeEach(() => {
    api.getTeamLeaveApprovals.mockReset().mockResolvedValue({ data: [request], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    api.rejectManagerLeaveRequest.mockReset().mockResolvedValue({ ...request, status: 'REJECTED' });
    api.approveManagerLeaveRequest.mockReset().mockResolvedValue({ ...request, status: 'PENDING_HR' });
  });

  it('approves without asking for or passing a reason', async () => {
    const user = userEvent.setup();
    const callbacks = renderCard();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(callbacks.onApprove).toHaveBeenCalledTimes(1);
    expect(callbacks.onApprove).toHaveBeenCalledWith();
    expect(callbacks.onReject).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Rejection reason')).not.toBeInTheDocument();
  });

  it('requires a non-whitespace reason before rejection', async () => {
    const user = userEvent.setup();
    const callbacks = renderCard();
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByLabelText('Rejection reason')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));
    expect(callbacks.onReject).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Rejection reason'), '   ');
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));
    expect(callbacks.onReject).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a rejection reason');
  });

  it('passes the trimmed rejection reason and closes the rejection form after success', async () => {
    const user = userEvent.setup();
    const callbacks = renderCard();
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await user.type(screen.getByLabelText('Rejection reason'), '  Insufficient leave balance  ');
    expect(screen.getByRole('button', { name: 'Confirm Rejection' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));
    await waitFor(() => expect(callbacks.onReject).toHaveBeenCalledWith('Insufficient leave balance'));
    expect(screen.queryByLabelText('Rejection reason')).not.toBeInTheDocument();
  });

  it('disables actions while processing, allows the form to close, reports callback errors, and hides actions for ineligible stages', async () => {
    const user = userEvent.setup();
    renderCard({ isProcessing: true });
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();

    const failing = renderCard({ onReject: vi.fn().mockRejectedValue(new Error('Approval service failed')) });
    await user.click(screen.getAllByRole('button', { name: 'Reject' })[1]);
    await user.type(screen.getAllByLabelText('Rejection reason')[0], 'Not eligible');
    await user.click(screen.getAllByRole('button', { name: 'Confirm Rejection' })[0]);
    await waitFor(() => expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Approval service failed'));
    expect(failing.onApprove).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole('button', { name: 'Close' })[0]);

    cleanup();
    renderCard({ request: { ...request, status: 'PENDING_HR', approvalStage: 'HR' } });
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('passes the card rejection reason through the RM page to the rejection API', async () => {
    const user = userEvent.setup();
    render(<QueryClientProvider client={createTestQueryClient()}><TeamLeaveView /></QueryClientProvider>);
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    await user.type(screen.getByLabelText('Rejection reason'), '  Insufficient leave balance  ');
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));
    await waitFor(() => expect(api.rejectManagerLeaveRequest).toHaveBeenCalledWith('leave-123', 'Insufficient leave balance'));
  });
});
