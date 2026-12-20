import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AttendanceSummaryCalendar } from '../../features/attendance/components/AttendanceSummaryCalendar';

// Freeze "today" but keep the real addDaysISO / parseISODate.
// Paths are relative to this test file.
vi.mock('../../utils/date', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/date')>()),
  todayISO: () => '2026-12-02',
}));

// The 30-day window ends today: 3 Nov 2026 -> 2 Dec 2026.
const row = (log_date: string, status: string) => ({ log_date, status }) as any;

const rows = [
  row('2026-12-02', 'PRESENT'),
  row('2026-12-01', 'WFH'),
  row('2026-11-30', 'ABSENT'),
  row('2026-11-29', 'WEEKEND'),
  row('2026-11-28', 'PARTIAL'),
  row('2026-11-27', 'ON_LEAVE'),
  row('2026-11-26', 'HOLIDAY'),
];

// The grid has no test ids/roles, so we locate it by its layout class.
const getGrid = (c: HTMLElement) => c.querySelector('div.grid') as HTMLElement;
const getCells = (c: HTMLElement) => Array.from(getGrid(c).children) as HTMLElement[];
const cellFor = (c: HTMLElement, day: number, mon: string) =>
  getCells(c).find((el) => new RegExp(`^${day}\\s*${mon}`).test(el.textContent ?? ''))!;

describe('AttendanceSummaryCalendar', () => {
  describe('layout', () => {
    it('renders the heading and subtitle', () => {
      render(<AttendanceSummaryCalendar rows={rows} />);
      expect(screen.getByRole('heading', { name: 'Last 30 days' })).toBeInTheDocument();
      expect(screen.getByText('Status for each day')).toBeInTheDocument();
    });

    it('renders 30 cells', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);
      expect(getCells(container)).toHaveLength(30);
    });

    it('covers the 30 days ending today, oldest first', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);
      const cells = getCells(container);

      expect(cells[0]).toHaveTextContent(/^3\s*Nov/);
      expect(cells[29]).toHaveTextContent(/^2\s*Dec/);
    });

    it('shows "—" for days with no record', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);
      expect(cellFor(container, 3, 'Nov')).toHaveTextContent('—');
    });

    it("highlights today's cell with a ring and no other cell", () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);

      // todayISO is mocked to 2026-12-02
      expect(cellFor(container, 2, 'Dec')).toHaveClass('ring-2', 'ring-blue-500');
      expect(cellFor(container, 1, 'Dec')).not.toHaveClass('ring-2');
      expect(getCells(container).filter((c) => c.classList.contains('ring-2'))).toHaveLength(1);
    });
  });

  describe('status colour AND text', () => {
    // [status, label, day, month, cell class, badge class]
    it.each([
      ['PRESENT', 'Present', 2, 'Dec', 'bg-emerald-50/60', 'bg-emerald-100'],
      ['WFH', 'WFH', 1, 'Dec', 'bg-blue-50/60', 'bg-blue-100'],
      ['ABSENT', 'Absent', 30, 'Nov', 'bg-rose-50/60', 'bg-rose-100'],
      ['WEEKEND', 'Weekend', 29, 'Nov', 'bg-slate-50', 'bg-slate-200'],
      ['PARTIAL', 'Partial', 28, 'Nov', 'bg-amber-50/60', 'bg-amber-100'],
      ['ON_LEAVE', 'Leave', 27, 'Nov', 'bg-orange-50/60', 'bg-orange-100'],
      ['HOLIDAY', 'Holiday', 26, 'Nov', 'bg-purple-50/60', 'bg-purple-100'],
    ])('%s cell has its colour class and a text label "%s"', (_s, label, day, mon, cellClass, badgeClass) => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);
      const cell = cellFor(container, day as number, mon as string);

      expect(cell).toHaveClass(cellClass as string);
      const badge = Array.from(cell.querySelectorAll('span')).find((s) => s.textContent === label);
      expect(badge).toBeDefined(); // text fallback, not colour only
      expect(badge).toHaveClass(badgeClass as string);
    });
  });

  describe('loading, error and empty states', () => {
    it('shows 30 skeleton cells with aria-busy while loading', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} isLoading />);
      const grid = getGrid(container);

      expect(grid).toHaveAttribute('aria-busy', 'true');
      expect(grid.children).toHaveLength(30);
      expect(screen.queryByText('Present')).not.toBeInTheDocument();
    });

    it('shows the error message and calls onRetry', async () => {
      const user = userEvent.setup();
      const onRetry = vi.fn();
      render(<AttendanceSummaryCalendar rows={rows} errorMessage="Failed to load" onRetry={onRetry} />);

      expect(screen.getByRole('alert')).toHaveTextContent('Failed to load');
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledOnce();
    });

    it('shows the empty state when there are no rows', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={[]} />);

      expect(screen.getByText('No attendance recorded yet')).toBeInTheDocument();
      expect(screen.getByText('Clock in to start building your history.')).toBeInTheDocument();
      expect(container.querySelector('div.grid')).not.toBeInTheDocument();
    });

    it('defaults to the empty state when no props are passed', () => {
      render(<AttendanceSummaryCalendar />);
      expect(screen.getByText('No attendance recorded yet')).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('every calendar cell has an aria-label describing its status', () => {
      const { container } = render(<AttendanceSummaryCalendar rows={rows} />);

      getCells(container).forEach((cell) => expect(cell).toHaveAttribute('aria-label'));
      expect(cellFor(container, 2, 'Dec')).toHaveAttribute(
        'aria-label',
        expect.stringMatching(/2026-12-02 · Present/),
      );
      expect(cellFor(container, 3, 'Nov')).toHaveAttribute(
        'aria-label',
        expect.stringMatching(/2026-11-03 · No record/),
      );
    });
  });
});