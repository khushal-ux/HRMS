import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClaimCreationFlow } from '../../features/expenses/ExpenseClaims';
import type { Expense } from '../../features/expenses/types';
import { useExpenses } from '../../features/expenses/useExpenses';
import { createClaim } from '../../features/expenses/claimsApi';
import { createTestQueryClient, withQueryClient } from '../testUtils';

vi.mock('../../features/expenses/useExpenses', () => ({ useExpenses: vi.fn() }));
const { createClaimMock } = vi.hoisted(() => ({ createClaimMock: vi.fn() }));
vi.mock('../../features/expenses/claimsApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../features/expenses/claimsApi')>(),
  createClaim: createClaimMock,
}));

const expense = (id: string, title: string, amount: number, currency: Expense['currency'] = 'INR', exchangeRate?: number, status: Expense['status'] = 'Draft'): Expense => ({
  id, title, amount, currency, exchangeRate, categoryId: 'travel', expenseDate: '2026-12-01', status,
});

const draftExpenses = [
  expense('expense-1', 'Taxi', 100),
  expense('expense-2', 'Hotel', 10, 'USD', 83.5),
  expense('expense-3', 'Meal', 200),
];

function setup(data: Expense[]) {
  const client = createTestQueryClient();
  const refetch = vi.fn().mockResolvedValue(undefined);
  vi.mocked(useExpenses).mockReturnValue({ data, refetch, isLoading: false, isError: false } as never);
  const onCreated = vi.fn();
  render(withQueryClient(client, <ClaimCreationFlow onCreated={onCreated} />));
  return { client, onCreated, refetch };
}

describe('ClaimCreationFlow', () => {
  beforeEach(() => {
    createClaimMock.mockReset();
    createClaimMock.mockResolvedValue({ id: 'claim-new' });
  });

  it('only renders selectable rows for DRAFT expenses', () => {
    setup([
      ...draftExpenses.slice(0, 1),
      expense('approved', 'Approved expense', 300, 'INR', undefined, 'Approved'),
      expense('pending', 'Pending expense', 400, 'INR', undefined, 'Pending'),
      expense('rejected', 'Rejected expense', 500, 'INR', undefined, 'Rejected'),
    ]);

    const taxiRow = screen.getByRole('row', { name: /Taxi/ });
    expect(within(taxiRow).getByRole('checkbox', { name: 'Select Taxi' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Select Approved expense' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Select Pending expense' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Select Rejected expense' })).not.toBeInTheDocument();
  });

  it('updates the INR running total and selected count after every selection change', async () => {
    const user = userEvent.setup();
    setup(draftExpenses);
    expect(screen.getByText(/Selected total:/).parentElement).toHaveTextContent('₹0');
    expect(screen.getByText(/Selected total:/)).toHaveTextContent('0 items');

    await user.click(screen.getByRole('checkbox', { name: 'Select Taxi' }));
    expect(screen.getByText(/Selected total:/).parentElement).toHaveTextContent('₹100');
    expect(screen.getByText(/Selected total:/)).toHaveTextContent('1 item');

    await user.click(screen.getByRole('checkbox', { name: 'Select Hotel' }));
    expect(screen.getByText(/Selected total:/).parentElement).toHaveTextContent('₹935');
    expect(screen.getByText(/Selected total:/)).toHaveTextContent('2 items');

    await user.click(screen.getByRole('checkbox', { name: 'Select Taxi' }));
    expect(screen.getByText(/Selected total:/).parentElement).toHaveTextContent('₹835');
    expect(screen.getByText(/Selected total:/)).toHaveTextContent('1 item');
  });

  it('submits the exact selected expense IDs, blocks empty and duplicate submissions, clears after success, and preserves selection on failure', async () => {
    const user = userEvent.setup();
    setup(draftExpenses);
    const submit = screen.getByRole('button', { name: /Create claim/ });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Select Taxi' }));
    await user.click(screen.getByRole('checkbox', { name: 'Select Hotel' }));
    expect(createClaim).not.toHaveBeenCalled();

    let finish!: (value: { id: string }) => void;
    createClaimMock.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    await user.click(submit);
    expect(createClaim).toHaveBeenNthCalledWith(1, ['expense-1', 'expense-2'], expect.anything());
    expect(submit).toBeDisabled();
    expect(screen.getByRole('button', { name: /Creating/ })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Select Meal' }));
    expect(createClaim).toHaveBeenCalledTimes(1);

    finish({ id: 'claim-new' });
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Select Taxi' })).not.toBeChecked());
    expect(screen.getByText(/Selected total:/).parentElement).toHaveTextContent('₹0');

    await user.click(screen.getByRole('checkbox', { name: 'Select Taxi' }));
    createClaimMock.mockRejectedValueOnce(new Error('Claim service unavailable'));
    await user.click(screen.getByRole('button', { name: /Create claim/ }));
    await waitFor(() => expect(createClaim).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('checkbox', { name: 'Select Taxi' })).toBeChecked();
  });
});
