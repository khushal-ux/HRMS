import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegularizationRequestForm } from '../../features/attendance/components/RegularizationRequestForm';

// Keep "today" deterministic. Paths are relative to this test file.
vi.mock('../../utils/date', () => ({
  todayISO: () => '2026-12-02',
}));

const VALID_NOTE = 'Forgot to punch in, was in the office all day.'; // > 20 chars
const PAST_DATE = '2026-12-01';

const field = {
  date: () => screen.getByLabelText(/request date/i),
  typeA: () => screen.getByRole('radio', { name: /with times/i }),
  typeB: () => screen.getByRole('radio', { name: /no times/i }),
  clockIn: () => screen.getByLabelText(/proposed clock in/i),
  clockOut: () => screen.getByLabelText(/proposed clock out/i),
  note: () => screen.getByLabelText(/note \(min 20 characters\)/i),
  submit: () => screen.getByRole('button', { name: /submit regularization|submitting/i }),
};

const queryClockFields = () => ({
  clockIn: screen.queryByLabelText(/proposed clock in/i),
  clockOut: screen.queryByLabelText(/proposed clock out/i),
});

// fireEvent.change is the most reliable way to set date/datetime-local values in jsdom.
function fillTypeA(
  o: Partial<Record<'date' | 'clockIn' | 'clockOut' | 'note', string>> = {},
) {
  const v = {
    date: PAST_DATE,
    clockIn: `${PAST_DATE}T09:00`,
    clockOut: `${PAST_DATE}T18:00`,
    note: VALID_NOTE,
    ...o,
  };
  fireEvent.change(field.date(), { target: { value: v.date } });
  fireEvent.change(field.clockIn(), { target: { value: v.clockIn } });
  fireEvent.change(field.clockOut(), { target: { value: v.clockOut } });
  fireEvent.change(field.note(), { target: { value: v.note } });
}

