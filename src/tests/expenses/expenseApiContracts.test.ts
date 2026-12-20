import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ post: vi.fn(), patch: vi.fn() }));
vi.mock('axios', () => ({ default: { create: () => http, isAxiosError: () => false } }));

describe('expense and leave approval API request contracts', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_DATA', 'false');
    vi.resetModules();
    http.post.mockReset().mockResolvedValue({ data: { id: 'ok' } });
    http.patch.mockReset().mockResolvedValue({ data: { id: 'ok' } });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('posts selected expense IDs to create a claim', async () => {
    const { createClaim } = await import('../../features/expenses/claimsApi');
    await createClaim(['expense-1', 'expense-2']);
    expect(http.post).toHaveBeenCalledWith('/expenses/claims', { expenseIds: ['expense-1', 'expense-2'] });
  });

  it('patches the claim payment endpoint with the recorded date and reference', async () => {
    const { payClaim } = await import('../../features/expenses/claimsApi');
    await payClaim('claim-123', { paymentDate: '2026-12-02', paymentReference: 'PAY-REF-1001' });
    expect(http.patch).toHaveBeenCalledWith('/expenses/claims/claim-123/pay', { paymentDate: '2026-12-02', paymentReference: 'PAY-REF-1001' });
  });

  it('sends the trimmed rejection reason using the existing reason field', async () => {
    const { rejectManagerLeaveRequest } = await import('../../features/approvals/approvalsApi');
    await rejectManagerLeaveRequest('leave-123', 'Insufficient leave balance');
    expect(http.post).toHaveBeenCalledWith('/approvals/leaves/rm/leave-123/reject', { reason: 'Insufficient leave balance' });
  });
});
