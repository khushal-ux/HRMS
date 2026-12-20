
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReturnAssetModal from '../../features/assets/components/ReturnAssetModal';

const mockOnConfirm = vi.fn();
const mockOnClose = vi.fn();

const mockAsset = {
  id: 'AST-101',
  name: 'Dell Laptop',
  assetTag: 'LAP-101',
  category: 'Laptop',
  brand: 'Dell',
  model: 'Latitude',
  serialNumber: 'SN101',
  condition: 'Good',
  status: 'Assigned',
  assignedToEmployeeId: 'EMP-101',
  assignedDate: '2026-11-20',
  warrantyUntil: '2027-11-20',
  history: [],
} as any;

function renderModal() {
  return render(
    <ReturnAssetModal
      asset={mockAsset}
      holderName="John Doe"
      onConfirm={mockOnConfirm}
      onClose={mockOnClose}
    />,
  );
}

describe('ReturnAssetModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOnConfirm.mockResolvedValue(undefined);
  });

it('should display asset and holder information', () => {
  renderModal();

  expect(
    screen.getByText(/Dell Laptop/)
  ).toBeInTheDocument();

  expect(
    screen.getByText(/LAP-101/)
  ).toBeInTheDocument();

  expect(
    screen.getByText(/John Doe/)
  ).toBeInTheDocument();
});

  it('should display available return statuses', () => {
    renderModal();

    const statusSelect = screen.getByLabelText('Status after return');

    expect(statusSelect).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Available' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Under Repair' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Retired' })).toBeInTheDocument();
  });

  it('should call onConfirm with selected status', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.selectOptions(
      screen.getByLabelText('Status after return'),
      'Under Repair',
    );

    await user.click(screen.getByRole('button', { name: 'Confirm return' }));

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalledWith('Under Repair');
    });
  });

  it('should call onClose when Cancel is clicked', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('should display an error if return fails', async () => {
    const user = userEvent.setup();

    mockOnConfirm.mockRejectedValue(new Error('Return failed'));

    renderModal();

    await user.click(screen.getByRole('button', { name: 'Confirm return' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Return failed');
  });
});
