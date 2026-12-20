import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PartialDayRequestForm } from '../../features/attendance/components/PartialDayRequestForm';
// Keep "today" deterministic. Paths are relative to this test file.
vi.mock('../../utils/date', () => ({
  todayISO: () => '2026-12-02',
}));

const VALID_REASON = 'Doctor appointment in the afternoon';

const field = {
  date: () => screen.getByLabelText(/request date/i),
  type: () => screen.getByLabelText(/absence type/i),
  start: () => screen.getByLabelText(/start time/i),
  end: () => screen.getByLabelText(/end time/i),
  reason: () => screen.getByLabelText(/^reason$/i),
  submit: () => screen.getByRole('button', { name: /submit partial-day request|submitting/i }),
};

// fireEvent.change is the most reliable way to set date/time/select values in jsdom.
function fillValid(overrides: Partial<Record<'date' | 'type' | 'start' | 'end' | 'reason', string>> = {}) {
  const v = {
    date: '2026-12-10',
    type: 'MID_DAY',
    start: '11:00',
    end: '13:00',
    reason: VALID_REASON,
    ...overrides,
  };
  fireEvent.change(field.date(), { target: { value: v.date } });
  fireEvent.change(field.type(), { target: { value: v.type } });
  fireEvent.change(field.start(), { target: { value: v.start } });
  fireEvent.change(field.end(), { target: { value: v.end } });
  fireEvent.change(field.reason(), { target: { value: v.reason } });
}

describe('PartialDayRequestForm', () => {
  const onSubmit = vi.fn();

  beforeEach(() => {
    onSubmit.mockReset();
    onSubmit.mockResolvedValue(undefined);
  });

  describe('rendering & accessibility', () => {
    it('renders every field with an associated label', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      expect(field.date()).toHaveAttribute('type', 'date');
      expect(field.type()).toBeInTheDocument();
      expect(field.start()).toHaveAttribute('type', 'time');
      expect(field.end()).toHaveAttribute('type', 'time');
      expect(field.reason()).toBeInTheDocument();
    });

    it('offers the three absence types', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      const options = Array.from(field.type().querySelectorAll('option')).map((o) => o.value);
      expect(options).toEqual(['LATE_ARRIVAL', 'EARLY_DEPARTURE', 'MID_DAY']);
    });

    it('every input, select and textarea has an accessible name', () => {
      const { container } = render(<PartialDayRequestForm onSubmit={onSubmit} />);
      container.querySelectorAll('input, select, textarea').forEach((el) => {
        expect(el).toHaveAccessibleName();
      });
    });

    it('marks invalid fields with aria-invalid after a failed submit', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.submit());
      await waitFor(() => expect(field.start()).toHaveAttribute('aria-invalid', 'true'));
      expect(field.end()).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('validation', () => {
    it('shows required-field errors and does not submit an empty form', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.submit());

      expect(await screen.findByText('Start time is required')).toBeInTheDocument();
      expect(screen.getByText('End time is required')).toBeInTheDocument();
      expect(screen.getByText('Reason must be at least 10 characters')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('shows an error when the reason is too short', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid({ reason: 'too short' });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Reason must be at least 10 characters')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('shows an error when the reason exceeds 500 characters', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid({ reason: 'a'.repeat(501) });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Reason cannot exceed 500 characters')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects an end time that is not after the start time', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid({ start: '17:00', end: '16:00' });
      await userEvent.click(field.submit());

      expect(await screen.findByText('End time must be after start time')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects an end time equal to the start time', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid({ start: '10:00', end: '10:00' });
      await userEvent.click(field.submit());

      expect(await screen.findByText('End time must be after start time')).toBeInTheDocument();
    });

    it('validates a field on blur', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      await userEvent.type(field.reason(), 'short');
      await userEvent.tab(); // blur -> mode: 'onBlur'

      expect(await screen.findByText('Reason must be at least 10 characters')).toBeInTheDocument();
    });

    it('clears the error as soon as the value becomes valid', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.submit());
      expect(await screen.findByText('Reason must be at least 10 characters')).toBeInTheDocument();

      await userEvent.type(field.reason(), VALID_REASON); // reValidateMode: 'onChange'
      await waitFor(() =>
        expect(screen.queryByText('Reason must be at least 10 characters')).not.toBeInTheDocument(),
      );
    });
  });

  describe('submission', () => {
    it('calls onSubmit with the entered values when the form is valid', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid();
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit).toHaveBeenCalledWith({
        request_date: '2026-12-10',
        absence_type: 'MID_DAY',
        start_time: '11:00',
        end_time: '13:00',
        reason: VALID_REASON,
      });
    });

    it('trims whitespace around the reason before submitting', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid({ reason: `   ${VALID_REASON}   ` });
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(onSubmit.mock.calls[0][0].reason).toBe(VALID_REASON);
    });

    it('resets the reason field after a successful submit', async () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid();
      await userEvent.click(field.submit());

      await waitFor(() => expect(field.reason()).toHaveValue(''));
    });

    it('keeps the entered values when onSubmit rejects', async () => {
      onSubmit.mockRejectedValue(new Error('boom'));
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      fillValid();
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(field.reason()).toHaveValue(VALID_REASON); // not reset on failure
    });
  });

  describe('submitting & server error states', () => {
    it('disables the button and shows a busy state while submitting', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} isSubmitting />);
      const button = field.submit();

      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveTextContent(/submitting/i);
    });

    it('enables the button when not submitting', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} />);
      const button = field.submit();

      expect(button).toBeEnabled();
      expect(button).toHaveTextContent('Submit Partial-Day Request');
    });

    it('renders the server error inline as an alert', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} serverError="Request overlaps an existing one" />);
      const alert = screen.getByRole('alert');

      expect(alert).toHaveTextContent('Request overlaps an existing one');
      expect(alert).toHaveAttribute('aria-live', 'assertive');
    });

    it('does not render an alert when there is no server error', () => {
      render(<PartialDayRequestForm onSubmit={onSubmit} serverError={null} />);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});