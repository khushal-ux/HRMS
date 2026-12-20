import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PartialDayApprovalPage from '../../features/attendance/pages/PartialDayApprovalPage';

// ---- Mocks (paths are relative to this test file) ----
const h = vi.hoisted(() => ({
  auth: { user: { id: 'u1', employeeId: 'e1' }, isAdmin: false, isHr: false },
  query: {} as any,
  review: {} as any,
  mutateAsync: vi.fn(),
  isApprover: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('../../hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('../../features/attendance/hooks/useAttendanceQueries', () => ({
  useTeamPartialDayRequests: () => h.query,
  useReviewPartialDayRequest: () => h.review,
}));
vi.mock('../../features/attendance/utils/ownershipGuard', () => ({
  isApprover: (...args: unknown[]) => h.isApprover(...args),
}));
vi.mock('react-hot-toast', () => ({ default: h.toast }));
vi.mock('../../utils/apiError', () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong'),
}));
vi.mock('../../utils/date', () => ({
  formatDisplayDate: (d: string) => `Date ${d}`,
}));

// ---- Test data ----
const makeRow = (over: Record<string, unknown>) => ({
  id: '1',
  employee_name: 'Asha',
  employee_id: 'EMP001',
  request_date: '2026-12-01',
  absence_type: 'EARLY_DEPARTURE',
  start_time: '16:00:00',
  end_time: '18:00:00',
  reason: 'Doctor appointment',
  status: 'PENDING',
  rejection_reason: null,
  ...over,
});

// Deliberately NOT pending-first, to prove the page sorts them.
const rows = [
  makeRow({ id: '2', employee_name: 'Ravi', employee_id: 'EMP002', status: 'APPROVED' }),
  makeRow({ id: '1', employee_name: 'Asha', employee_id: 'EMP001', status: 'PENDING' }),
  makeRow({
    id: '4',
    employee_name: 'Kiran',
    employee_id: 'EMP004',
    status: 'REJECTED',
    rejection_reason: 'Team is short-staffed',
  }),
  makeRow({ id: '3', employee_name: 'Meera', employee_id: 'EMP003', status: 'PENDING' }),
];

const rowFor = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;
const dataRowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1) // skip header row
    .map((r) => within(r).getAllByRole('cell')[0].textContent ?? '');

beforeEach(() => {
  vi.clearAllMocks();
  h.auth = { user: { id: 'u1', employeeId: 'e1' }, isAdmin: false, isHr: false };
  h.query = { data: rows, isLoading: false, isError: false, error: null };
  h.review = { mutateAsync: h.mutateAsync, isPending: false, variables: undefined };
  h.mutateAsync.mockResolvedValue(undefined);
  h.isApprover.mockReturnValue(true);
});

