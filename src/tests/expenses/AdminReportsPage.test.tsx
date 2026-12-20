
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminReportsPage from '../../features/expenses/AdminReportsPage';

const { mockGetAdminExpenseReport } = vi.hoisted(() => ({
  mockGetAdminExpenseReport: vi.fn(),
}));

vi.mock('../../features/expenses/adminReportsApi', () => ({
  getAdminExpenseReport: mockGetAdminExpenseReport,
}));

vi.mock('../auth/auth', () => ({
  getAllEmployees: () => [],
}));

// Keep currency output predictable in our tests.
vi.mock('../../features/expenses/currencyFormat', () => ({
  inrAmount: (amount: number) => `₹${amount}`,
}));

// Mock Recharts so we can inspect the data passed to LineChart.
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,

  LineChart: ({ data, children }: any) => (
    <div
      data-testid="monthly-line-chart"
      data-chart-data={JSON.stringify(data)}
    >
      {children}
    </div>
  ),

  Area: () => null,
  CartesianGrid: () => null,
  Line: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const mockReport = {
  totalExpensesInr: 50000,
  pendingApprovalInr: 12000,
  paidThisMonthInr: 8000,

  monthlyTrend: [
    { month: '2026-10', amountInr: 20000 },
    { month: '2026-11', amountInr: 30000 },
  ],

  breakdown: [
    {
      categoryId: 'food',
      categoryName: 'Food',
      expenseCount: 5,
      totalInr: 20000,
      statuses: ['Approved'],
    },
  ],
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AdminReportsPage />
    </QueryClientProvider>,
  );
}

describe('AdminReportsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockGetAdminExpenseReport.mockResolvedValue(mockReport);
  });

  it('should display the correct total expenses', async () => {
    renderPage();

    expect(await screen.findByText('₹50000')).toBeInTheDocument();
  });

  it('should display the correct pending approval amount', async () => {
    renderPage();

    expect(await screen.findByText('₹12000')).toBeInTheDocument();
  });

  it('should display the correct paid this month amount', async () => {
    renderPage();

    expect(await screen.findByText('₹8000')).toBeInTheDocument();
  });

  it('should render the monthly expense trend with correct data', async () => {
    renderPage();

    const chart = await screen.findByTestId('monthly-line-chart');

    const chartData = JSON.parse(
      chart.getAttribute('data-chart-data') ?? '[]',
    );

    expect(chartData).toEqual([
      { month: '2026-10', amountInr: 20000 },
      { month: '2026-11', amountInr: 30000 },
    ]);
  });
});
