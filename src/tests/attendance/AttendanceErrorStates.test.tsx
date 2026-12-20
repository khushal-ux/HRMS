import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AttendanceSummaryCalendar } from '../../features/attendance/components/AttendanceSummaryCalendar';
import { AttendanceSummaryTable } from '../../features/attendance/components/AttendanceSummaryTable';
import { ClockInOutCard } from '../../features/attendance/components/ClockInOutCard';

const { usePartialDayRequests, useCancelPartialDayRequest } = vi.hoisted(() => ({
  usePartialDayRequests: vi.fn(),
  useCancelPartialDayRequest: vi.fn(),
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { employeeId: 'EMP-1001' } }),
}));

vi.mock('../../features/attendance/hooks/useAttendanceQueries', () => ({
  usePartialDayRequests,
  useCancelPartialDayRequest,
}));

describe('attendance query error states', () => {
  it('shows a calendar error instead of the no-attendance empty state', () => {
    render(<AttendanceSummaryCalendar rows={[]} errorMessage="HTTP 503: unavailable" />);

    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503: unavailable');
    expect(screen.queryByText('No attendance recorded yet')).not.toBeInTheDocument();
  });

  it('shows an error in the attendance summary table instead of zero records', () => {
    render(<AttendanceSummaryTable rows={[]} errorMessage="HTTP 503: unavailable" />);

    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503: unavailable');
    expect(screen.queryByText('No attendance records yet.')).not.toBeInTheDocument();
  });

  it('renders a retry action when today status failed to load', async () => {
    const onRetry = vi.fn();
    render(
      <ClockInOutCard
        today={undefined}
        isLoading={false}
        canAct
        busy={false}
        error="HTTP 503: unavailable"
        onRetry={onRetry}
        onClockIn={vi.fn()}
        onClockOut={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503: unavailable');
    screen.getByRole('button', { name: 'Retry' }).click();
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('shows a request-list error instead of an empty-list message', async () => {
    const refetch = vi.fn();
    usePartialDayRequests.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('HTTP 503: unavailable'),
      refetch,
    });
    useCancelPartialDayRequest.mockReturnValue({ mutateAsync: vi.fn() });
    const { default: PartialDayListPage } = await import('../../features/attendance/pages/PartialDayListPage');
    render(<PartialDayListPage />);

    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503: unavailable');
    expect(screen.queryByText('No partial-day requests found.')).not.toBeInTheDocument();
    screen.getByRole('button', { name: 'Retry' }).click();
    expect(refetch).toHaveBeenCalledOnce();
  });
});