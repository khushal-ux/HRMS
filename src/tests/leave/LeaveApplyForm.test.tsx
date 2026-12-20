import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveApplyForm from '../../features/leave/LeaveApplyForm';
import type { LeaveApplicationInput } from '../../features/leave/types';
import { addDaysISO, todayISO } from '../../utils/date';

const mocks = vi.hoisted(() => ({ employmentType: 'Full-time' }));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { employmentType: mocks.employmentType } }),
}));

vi.mock('../../features/leave/useLeave', () => ({
  useLeaveTypes: () => ({
    data: [
      { id: 'CL', name: 'Casual Leave' },
      { id: 'SL', name: 'Sick Leave' },
      { id: 'EL', name: 'Earned Leave' },
    ],
    isLoading: false,
    isError: false,
  }),
}));

const weekdayAfter = (days: number) => {
  let date = addDaysISO(todayISO(), days);
  while ([0, 6].includes(new Date(`${date}T12:00:00`).getDay())) {
    date = addDaysISO(date, 1);
  }
  return date;
};

function fillDates(startDate: string, endDate = startDate) {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: startDate } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: endDate } });
}

describe('LeaveApplyForm', () => {
  let onSubmit: ReturnType<typeof createSubmitMock>;

  beforeEach(() => {
    mocks.employmentType = 'Full-time';
    onSubmit = createSubmitMock();
  });

  it('shows an inline error when the requested leave exceeds the available balance', async () => {
    const user = userEvent.setup();
    onSubmit.mockRejectedValueOnce(new Error('Insufficient Earned Leave balance: only 1 day remains.'));
    render(<LeaveApplyForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('Leave type'), 'EL');
    fillDates(weekdayAfter(10), weekdayAfter(11));
    await user.type(screen.getByLabelText('Reason'), 'Family commitment');
    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/insufficient.*balance/i);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows an advance-notice banner when Earned Leave is rejected as short notice', async () => {
    const user = userEvent.setup();
    onSubmit.mockRejectedValueOnce(new Error('Advance notice is required for short-notice Earned Leave.'));
    render(<LeaveApplyForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('Leave type'), 'EL');
    fillDates(weekdayAfter(1));
    await user.type(screen.getByLabelText('Reason'), 'Urgent personal matter');
    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/advance notice.*short-notice.*earned leave/i);
  });

  it('disables leave types other than Sick Leave for employees on probation', () => {
    mocks.employmentType = 'Probation';
    render(<LeaveApplyForm onSubmit={onSubmit} />);

    expect(screen.getByRole('option', { name: 'Sick Leave' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'Casual Leave' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Earned Leave' })).toBeDisabled();
  });

  it('submits the expected payload for a full-day leave request', async () => {
    const user = userEvent.setup();
    const startDate = weekdayAfter(10);
    const endDate = weekdayAfter(11);
    render(<LeaveApplyForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('Leave type'), 'CL');
    fillDates(startDate, endDate);
    await user.type(screen.getByLabelText('Reason'), 'Family commitment');
    await user.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(onSubmit).toHaveBeenCalledWith({
      leaveTypeId: 'CL',
      startDate,
      endDate,
      reason: 'Family commitment',
    });
  });
});

function createSubmitMock() {
  return vi.fn<(values: LeaveApplicationInput) => Promise<unknown>>().mockResolvedValue(undefined);
}
