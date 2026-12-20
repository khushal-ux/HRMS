import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveStatsPage from '../../features/leave/LeaveStatsPage';

const { mockGetLeaveStats } = vi.hoisted(() => ({
  mockGetLeaveStats: vi.fn(),
}));

vi.mock('../../features/leave/leaveApi', () => ({
  getLeaveStats: mockGetLeaveStats,
}));

// The tests check the chart's data-to-segment mapping, not SVG geometry. Mock
// Recharts' layout-dependent drawing while retaining one rendered node per pie item.
vi.mock('recharts', () => ({
  Bar: () => null,
  BarChart: ({ children }: { children?: ReactNode }) => <svg>{children}</svg>,
  CartesianGrid: () => null,
  Cell: () => null,
  Legend: () => null,
  Pie: ({ data }: { data: Array<{ name: string; count: number }> }) => (
    <g>{data.map((point) => <path key={point.name} data-testid="pie-segment" aria-label={point.name} />)}</g>
  ),
  PieChart: ({ children }: { children?: ReactNode }) => <svg data-testid="pie-chart">{children}</svg>,
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

function renderStatsPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <LeaveStatsPage />
    </QueryClientProvider>
  );
}

describe('LeaveStatsPage', () => {
  beforeEach(() => {
    mockGetLeaveStats.mockReset();
  });

  it('renders one pie-chart segment for each leave type statistic', async () => {
    mockGetLeaveStats.mockResolvedValueOnce({
      leaveTypeDistribution: [
        { name: 'Casual Leave', count: 3 },
        { name: 'Sick Leave', count: 2 },
        { name: 'Earned Leave', count: 5 },
      ],
      weeklyLeavePattern: [],
      monthlyLeaveStatistics: [],
    });
    renderStatsPage();

    expect(await screen.findByTestId('pie-chart')).toBeInTheDocument();
    expect(await screen.findAllByTestId('pie-segment')).toHaveLength(3);
  });

  it('shows the empty state when there are no approved leave statistics', async () => {
    mockGetLeaveStats.mockResolvedValueOnce({
      leaveTypeDistribution: [],
      weeklyLeavePattern: [],
      monthlyLeaveStatistics: [],
    });
    renderStatsPage();

    expect(await screen.findByText(/No approved leave statistics available for/)).toBeInTheDocument();
  });
});
