import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { todayISO } from '../../../utils/date';
import type { PartialDayRequestInput } from '../types/attendance.types';
import { Spinner } from './Spinner';

const partialDaySchema = z
  .object({
    request_date: z.string().min(1, 'Please select a date'),
    absence_type: z.enum(['LATE_ARRIVAL', 'EARLY_DEPARTURE', 'MID_DAY']),
    start_time: z.string().min(1, 'Start time is required'),
    end_time: z.string().min(1, 'End time is required'),
    reason: z
      .string()
      .trim()
      .min(10, 'Reason must be at least 10 characters')
      .max(500, 'Reason cannot exceed 500 characters'),
  })
  .refine((data) => data.request_date >= todayISO(), {
    message: 'Request date cannot be in the past',
    path: ['request_date'],
  })
  .refine((data) => data.end_time > data.start_time, {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

export type PartialDayFormValues = z.infer<typeof partialDaySchema>;

interface PartialDayRequestFormProps {
  defaultValues?: Partial<PartialDayFormValues>;
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit: (values: PartialDayRequestInput) => void | Promise<unknown>;
}

const buildDefaults = (overrides?: Partial<PartialDayFormValues>): PartialDayFormValues => ({
  request_date: todayISO(),
  absence_type: 'EARLY_DEPARTURE',
  start_time: '16:00',
  end_time: '18:00',
  reason: '',
  ...overrides,
});

export function PartialDayRequestForm({
  defaultValues,
  isSubmitting = false,
  serverError = null,
  onSubmit,
}: PartialDayRequestFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PartialDayFormValues>({
    resolver: zodResolver(partialDaySchema),
    mode: 'onBlur', // inline zod messages appear when a field loses focus
    reValidateMode: 'onChange', // ...and clear as soon as the value becomes valid    defaultValues: buildDefaults(defaultValues),
  });

  async function submit(values: PartialDayFormValues) {
    try {
      await onSubmit(values);
      reset(buildDefaults(defaultValues));
    } catch {
      /* the dashboard shows the error returned by the store */
    }
  }

  return (
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Partial-Day Request
        </h2>
        <p className="text-xs text-slate-500">
          Request late arrival, early departure, or mid-day absence
        </p>
      </div>

     

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="partial-request-date"
            className="block text-xs font-medium text-slate-700"
          >
            Request Date
          </label>
          <input
            id="partial-request-date"
            type="date"
            min={todayISO()}
            {...register('request_date')}
            aria-invalid={errors.request_date ? true : undefined}
            className={`mt-1 block w-full rounded-lg border ${errors.request_date ? 'border-rose-400' : 'border-slate-300'} px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none`}          />
          {errors.request_date && (
            <p className="mt-1 text-xs text-rose-600">{errors.request_date.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="partial-absence-type"
            className="block text-xs font-medium text-slate-700"
          >
            Absence Type
          </label>
          <select
            id="partial-absence-type"
            {...register('absence_type')}
            aria-invalid={errors.absence_type ? true : undefined}
            className={`mt-1 block w-full rounded-lg border ${errors.absence_type ? 'border-rose-400' : 'border-slate-300'} px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none`}
          >
            <option value="LATE_ARRIVAL">LATE_ARRIVAL</option>
            <option value="EARLY_DEPARTURE">EARLY_DEPARTURE</option>
            <option value="MID_DAY">MID_DAY</option>
          </select>
          {errors.absence_type && (
            <p className="mt-1 text-xs text-rose-600">{errors.absence_type.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="partial-start-time"
            className="block text-xs font-medium text-slate-700"
          >
            Start Time
          </label>
          <input
            id="partial-start-time"
            type="time"
            {...register('start_time')}
            aria-invalid={errors.start_time ? true : undefined}
            className={`mt-1 block w-full rounded-lg border ${errors.start_time ? 'border-rose-400' : 'border-slate-300'} px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none`}
                      />
          {errors.start_time && (
            <p className="mt-1 text-xs text-rose-600">{errors.start_time.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="partial-end-time"
            className="block text-xs font-medium text-slate-700"
          >
            End Time
          </label>
          <input
            id="partial-end-time"
            type="time"
            {...register('end_time')}
            aria-invalid={errors.end_time ? true : undefined}
            className={`mt-1 block w-full rounded-lg border ${errors.end_time ? 'border-rose-400' : 'border-slate-300'} px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none`}
          />
          {errors.end_time && (
            <p className="mt-1 text-xs text-rose-600">{errors.end_time.message}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="partial-reason"
          className="block text-xs font-medium text-slate-700"
        >
          Reason
        </label>
        <textarea
          id="partial-reason"
          rows={3}
          placeholder="Provide reason for partial-day request..."
          {...register('reason')}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
        />
        {errors.reason && (
          <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
        )}
      </div>
      {serverError && (
        <div role="alert" aria-live="assertive" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <span aria-hidden="true">⚠</span>
          <span>{serverError}</span>
        </div>
      )}
      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"        >
          {isSubmitting ? (
            <><Spinner />Submitting...</>
          ) : (
            'Submit Partial-Day Request'
          )}        </button>
      </div>
    </form>
  );
}
