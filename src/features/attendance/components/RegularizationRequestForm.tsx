import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { todayISO } from '../../../utils/date';
import type { RegularizationRequestInput } from '../types/attendance.types';
import { useRegularizationBalance } from '../hooks/useAttendanceQueries';

const regularizationSchema = z
  .object({
    request_date: z.string().min(1, 'Please select a date'),
    reg_type: z.enum(['TYPE_A', 'TYPE_B']),
    proposed_clock_in: z.string().optional(),
    proposed_clock_out: z.string().optional(),
    note: z
      .string()
      .trim()
      .min(20, 'Note must be at least 20 characters')
      .max(500, 'Note cannot exceed 500 characters'),
  })
  .superRefine((data, ctx) => {
    if (data.request_date > todayISO()) {
      ctx.addIssue({ code: 'custom', message: 'You cannot regularize a future date', path: ['request_date'] });
    }
    if (data.reg_type === 'TYPE_A') {
      if (data.proposed_clock_in && data.proposed_clock_out) {
        if (data.proposed_clock_out <= data.proposed_clock_in) {
          ctx.addIssue({ code: 'custom', message: 'Clock-out must be after clock-in', path: ['proposed_clock_out'] });
        }
        if (!data.proposed_clock_in.startsWith(data.request_date) || !data.proposed_clock_out.startsWith(data.request_date)) {
          ctx.addIssue({ code: 'custom', message: 'Times must fall on the request date', path: ['proposed_clock_in'] });
        }
      }
      if (!data.proposed_clock_in) {
        ctx.addIssue({
          code: 'custom',
          message: 'Proposed clock-in is required when using the with-times option',
          path: ['proposed_clock_in'],
        });
      }
      if (!data.proposed_clock_out) {
        ctx.addIssue({
          code: 'custom',
          message: 'Proposed clock-out is required when using the with-times option',
          path: ['proposed_clock_out'],
        });
      }
    }
  });

export type RegularizationFormValues = z.infer<typeof regularizationSchema>;

interface RegularizationRequestFormProps {
  employeeId: string;
  defaultValues?: Partial<RegularizationFormValues>;
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit: (values: RegularizationRequestInput) => void | Promise<unknown>;
}

const buildDefaults = (overrides?: Partial<RegularizationFormValues>): RegularizationFormValues => ({
  request_date: todayISO(),
  reg_type: 'TYPE_A',
  proposed_clock_in: '',
  proposed_clock_out: '',
  note: '',
  ...overrides,
});

export function RegularizationRequestForm({
  employeeId,
  defaultValues,
  isSubmitting = false,
  serverError = null,
  onSubmit,
}: RegularizationRequestFormProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RegularizationFormValues>({
    resolver: zodResolver(regularizationSchema),
    mode: 'onBlur',
    defaultValues: buildDefaults(defaultValues),
  });

  const regType = useWatch({ control, name: 'reg_type' });
  const requestDate = useWatch({ control, name: 'request_date' }) ?? todayISO();
  const balanceQuery = useRegularizationBalance(employeeId, requestDate.slice(0, 7));
  const monthlyBalance = balanceQuery.data;
  const quotaReached = monthlyBalance
    ? monthlyBalance[regType].used >= monthlyBalance.quota
    : false;

  const handleValidSubmit = async (values: RegularizationFormValues) => {
    const payload: RegularizationRequestInput = {
      request_date: values.request_date,
      reg_type: values.reg_type,
      note: values.note,
      ...(values.reg_type === 'TYPE_A'
        ? {
            proposed_clock_in: values.proposed_clock_in,
            proposed_clock_out: values.proposed_clock_out,
          }
        : {}),
    };
    try {
      await onSubmit(payload);
      reset(buildDefaults(defaultValues));
    } catch {
      /* the dashboard shows the error returned by the store */
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleValidSubmit)}
      noValidate
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Regularization Request
        </h2>
        <p className="text-xs text-slate-500">
          Submit attendance regularization (minimum 20-character note)
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="reg-request-date"
            className="block text-xs font-medium text-slate-700"
          >
            Request Date
          </label>
          <input
            id="reg-request-date"
            type="date"
            {...register('request_date')}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
          {errors.request_date && (
            <p className="mt-1 text-xs text-rose-600">{errors.request_date.message}</p>
          )}
        </div>

        <fieldset>
          <legend className="block text-xs font-medium text-slate-700">
            Regularization Type
          </legend>
          <div className="mt-2 flex items-center gap-5 text-xs text-slate-800">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                value="TYPE_A"
                {...register('reg_type')}
                className="text-blue-600 focus:ring-blue-500"
              />
              <span>With Times</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                value="TYPE_B"
                {...register('reg_type')}
                className="text-blue-600 focus:ring-blue-500"
              />
              <span>No Times</span>
            </label>
          </div>
          {errors.reg_type && (
            <p className="mt-1 text-xs text-rose-600">{errors.reg_type.message}</p>
          )}
        </fieldset>
      </div>

      {regType === 'TYPE_A' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-proposed-clock-in"
              className="block text-xs font-medium text-slate-700"
            >
              Proposed Clock In
            </label>
            <input
              id="reg-proposed-clock-in"
              type="datetime-local"
              {...register('proposed_clock_in')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            {errors.proposed_clock_in && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.proposed_clock_in.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reg-proposed-clock-out"
              className="block text-xs font-medium text-slate-700"
            >
              Proposed Clock Out
            </label>
            <input
              id="reg-proposed-clock-out"
              type="datetime-local"
              {...register('proposed_clock_out')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            {errors.proposed_clock_out && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.proposed_clock_out.message}
              </p>
            )}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="reg-note"
          className="block text-xs font-medium text-slate-700"
        >
          Note (min 20 characters)
        </label>
        <textarea
          id="reg-note"
          rows={3}
          placeholder="Explain the missing punch or regularization details..."
          {...register('note')}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
        />
        {errors.note && (
          <p className="mt-1 text-xs text-rose-600">{errors.note.message}</p>
        )}
      </div>

      <div className="flex justify-end pt-1">
        <span title={quotaReached ? 'Monthly quota reached' : undefined}>
          <button
            type="submit"
            disabled={isSubmitting || balanceQuery.isLoading || quotaReached}
            title={quotaReached ? 'Monthly quota reached' : undefined}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Regularization'}
          </button>
        </span>
      </div>
    </form>
  );
}
