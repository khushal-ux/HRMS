import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PartialDayRequestForm } from '../../features/attendance/components/PartialDayRequestForm';
import { RegularizationBalanceCard } from '../../features/attendance/components/RegularizationBalanceCard';
import { RegularizationRequestForm } from '../../features/attendance/components/RegularizationRequestForm';
import { filterRegularizationApprovals } from '../../features/attendance/utils/attendanceSelectors';
import { getAttendanceErrorMessage } from '../../features/attendance/utils/attendanceErrors';
import { ApiError } from '../../utils/apiError';
import { todayISO } from '../../utils/date';
import type { RegularizationBalance, TeamRegularizationRequest } from '../../features/attendance/types/attendance.types';

const { useRegularizationBalance } = vi.hoisted(() => ({
  useRegularizationBalance: vi.fn(),
}));

vi.mock('../../features/attendance/hooks/useAttendanceQueries', () => ({
  useRegularizationBalance,
}));

const balance: RegularizationBalance = {
  month: '2026-12',
  quota: 2,
  TYPE_A: { used: 1 },
  TYPE_B: { used: 0 },
};

function fillPartialDayForm(reason: string) {
  fireEvent.change(screen.getByLabelText('Request Date'), { target: { value: todayISO() } });
  fireEvent.change(screen.getByLabelText('Absence Type'), { target: { value: 'EARLY_DEPARTURE' } });
  fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '16:00' } });
  fireEvent.change(screen.getByLabelText('End Time'), { target: { value: '18:00' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: reason } });
}

describe('PartialDayRequestForm', () => {
  it('renders all request fields', () => {
    render(<PartialDayRequestForm onSubmit={vi.fn()} />);

    expect(screen.getByLabelText('Request Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Absence Type')).toBeInTheDocument();
    expect(screen.getByLabelText('Start Time')).toBeInTheDocument();
    expect(screen.getByLabelText('End Time')).toBeInTheDocument();
    expect(screen.getByLabelText('Reason')).toBeInTheDocument();
    expect(screen.getByLabelText('Request Date')).toHaveAttribute('min', todayISO());
  });

  it('rejects an empty reason', async () => {
    const user = userEvent.setup();
    render(<PartialDayRequestForm onSubmit={vi.fn()} />);
    fillPartialDayForm('');

    await user.click(screen.getByRole('button', { name: 'Submit Partial-Day Request' }));

    expect(await screen.findByText('Reason must be at least 10 characters')).toBeInTheDocument();
  });

  it('shows a minimum-length error when the reason has fewer than 10 characters', async () => {
    const user = userEvent.setup();
    render(<PartialDayRequestForm onSubmit={vi.fn()} />);
    fillPartialDayForm('Too short');

    await user.click(screen.getByRole('button', { name: 'Submit Partial-Day Request' }));

    expect(await screen.findByText('Reason must be at least 10 characters')).toBeInTheDocument();
  });

  it('submits the valid partial-day payload shape', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PartialDayRequestForm onSubmit={onSubmit} />);
    const reason = 'I need to leave early for a scheduled appointment.';
    fillPartialDayForm(reason);

    await user.click(screen.getByRole('button', { name: 'Submit Partial-Day Request' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      request_date: todayISO(),
      absence_type: 'EARLY_DEPARTURE',
      start_time: '16:00',
      end_time: '18:00',
      reason,
    }));
  });
});

describe('Regularization quota', () => {
  beforeEach(() => {
    useRegularizationBalance.mockReturnValue({ data: balance, isLoading: false, isError: false });
  });

  it('shows the used count and a red full meter at quota', () => {
    useRegularizationBalance.mockReturnValue({
      data: { ...balance, TYPE_A: { used: 2 } },
      isLoading: false,
      isError: false,
    });
    render(<RegularizationBalanceCard employeeId="EMP-1001" />);

    expect(screen.getByText('2 / 2 used')).toBeInTheDocument();
    expect(screen.getByText('Monthly quota reached')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'With times regularizations used' }).firstChild).toHaveClass('bg-rose-500');
  });

  it('shows one used request against the monthly quota', () => {
    render(<RegularizationBalanceCard employeeId="EMP-1001" />);

    expect(screen.getByText('1 / 2 used')).toBeInTheDocument();
  });

  it('disables submission when the selected request type has reached quota', () => {
    useRegularizationBalance.mockReturnValue({
      data: { ...balance, TYPE_A: { used: 2 } },
      isLoading: false,
      isError: false,
    });
    render(<RegularizationRequestForm employeeId="EMP-1001" onSubmit={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Submit Regularization' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit Regularization' })).toHaveAttribute('title', 'Monthly quota reached');
  });

  it('loads quota for the selected request month and employee', () => {
    render(<RegularizationRequestForm employeeId="EMP-1001" onSubmit={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Request Date'), { target: { value: '2025-03-15' } });

    expect(useRegularizationBalance).toHaveBeenLastCalledWith('EMP-1001', '2025-03');
  });
});

describe('attendance API errors', () => {
  it('includes the HTTP status code in the displayed message', () => {
    expect(getAttendanceErrorMessage(new ApiError('Monthly quota reached.', 422))).toBe('HTTP 422: Monthly quota reached.');
  });
});

describe('regularization approval filtering', () => {
  const requests = [
    { id: 'rm-pending', my_step: 'RM', overall_status: 'PENDING_RM' },
    { id: 'rm-awaiting-dlm', my_step: 'RM', overall_status: 'PENDING_DLM' },
    { id: 'dlm-pending', my_step: 'DLM', overall_status: 'PENDING_DLM' },
    { id: 'resolved', my_step: 'RM', overall_status: 'APPROVED' },
  ] as TeamRegularizationRequest[];

  it('shows only requests for the approver stage and keeps the RM handoff visible', () => {
    expect(filterRegularizationApprovals(requests, false).map((request) => request.id)).toEqual([
      'rm-pending',
      'rm-awaiting-dlm',
      'dlm-pending',
    ]);
  });

  it('keeps organization-wide rows for HR and Admin views', () => {
    expect(filterRegularizationApprovals(requests, true)).toEqual(requests);
  });
});