import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import PaymentModal from '../../features/expenses/PaymentModal';
import FinanceApprovalPage from '../../features/approvals/FinanceApprovalPage';
import type { ExpenseClaim } from '../../features/expenses/claimsApi';
import { createTestQueryClient } from '../testUtils';

const mocks = vi.hoisted(() => ({
  payClaim: vi.fn(),
  getFinanceApprovalClaims: vi.fn(),
  decideFinanceClaim: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('../../features/expenses/claimsApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../features/expenses/claimsApi')>(),
  payClaim: mocks.payClaim,
  getFinanceApprovalClaims: mocks.getFinanceApprovalClaims,
  decideFinanceClaim: mocks.decideFinanceClaim,
}));
vi.mock('react-hot-toast', () => ({ default: { success: mocks.toastSuccess, error: mocks.toastError } }));

const claim: ExpenseClaim = { id: 'claim-123', reference: 'CLM-123', totalAmount: 1250, status: 'APPROVED', rm_status: 'APPROVED', finance_status: 'APPROVED' };
const pendingClaim: ExpenseClaim = { id: 'claim-pending', reference: 'CLM-PENDING', status: 'PENDING', rm_status: 'APPROVED', finance_status: 'PENDING' };
function renderModal(client = createTestQueryClient(), onClose = vi.fn()) {
  render(<QueryClientProvider client={client}><PaymentModal claim={claim} onClose={onClose} /></QueryClientProvider>);
  return { client, onClose };
}

describe('PaymentModal', () => {
  beforeEach(() => {
    mocks.payClaim.mockReset().mockResolvedValue({ ...claim, status: 'PAID' });
    mocks.getFinanceApprovalClaims.mockReset();
    mocks.decideFinanceClaim.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it('starts with empty fields and a disabled submit button', () => {
    renderModal();
    expect(screen.getByLabelText('Payment date')).toHaveValue('');
    expect(screen.getByLabelText('Payment reference')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeDisabled();
  });

  it('requires the payment date', async () => {
    const user = userEvent.setup();
    renderModal();
    await user.type(screen.getByLabelText('Payment reference'), 'PAY-100');
    expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeDisabled();
  });

  it('requires a non-whitespace payment reference', async () => {
    const user = userEvent.setup();
    renderModal();
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-12-02' } });
    expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeDisabled();
    await user.type(screen.getByLabelText('Payment reference'), '   ');
    expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeDisabled();
  });

  it('enables submission when both fields are valid and calls the payment API with the exact values', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const client = createTestQueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    renderModal(client, onClose);
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-12-02' } });
    await user.type(screen.getByLabelText('Payment reference'), 'PAY-REF-1001');
    const submit = screen.getByRole('button', { name: 'Mark as paid' });
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() => expect(mocks.payClaim).toHaveBeenCalledWith('claim-123', { paymentDate: '2026-12-02', paymentReference: 'PAY-REF-1001' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expense-claims'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['finance-claims'] });
  });

  it('shows a pending state and prevents duplicate payment while the request is pending', async () => {
    const user = userEvent.setup();
    let resolve!: (value: ExpenseClaim) => void;
    mocks.payClaim.mockImplementation(() => new Promise((done) => { resolve = done; }));
    renderModal();
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-12-02' } });
    await user.type(screen.getByLabelText('Payment reference'), 'PAY-REF-1001');
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }));
    const saving = screen.getByRole('button', { name: 'Saving…' });
    expect(saving).toBeDisabled();
    await user.click(saving);
    expect(mocks.payClaim).toHaveBeenCalledTimes(1);
    resolve({ ...claim, status: 'PAID' });
  });

  it('does not close on API error and reports the error', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    mocks.payClaim.mockRejectedValue(new Error('Payment could not be recorded'));
    renderModal(createTestQueryClient(), onClose);
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-12-02' } });
    await user.type(screen.getByLabelText('Payment reference'), 'PAY-REF-1001');
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('Payment could not be recorded'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Payment could not be recorded');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is opened by FinanceApprovalPage only for Finance-approved unpaid claims', async () => {
    const user = userEvent.setup();
    mocks.getFinanceApprovalClaims.mockResolvedValue([claim, pendingClaim, { ...claim, id: 'paid-claim', reference: 'CLM-PAID', status: 'PAID' }]);
    render(<QueryClientProvider client={createTestQueryClient()}><FinanceApprovalPage /></QueryClientProvider>);
    const row = await screen.findByRole('row', { name: /CLM-123/ });
    expect(within(row).getByRole('button', { name: 'Mark as Paid' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'Mark as Paid' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('CLM-123')).toBeInTheDocument();
  });
});
