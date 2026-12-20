import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import LeaveHistoryTable from '../../features/leave/LeaveHistoryTable';
import { formatDisplayDate } from '../../utils/date';
import { workingDays } from '../../features/leave/leaveStore';
import type { LeaveApplication, LeaveType } from '../../features/leave/types';

const types: LeaveType[] = [{ id: 'AL', name: 'Annual Leave' }, { id: 'SL', name: 'Sick Leave' }];
const records: LeaveApplication[] = [
  { id: 'leave-pending', leaveTypeId: 'AL', startDate: '2026-12-07', endDate: '2026-12-08', reason: 'Family event', status: 'PENDING_RM', currentApproverId: null, createdAt: '2026-12-01T10:00:00.000Z' },
  { id: 'leave-approved', leaveTypeId: 'SL', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'Appointment', status: 'APPROVED', halfDay: true, createdAt: '2026-12-02T10:00:00.000Z' },
];

describe('LeaveHistoryTable', () => {
  it('renders leave type, dates, working days, status, applied timestamp, and selects the correct request', () => {
    const onSelect = vi.fn();
    render(<LeaveHistoryTable records={records} leaveTypes={types} isLoading={false} onSelect={onSelect} />);
    const pendingRow = screen.getByRole('button', { name: 'View leave request leave-pending' });
    expect(pendingRow).toHaveTextContent('Annual Leave');
    expect(pendingRow).toHaveTextContent(formatDisplayDate(records[0].startDate));
    expect(pendingRow).toHaveTextContent(formatDisplayDate(records[0].endDate));
    expect(pendingRow).toHaveTextContent(String(workingDays(records[0])));
    expect(pendingRow).toHaveTextContent('Pending RM');
    expect(pendingRow).toHaveTextContent('Submitted · Waiting for');

    const approvedRow = screen.getByRole('button', { name: 'View leave request leave-approved' });
    expect(approvedRow).toHaveTextContent('Sick Leave');
    expect(approvedRow).toHaveTextContent('0.5');
    expect(approvedRow).toHaveTextContent('Approved');
    expect(approvedRow).toHaveTextContent('Fully approved');
    const applied = new Date(records[1].createdAt!).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    expect(approvedRow).toHaveTextContent(applied);

    fireEvent.click(approvedRow);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(records[1]);
  });

  it('renders loading skeleton rows without rendering application records', () => {
    render(<LeaveHistoryTable records={records} leaveTypes={types} isLoading onSelect={vi.fn()} />);
    const loadingGroup = screen.getByRole('rowgroup', { name: 'Loading leave history' });
    expect(within(loadingGroup).getAllByRole('row')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /View leave request/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Annual Leave')).not.toBeInTheDocument();
  });

  it('renders an empty message and no application rows when there are no records', () => {
    render(<LeaveHistoryTable records={[]} leaveTypes={types} isLoading={false} onSelect={vi.fn()} />);
    expect(screen.getByText('No leave applications match these filters.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View leave request/ })).not.toBeInTheDocument();
  });
});