describe('RegularizationRequestForm', () => {
  const onSubmit = vi.fn();

  beforeEach(() => {
    onSubmit.mockReset();
    onSubmit.mockResolvedValue(undefined);
  });

  describe('TYPE_A / TYPE_B clock-time fields', () => {
    it('defaults to TYPE_A and shows the clock-time fields', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);

      expect(field.typeA()).toBeChecked();
      expect(field.clockIn()).toHaveAttribute('type', 'datetime-local');
      expect(field.clockOut()).toHaveAttribute('type', 'datetime-local');
    });

    it('hides the clock-time fields when TYPE_B is selected', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.typeB());

      const { clockIn, clockOut } = queryClockFields();
      expect(field.typeB()).toBeChecked();
      expect(clockIn).not.toBeInTheDocument();
      expect(clockOut).not.toBeInTheDocument();
    });

    it('shows the clock-time fields again when switching back to TYPE_A', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.typeB());
      await userEvent.click(field.typeA());

      expect(field.clockIn()).toBeInTheDocument();
      expect(field.clockOut()).toBeInTheDocument();
    });

    it('starts with the clock-time fields hidden when defaultValues sets TYPE_B', () => {
      render(
        <RegularizationRequestForm onSubmit={onSubmit} defaultValues={{ reg_type: 'TYPE_B' }} />,
      );

      expect(field.typeB()).toBeChecked();
      expect(queryClockFields().clockIn).not.toBeInTheDocument();
    });
  });

  describe('validation', () => {
    it('shows required errors and does not submit an empty TYPE_A form', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.submit());

      expect(await screen.findByText('Note must be at least 20 characters')).toBeInTheDocument();
      expect(
        screen.getByText('Proposed clock-in is required when using the with-times option'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Proposed clock-out is required when using the with-times option'),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('requires a request date', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA();
      fireEvent.change(field.date(), { target: { value: '' } });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Please select a date')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a future request date', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({
        date: '2026-12-05',
        clockIn: '2026-12-05T09:00',
        clockOut: '2026-12-05T18:00',
      });
      await userEvent.click(field.submit());

      expect(await screen.findByText('You cannot regularize a future date')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a clock-out that is not after the clock-in', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({ clockIn: `${PAST_DATE}T18:00`, clockOut: `${PAST_DATE}T09:00` });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Clock-out must be after clock-in')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects times that fall on a different day than the request date', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({ clockIn: '2026-11-30T09:00', clockOut: '2026-11-30T18:00' });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Times must fall on the request date')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a note shorter than 20 characters', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({ note: 'too short' });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Note must be at least 20 characters')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('rejects a note longer than 500 characters', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({ note: 'a'.repeat(501) });
      await userEvent.click(field.submit());

      expect(await screen.findByText('Note cannot exceed 500 characters')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('validates a field on blur', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.type(field.note(), 'short');
      await userEvent.tab(); // blur -> mode: 'onBlur'

      expect(await screen.findByText('Note must be at least 20 characters')).toBeInTheDocument();
    });

    it('clears the note error as soon as the value becomes valid', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.submit());
      expect(await screen.findByText('Note must be at least 20 characters')).toBeInTheDocument();

      await userEvent.type(field.note(), VALID_NOTE); // reValidateMode: 'onChange'
      await waitFor(() =>
        expect(screen.queryByText('Note must be at least 20 characters')).not.toBeInTheDocument(),
      );
    });

    it('does not require clock times for TYPE_B', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.typeB());
      fireEvent.change(field.date(), { target: { value: PAST_DATE } });
      fireEvent.change(field.note(), { target: { value: VALID_NOTE } });
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(screen.queryByText(/is required when using the with-times option/i)).not.toBeInTheDocument();
    });
  });

  describe('submission', () => {
    it('submits the full payload (with times) for TYPE_A', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA();
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit).toHaveBeenCalledWith({
        request_date: PAST_DATE,
        reg_type: 'TYPE_A',
        proposed_clock_in: `${PAST_DATE}T09:00`,
        proposed_clock_out: `${PAST_DATE}T18:00`,
        note: VALID_NOTE,
      });
    });

    it('omits the proposed times from the payload for TYPE_B', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA(); // fill times first so we prove they are stripped
      await userEvent.click(field.typeB());
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      const payload = onSubmit.mock.calls[0][0];
      expect(payload).toEqual({
        request_date: PAST_DATE,
        reg_type: 'TYPE_B',
        note: VALID_NOTE,
      });
      expect(payload).not.toHaveProperty('proposed_clock_in');
      expect(payload).not.toHaveProperty('proposed_clock_out');
    });

    it('trims whitespace around the note before submitting', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA({ note: `   ${VALID_NOTE}   ` });
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(onSubmit.mock.calls[0][0].note).toBe(VALID_NOTE);
    });

    it('resets the form to its defaults after a successful submit', async () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      await userEvent.click(field.typeB());
      fireEvent.change(field.note(), { target: { value: VALID_NOTE } });
      await userEvent.click(field.submit());

      await waitFor(() => expect(field.note()).toHaveValue(''));
      expect(field.typeA()).toBeChecked();
      expect(field.date()).toHaveValue('2026-12-02'); // todayISO() default
    });

    it('keeps the entered values when onSubmit rejects', async () => {
      onSubmit.mockRejectedValue(new Error('boom'));
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      fillTypeA();
      await userEvent.click(field.submit());

      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(field.note()).toHaveValue(VALID_NOTE); // not reset on failure
    });
  });

  describe('in-flight & server error states', () => {
    it('disables submit and shows "Submitting..." while the request is in flight', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} isSubmitting />);
      const button = field.submit();

      expect(button).toBeDisabled();
      expect(button).toHaveTextContent('Submitting...');
    });

    it('enables submit when not in flight', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      const button = field.submit();

      expect(button).toBeEnabled();
      expect(button).toHaveTextContent('Submit Regularization');
    });

    it('renders a 422 server error inline as an alert', () => {
      render(
        <RegularizationRequestForm
          onSubmit={onSubmit}
          serverError="422: A request already exists for this date"
        />,
      );

      expect(screen.getByRole('alert')).toHaveTextContent('422: A request already exists for this date');
    });

    it('does not render an alert when there is no server error', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} serverError={null} />);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('every input and textarea has an accessible name', () => {
      const { container } = render(<RegularizationRequestForm onSubmit={onSubmit} />);

      container.querySelectorAll('input, select, textarea').forEach((el) => {
        expect(el).toHaveAccessibleName();
      });
    });

    it('groups the type radios in a fieldset with a legend', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);

      const group = screen.getByRole('group', { name: /regularization type/i });
      expect(group).toContainElement(field.typeA());
      expect(group).toContainElement(field.typeB());
    });

    it('the submit button is reachable by its accessible name', () => {
      render(<RegularizationRequestForm onSubmit={onSubmit} />);
      expect(screen.getByRole('button', { name: 'Submit Regularization' })).toBeInTheDocument();
    });
  });
});