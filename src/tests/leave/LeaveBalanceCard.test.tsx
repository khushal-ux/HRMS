import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LeaveBalanceCard from '../../features/leave/LeaveBalanceCard';

describe('LeaveBalanceCard', () => {
  it('renders the leave balance values and uses used days for progress width', () => {
    const { container } = render(
      <LeaveBalanceCard
        balance={{
          leaveTypeId: 'EL',
          leaveTypeName: 'Earned Leave',
          accrued: 20,
          used: 6,
          pending: 2,
          balanceRemaining: 12,
        }}
      />
    );

    const card = screen.getByRole('article');
    expect(within(card).getByText('Earned Leave')).toBeInTheDocument();
    expect(within(card).getByText('12 left')).toBeInTheDocument();
    expect(within(card).getByText('20')).toBeInTheDocument();
    expect(within(card).getByText('6')).toBeInTheDocument();
    expect(within(card).getByText('2')).toBeInTheDocument();

    const progress = screen.getByRole('progressbar', { name: 'Earned Leave leave used' });
    expect(progress).toHaveAttribute('aria-valuenow', '30');
    expect(container.querySelector('[style="width: 30%;"]')).not.toBeNull();
    expect(within(card).getByText('60% of your yearly quota is still available')).toBeInTheDocument();
  });
});
