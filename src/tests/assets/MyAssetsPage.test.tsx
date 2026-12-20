
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyAssetsPage from '../../features/assets/pages/MyAssetsPage';
import { useMyAssets } from '../../features/assets/useAssets';

const { mockUseMyAssets } = vi.hoisted(() => ({
  mockUseMyAssets: vi.fn(),
}));

vi.mock('../../features/assets/useAssets', () => ({
  useMyAssets: mockUseMyAssets,
}));

vi.mock('../../features/assets/components/AssetDetailsModal', () => ({
  default: ({ asset, onClose }: any) => (
    <div>
      <p>Details: {asset.name}</p>
      <button onClick={onClose}>Close details</button>
    </div>
  ),
}));

const mockAssets = [
  {
    id: 'AST-101',
    name: 'Dell Laptop',
    assetTag: 'LAP-101',
    category: 'Laptop',
    brand: 'Dell',
    model: 'Latitude',
    serialNumber: 'SN101',
    condition: 'Good',
    assignedDate: '2026-11-20',
    warrantyUntil: '2027-11-20',
    status: 'Assigned',
    assignedToEmployeeId: 'EMP-101',
    history: [],
  },
  {
    id: 'AST-102',
    name: 'HP Monitor',
    assetTag: 'MON-102',
    category: 'Monitor',
    brand: 'HP',
    model: 'EliteDisplay',
    serialNumber: 'SN102',
    condition: 'New',
    assignedDate: '2026-11-25',
    warrantyUntil: '2027-11-25',
    status: 'Assigned',
    assignedToEmployeeId: 'EMP-101',
    history: [],
  },
];

function renderPage() {
  return render(<MyAssetsPage />);
}

describe('MyAssetsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockUseMyAssets.mockReturnValue({
      data: mockAssets,
      isLoading: false,
      isError: false,
    });
  });

  it('should display the employee assets', () => {
    renderPage();

    expect(screen.getByText('Dell Laptop')).toBeInTheDocument();
    expect(screen.getByText('HP Monitor')).toBeInTheDocument();
  });

 it('should display the correct number of assigned assets', () => {
  renderPage();

  const summaryLabel = screen.getByText('Assets assigned to you');

  expect(summaryLabel).toBeInTheDocument();
  expect(summaryLabel.nextElementSibling).toHaveTextContent('2');
});
  it('should filter assets using the search field', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Search my assets'), 'Dell');

    expect(screen.getByText('Dell Laptop')).toBeInTheDocument();
    expect(screen.queryByText('HP Monitor')).not.toBeInTheDocument();
  });

  it('should show a message when no assets are assigned', () => {
    mockUseMyAssets.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });

    renderPage();

    expect(
      screen.getByText('No assets assigned to you yet'),
    ).toBeInTheDocument();
  });

  it('should show loading state while assets are being fetched', () => {
    mockUseMyAssets.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });

    renderPage();

    expect(screen.getByText('Loading your assets...')).toBeInTheDocument();
  });

  it('should open asset details when View details is clicked', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getAllByRole('button', { name: 'View details' })[0],
    );

    expect(screen.getByText('Details: Dell Laptop')).toBeInTheDocument();
  });
});
