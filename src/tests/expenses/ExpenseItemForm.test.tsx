
import { render, screen, waitFor , fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExpenseItemForm from '../../features/expenses/ExpenseItemForm';
import { useExpenseCategories } from '../../features/expenses/useExpenses';


// Mock the category hook
vi.mock('../../features/expenses/useExpenses', () => ({
  useExpenseCategories: vi.fn(),
}));

const mockUseExpenseCategories = vi.mocked(useExpenseCategories);

const mockOnSubmit = vi.fn();

function renderForm() {
  return render(<ExpenseItemForm onSubmit={mockOnSubmit} />);
}
screen.debug();
async function fillValidINRForm() {
  renderForm();

  const user = userEvent.setup();

  await user.selectOptions(screen.getByLabelText('Category'), 'food');
  await user.type(screen.getByLabelText('Expense title'), 'Team lunch');

  fireEvent.change(screen.getByLabelText('Expense date'), {
    target: { value: '2026-12-01' },
  });

  await user.type(screen.getByLabelText('Amount'), '500');

  return user;
}

describe('ExpenseItemForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockUseExpenseCategories.mockReturnValue({
      data: [
        { id: 'food', name: 'Food' },
        { id: 'travel', name: 'Travel' },
      ],
      isError: false,
    } as ReturnType<typeof useExpenseCategories>);
  });

  it('should reject amount equal to zero', async () => {
    const user = await fillValidINRForm();

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '0');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(await screen.findByText('Amount must be greater than zero')).toBeInTheDocument();
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should reject a negative amount', async () => {
    const user = await fillValidINRForm();

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '-100');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(await screen.findByText('Amount must be greater than zero')).toBeInTheDocument();
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should hide exchange rate for INR', () => {
    renderForm();

    expect(screen.queryByLabelText('Exchange rate (to INR)')).not.toBeInTheDocument();
  });

  it('should show exchange rate when USD is selected', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(screen.getByLabelText('Currency'), 'USD');

    expect(screen.getByLabelText('Exchange rate (to INR)')).toBeInTheDocument();
  });

  it('should require exchange rate for USD', async () => {
    const user = await fillValidINRForm();

    await user.selectOptions(screen.getByLabelText('Currency'), 'USD');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(
      await screen.findByText(
        'A valid exchange rate greater than zero is required for foreign currencies',
      ),
    ).toBeInTheDocument();

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should submit valid INR expense data', async () => {
    const user = await fillValidINRForm();

    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mockOnSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'food',
        title: 'Team lunch',
        currency: 'INR',
        amount: 500,
      }),
    );
  });

  it('should submit valid USD expense data with exchange rate', async () => {
    const user = await fillValidINRForm();

    await user.selectOptions(screen.getByLabelText('Currency'), 'USD');
    await user.type(screen.getByLabelText('Exchange rate (to INR)'), '83');

    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mockOnSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'food',
        title: 'Team lunch',
        currency: 'USD',
        amount: 500,
        exchangeRate: 83,
      }),
    );
  });
});
