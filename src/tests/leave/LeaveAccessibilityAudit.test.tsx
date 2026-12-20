import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import LeaveApprovalCard from '../../features/leave/LeaveApprovalCard';
import LeaveStatusBadge from '../../features/leave/LeaveStatusBadge';

const request = {
  id: 'LEAVE-ACCESSIBILITY-1',
  employeeId: 'EMP-TEAM-MEMBER',
  employeeName: 'Asha TeamMember',
  leaveTypeId: 'LT001',
  startDate: '2026-12-10',
  endDate: '2026-12-10',
  reason: 'Family event',
  status: 'PENDING_RM' as const,
  approvalStage: 'RM' as const,
};

describe('Leave accessibility audit', () => {
  it('lets reviewers approve with Enter and open rejection with Space', async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn().mockResolvedValue(undefined);
    const onReject = vi.fn().mockResolvedValue(undefined);
    render(<table><tbody><LeaveApprovalCard request={request} leaveTypeName="Casual Leave" onApprove={onApprove} onReject={onReject} /></tbody></table>);

    const approveButton = screen.getByRole('button', { name: 'Approve' });
    const rejectButton = screen.getByRole('button', { name: 'Reject' });
    await user.tab();
    expect(approveButton).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onApprove).toHaveBeenCalledTimes(1);

    await user.tab();
    expect(rejectButton).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByLabelText('Rejection reason')).toBeInTheDocument();
  });

  it('marks the rejection reason textarea as required for assistive technology', async () => {
    const user = userEvent.setup();
    render(<table><tbody><LeaveApprovalCard request={request} leaveTypeName="Casual Leave" onApprove={vi.fn()} onReject={vi.fn()} /></tbody></table>);

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByLabelText('Rejection reason')).toHaveAttribute('aria-required', 'true');
  });

  it('provides a descriptive accessible label for leave status badges', () => {
    render(<LeaveStatusBadge status="PENDING_RM" />);

    const badge = screen.getByText('Pending RM');
    const accessibleLabel = badge.getAttribute('aria-label');
    expect(accessibleLabel).toBeTruthy();
    expect(accessibleLabel).toMatch(/pending rm/i);
  });
});
