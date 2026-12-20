import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayStatusBanner } from '../../features/attendance/components/TodayStatusBanner';

// Mock paths are resolved relative to this test file.
const h = vi.hoisted(() => ({ useTodayStatus: vi.fn() }));

vi.mock('../../features/attendance/hooks/useAttendanceQueries', () => ({
  useTodayStatus: (...args: unknown[]) => h.useTodayStatus(...args),
}));
vi.mock('../../utils/date', () => ({
  formatTime: (iso: string) => `T(${iso})`,
}));

const IN = '2026-12-02T09:05:00';
const OUT = '2026-12-02T18:10:00';

const today = (over: Record<string, unknown> = {}) => ({
  date: '2026-12-02',
  dayType: 'WORKDAY',
  holidayName: null,
  record: null,
  ...over,
});

const mockStatus = (state: Record<string, unknown>) =>
  h.useTodayStatus.mockReturnValue({ data: undefined, isLoading: false, isError: false, ...state });

beforeEach(() => {
  h.useTodayStatus.mockReset();
});

describe('TodayStatusBanner', () => {
  it('requests the status for the given employee', () => {
    mockStatus({ data: today() });
    render(<TodayStatusBanner employeeId="EMP001" />);
    expect(h.useTodayStatus).toHaveBeenCalledWith('EMP001');
  });

  it('shows the date', () => {
    mockStatus({ data: today() });
    render(<TodayStatusBanner employeeId="EMP001" />);
    expect(screen.getByText('Today · 2026-12-02')).toBeInTheDocument();
  });

  describe('all 7 status variants', () => {
    it.each([
      ['not clocked in', today(), 'Not clocked in yet'],
      ['working (office)', today({ record: { clock_in: IN, clock_out: null, status: 'PRESENT' } }), 'Working'],
      ['working from home', today({ record: { clock_in: IN, clock_out: null, status: 'WFH' } }), 'Working from home'],
      ['day completed', today({ record: { clock_in: IN, clock_out: OUT, status: 'PRESENT' } }), 'Day completed'],
      ['weekend', today({ dayType: 'WEEKEND' }), 'Weekend'],
      ['holiday', today({ dayType: 'HOLIDAY' }), 'Holiday'],
      ['on leave', today({ dayType: 'ON_LEAVE' }), 'On approved leave'],
    ])('%s -> "%s"', (_name, data, expected) => {
      mockStatus({ data });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByText(expected as string)).toBeInTheDocument();
    });

    it('includes the holiday name when there is one', () => {
      mockStatus({ data: today({ dayType: 'HOLIDAY', holidayName: 'Diwali' }) });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByText('Holiday · Diwali')).toBeInTheDocument();
    });

    it('day type wins over the punch record (weekend with a record still says Weekend)', () => {
      mockStatus({ data: today({ dayType: 'WEEKEND', record: { clock_in: IN, clock_out: null, status: 'PRESENT' } }) });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByText('Weekend')).toBeInTheDocument();
      expect(screen.queryByText('Working')).not.toBeInTheDocument();
    });
  });

  describe('punch times', () => {
    it('shows "–:–" for both punches when nothing is recorded', () => {
      mockStatus({ data: today() });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getAllByText('–:–')).toHaveLength(2);
    });

    it('shows the clock-in time and "–:–" for a missing clock-out', () => {
      mockStatus({ data: today({ record: { clock_in: IN, clock_out: null, status: 'PRESENT' } }) });
      render(<TodayStatusBanner employeeId="EMP001" />);

      expect(screen.getByText(`T(${IN})`)).toBeInTheDocument();
      expect(screen.getAllByText('–:–')).toHaveLength(1);
    });

    it('shows both times once clocked out', () => {
      mockStatus({ data: today({ record: { clock_in: IN, clock_out: OUT, status: 'PRESENT' } }) });
      render(<TodayStatusBanner employeeId="EMP001" />);

      expect(screen.getByText(`T(${IN})`)).toBeInTheDocument();
      expect(screen.getByText(`T(${OUT})`)).toBeInTheDocument();
      expect(screen.queryByText('–:–')).not.toBeInTheDocument();
    });
  });

  describe('loading and error states', () => {
    it('shows a skeleton while loading', () => {
      mockStatus({ isLoading: true });
      const { container } = render(<TodayStatusBanner employeeId="EMP001" />);

      expect(container.firstChild).toHaveClass('animate-pulse');
      expect(screen.queryByText(/clock in/i)).not.toBeInTheDocument();
    });

    it('shows an alert when the query fails', () => {
      mockStatus({ isError: true });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByRole('alert')).toHaveTextContent("Could not load today's status.");
    });

    it('shows the alert when there is no data and no error flag', () => {
      mockStatus({ data: undefined });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  describe('accessibility audit', () => {
    it('the banner is labelled "Today\'s status"', () => {
      mockStatus({ data: today() });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByLabelText("Today's status")).toBeInTheDocument();
    });

    it('the status is conveyed as text (not colour only) in every variant', () => {
      const variants = [
        today(),
        today({ dayType: 'WEEKEND' }),
        today({ dayType: 'HOLIDAY' }),
        today({ dayType: 'ON_LEAVE' }),
        today({ record: { clock_in: IN, clock_out: null, status: 'WFH' } }),
        today({ record: { clock_in: IN, clock_out: OUT, status: 'PRESENT' } }),
      ];

      variants.forEach((data) => {
        mockStatus({ data });
        const { container, unmount } = render(<TodayStatusBanner employeeId="EMP001" />);
        const statusLine = container.querySelector('p.text-sm');

        expect(statusLine?.textContent?.trim()).toBeTruthy();
        unmount();
      });
    });

    it('the error state uses role="alert" so screen readers announce it', () => {
      mockStatus({ isError: true });
      render(<TodayStatusBanner employeeId="EMP001" />);
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
});