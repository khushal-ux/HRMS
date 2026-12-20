import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClockInOutCard } from '../../features/attendance/components/ClockInOutCard';
import type { TodayState, WorkMode } from '../../features/attendance/types/attendance.types';

// ---------- fixtures ----------
// Cast because I only fill the fields the component reads.
// Adjust 'WORKDAY' if your dayType union uses a different value.
const notClockedInState = {
  date: '2026-12-03',
  dayType: 'WORKDAY',
  record: null,
} as unknown as TodayState;

const clockedInState = {
  date: '2026-12-03',
  dayType: 'WORKDAY',
  record: {
    clock_in: new Date().toISOString(),
    clock_out: null,
    total_hours: 0,
    sessions: [{ clock_in: new Date().toISOString(), clock_out: null }],
  },
} as unknown as TodayState;

// ---------- harness: acts like a parent that owns the mutation ----------
function Harness({
  mutate,
  onClockOut = vi.fn(),
}: {
  mutate: (mode: WorkMode) => Promise<void>;
  onClockOut?: () => void;
}) {
  const [today, setToday] = useState<TodayState>(notClockedInState);
  const [busy, setBusy] = useState(false);

  const handleClockIn = async (mode: WorkMode) => {
    setBusy(true);
    try {
      await mutate(mode);
      setToday(clockedInState); // mutation succeeded
    } finally {
      setBusy(false);
    }
  };

  return (
    <ClockInOutCard
      today={today}
      canAct
      busy={busy}
      onClockIn={handleClockIn}
      onClockOut={onClockOut}
    />
  );
}

describe('ClockInOutCard', () => {
  it('renders the clock-in button when not clocked in', () => {
    render(
      <ClockInOutCard
        today={notClockedInState}
        canAct
        busy={false}
        onClockIn={vi.fn()}
        onClockOut={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /clock in/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /clock out/i })).not.toBeInTheDocument();
    expect(screen.getByText('Not clocked in')).toBeInTheDocument();
  });

  it('shows the clock-out button after a successful mutation', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn().mockResolvedValue(undefined);

    render(<Harness mutate={mutate} />);

    await user.click(screen.getByRole('button', { name: /clock in/i }));

    // findByRole waits for the async state update
    expect(await screen.findByRole('button', { name: /clock out/i })).toBeInTheDocument();
    expect(mutate).toHaveBeenCalledWith('PRESENT'); // default work mode
    expect(screen.queryByRole('button', { name: /clock in/i })).not.toBeInTheDocument();
    expect(screen.getByText('Clocked in')).toBeInTheDocument();
  });

  it('disables the button while the mutation is pending', async () => {
    const user = userEvent.setup();

    // Promise we resolve manually, to hold the mutation in "pending"
    let resolveMutation!: () => void;
    const mutate = vi.fn(
      () => new Promise<void>((resolve) => { resolveMutation = resolve; }),
    );

    render(<Harness mutate={mutate} />);

    await user.click(screen.getByRole('button', { name: /clock in/i }));

    // Pending: label switches to "Updating..." and the button is disabled
    const pendingButton = await screen.findByRole('button', { name: /updating/i });
    expect(pendingButton).toBeDisabled();

    // Finish the mutation -> card moves to the clocked-in state
    resolveMutation();
    expect(await screen.findByRole('button', { name: /clock out/i })).toBeEnabled();
  });

  it('disables the button whenever busy is true', () => {
    render(
      <ClockInOutCard
        today={notClockedInState}
        canAct
        busy
        onClockIn={vi.fn()}
        onClockOut={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /updating/i })).toBeDisabled();
  });
});