describe('PartialDayApprovalPage', () => {
  describe('rendering', () => {
    it('renders the pending requests', () => {
      render(<PartialDayApprovalPage />);

      expect(screen.getByRole('heading', { name: /team partial-day requests/i })).toBeInTheDocument();
      expect(screen.getByText('Asha')).toBeInTheDocument();
      expect(screen.getByText('Meera')).toBeInTheDocument();
      expect(screen.getByText(/2 pending/)).toBeInTheDocument();
    });

    it('lists pending requests first, then decided ones', () => {
      render(<PartialDayApprovalPage />);

      const names = dataRowNames();
      expect(names[0]).toContain('Asha');
      expect(names[1]).toContain('Meera');
      expect(names[2]).toContain('Ravi');
      expect(names[3]).toContain('Kiran');
    });

    it('shows the start – end time without seconds', () => {
      render(<PartialDayApprovalPage />);
      expect(within(rowFor('Asha')).getByText('16:00 – 18:00')).toBeInTheDocument();
    });

    it('shows the rejection reason on rejected rows', () => {
      render(<PartialDayApprovalPage />);
      expect(within(rowFor('Kiran')).getByText(/Rejected: Team is short-staffed/)).toBeInTheDocument();
    });

    it('shows the "reports to you" subtitle for managers', () => {
      render(<PartialDayApprovalPage />);
      expect(screen.getByText(/requests from employees who report to you/i)).toBeInTheDocument();
    });

    it('shows the "across the organization" subtitle for admins and HR', () => {
      h.auth = { ...h.auth, isHr: true };
      render(<PartialDayApprovalPage />);
      expect(screen.getByText(/requests across the organization/i)).toBeInTheDocument();
    });

    it('shows a loading row', () => {
      h.query = { data: undefined, isLoading: true, isError: false, error: null };
      render(<PartialDayApprovalPage />);
      expect(screen.getByText('Loading…')).toBeInTheDocument();
    });

    it('shows the error message when the query fails', () => {
      h.query = { data: undefined, isLoading: false, isError: true, error: new Error('Server exploded') };
      render(<PartialDayApprovalPage />);
      expect(screen.getByText('Server exploded')).toBeInTheDocument();
    });

    it('shows the empty state when there are no requests', () => {
      h.query = { data: [], isLoading: false, isError: false, error: null };
      render(<PartialDayApprovalPage />);
      expect(screen.getByText('No partial-day requests from your team.')).toBeInTheDocument();
    });

    it('shows no action buttons on already-decided rows', () => {
      render(<PartialDayApprovalPage />);
      const approved = rowFor('Ravi');

      expect(within(approved).queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
      expect(within(approved).queryByRole('button', { name: /reject/i })).not.toBeInTheDocument();
      expect(within(approved).getByText('—')).toBeInTheDocument();
    });

    it('shows no action buttons when the user is not an approver for that request', () => {
      h.isApprover.mockReturnValue(false);
      render(<PartialDayApprovalPage />);

      expect(screen.queryByRole('button', { name: /^approve$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^reject$/i })).not.toBeInTheDocument();
    });
  });

  describe('approve', () => {
    it('clicking APPROVE fires the review mutation with APPROVED', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^approve$/i }));

      expect(h.mutateAsync).toHaveBeenCalledTimes(1);
      expect(h.mutateAsync).toHaveBeenCalledWith({
        request: rows[1],
        decision: 'APPROVED',
        rejectionReason: undefined,
      });
    });

    it('shows a success toast after approving', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^approve$/i }));

      await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Approved Asha's request."));
    });

    it('shows an error toast and no success toast when the mutation fails', async () => {
      h.mutateAsync.mockRejectedValue(new Error('Network down'));
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^approve$/i }));

      await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Network down'));
      expect(h.toast.success).not.toHaveBeenCalled();
    });
  });

  describe('reject', () => {
    it('clicking REJECT opens the reason box with confirm and back buttons', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));

      const row = rowFor('Asha');
      expect(within(row).getByLabelText('Rejection reason')).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: /confirm reject/i })).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: /^back$/i })).toBeInTheDocument();
      expect(h.mutateAsync).not.toHaveBeenCalled();
    });

    it('requires a reason of at least 5 characters', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.type(screen.getByLabelText('Rejection reason'), 'no');
      await userEvent.click(screen.getByRole('button', { name: /confirm reject/i }));

      expect(screen.getByText('Please give a reason (at least 5 characters).')).toBeInTheDocument();
      expect(h.mutateAsync).not.toHaveBeenCalled();
    });

    it('submits REJECTED with the reason and shows a success toast', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.type(screen.getByLabelText('Rejection reason'), 'Team is short-staffed');
      await userEvent.click(screen.getByRole('button', { name: /confirm reject/i }));

      await waitFor(() => expect(h.mutateAsync).toHaveBeenCalledTimes(1));
      expect(h.mutateAsync).toHaveBeenCalledWith({
        request: rows[1],
        decision: 'REJECTED',
        rejectionReason: 'Team is short-staffed',
      });
      await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Rejected Asha's request."));
    });

    it('closes the reason box after a successful rejection', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.type(screen.getByLabelText('Rejection reason'), 'Not enough cover');
      await userEvent.click(screen.getByRole('button', { name: /confirm reject/i }));

      await waitFor(() => expect(screen.queryByLabelText('Rejection reason')).not.toBeInTheDocument());
    });

    it('keeps the reason box open and shows an error toast when rejecting fails', async () => {
      h.mutateAsync.mockRejectedValue(new Error('Could not reject'));
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.type(screen.getByLabelText('Rejection reason'), 'Not enough cover');
      await userEvent.click(screen.getByRole('button', { name: /confirm reject/i }));

      await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith('Could not reject'));
      expect(screen.getByLabelText('Rejection reason')).toHaveValue('Not enough cover');
    });

    it('BACK closes the reason box without calling the mutation', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.type(screen.getByLabelText('Rejection reason'), 'typing something');
      await userEvent.click(screen.getByRole('button', { name: /^back$/i }));

      expect(screen.queryByLabelText('Rejection reason')).not.toBeInTheDocument();
      expect(within(rowFor('Asha')).getByRole('button', { name: /^approve$/i })).toBeInTheDocument();
      expect(h.mutateAsync).not.toHaveBeenCalled();
    });

    it('only one row can be in reject mode at a time', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));
      await userEvent.click(within(rowFor('Meera')).getByRole('button', { name: /^reject$/i }));

      expect(screen.getAllByLabelText('Rejection reason')).toHaveLength(1);
      expect(within(rowFor('Meera')).getByLabelText('Rejection reason')).toBeInTheDocument();
    });
  });

  describe('in-flight state', () => {
    it('disables the buttons of the row being reviewed, but not other rows', () => {
      h.review = { mutateAsync: h.mutateAsync, isPending: true, variables: { request: { id: '1' } } };
      render(<PartialDayApprovalPage />);

      expect(within(rowFor('Asha')).getByRole('button', { name: /approve/i })).toBeDisabled();
      expect(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i })).toBeDisabled();
      expect(within(rowFor('Meera')).getByRole('button', { name: /approve/i })).toBeEnabled();
    });
  });

  describe('status update', () => {
    // NOTE: the optimistic *cache* update lives in useReviewPartialDayRequest, not in this page.
    // Here we simulate the cache change by re-rendering with the updated query data.
    it('shows the new status chip and removes the buttons once the row is updated', async () => {
      const { rerender } = render(<PartialDayApprovalPage />);
      expect(within(rowFor('Asha')).getByText('PENDING')).toBeInTheDocument();
      expect(screen.getByText(/2 pending/)).toBeInTheDocument();

      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^approve$/i }));
      await waitFor(() => expect(h.mutateAsync).toHaveBeenCalled());

      h.query = {
        ...h.query,
        data: rows.map((r) => (r.id === '1' ? { ...r, status: 'APPROVED' } : r)),
      };
      rerender(<PartialDayApprovalPage />);

      const row = rowFor('Asha');
      expect(within(row).getByText('APPROVED')).toBeInTheDocument();
      expect(within(row).queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
      expect(screen.getByText(/1 pending/)).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('uses real column headers with scope="col"', () => {
      render(<PartialDayApprovalPage />);
      const headers = screen.getAllByRole('columnheader');

      expect(headers).toHaveLength(7);
      headers.forEach((th) => expect(th).toHaveAttribute('scope', 'col'));
    });

    it('approve and reject buttons have accessible names', () => {
      render(<PartialDayApprovalPage />);
      const row = rowFor('Asha');

      expect(within(row).getByRole('button', { name: /^approve$/i })).toHaveAccessibleName();
      expect(within(row).getByRole('button', { name: /^reject$/i })).toHaveAccessibleName();
    });

    it('the rejection reason textarea has an accessible name', async () => {
      render(<PartialDayApprovalPage />);
      await userEvent.click(within(rowFor('Asha')).getByRole('button', { name: /^reject$/i }));

      expect(screen.getByRole('textbox', { name: 'Rejection reason' })).toBeInTheDocument();
    });

    it('colour-coded status chips also carry text (not colour only)', () => {
      render(<PartialDayApprovalPage />);

      expect(within(rowFor('Asha')).getByText('PENDING')).toBeInTheDocument();
      expect(within(rowFor('Ravi')).getByText('APPROVED')).toBeInTheDocument();
      expect(within(rowFor('Kiran')).getByText('REJECTED')).toBeInTheDocument();
    });
  });
});