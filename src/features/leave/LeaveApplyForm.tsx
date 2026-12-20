import { useState, type ChangeEvent } from 'react';
import { isAxiosError } from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { addDaysISO, isValidISODate, parseISODate, todayISO } from '../../utils/date';
import { workingDays } from './leaveStore';
import { useLeaveTypes } from './useLeave';
import { useAuth } from '../../hooks/useAuth';
import type { HalfDaySession, LeaveApplicationInput } from './types';

function dateDaysAgo(days: number) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const schema = z.object({
  leaveTypeId: z.string().min(1, 'Please select a leave type'),
  startDate: z.string().refine(isValidISODate, 'Enter a valid start date').refine((value) => value >= dateDaysAgo(3), 'Start date cannot be more than 3 days ago'),
  endDate: z.string().refine(isValidISODate, 'Enter a valid end date'),
  halfDay: z.boolean(),
  halfDaySession: z.enum(['FIRST_HALF', 'SECOND_HALF']).optional(),
  note: z.string().trim().min(5, 'Please give a short note (at least 5 characters)').max(300, 'Note cannot exceed 300 characters'),
}).superRefine((value, ctx) => {
  if (isValidISODate(value.startDate) && isValidISODate(value.endDate) && value.endDate < value.startDate) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End date cannot be before the start date' });
  }
  if (value.halfDay && !value.halfDaySession) ctx.addIssue({ code: 'custom', path: ['halfDaySession'], message: 'Select a half-day session' });
  if (value.halfDay && value.startDate !== value.endDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Half-day leave must be for a single date' });
});

type FormValues = z.infer<typeof schema>;
type Feedback = { kind: 'advance' | 'probation' | 'balance' | 'error'; message: string };
const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const labelClass = 'block text-sm font-medium text-slate-700';
interface Props { onSubmit: (values: LeaveApplicationInput) => Promise<unknown>; }

function responseMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown; error?: unknown; errors?: unknown; fieldErrors?: unknown } | undefined;
    const message = data?.message ?? data?.error;
    if (typeof message === 'string') return message;
    const fieldErrors = data?.fieldErrors ?? data?.errors;
    if (fieldErrors && typeof fieldErrors === 'object') {
      const first = Object.values(fieldErrors).flatMap((value) => Array.isArray(value) ? value : [value]).find((value) => typeof value === 'string');
      if (typeof first === 'string') return first;
    }
    if (error.response?.status === 422) return 'Please review the leave application details and try again.';
    if (typeof error.message === 'string' && error.message !== 'Network Error') return error.message;
    return 'Your application could not be submitted. Please try again.';
  }
  return error instanceof Error ? error.message : 'Your application could not be submitted. Please try again.';
}

export default function LeaveApplyForm({ onSubmit }: Props) {
  const { user } = useAuth();
  const isProbation = user.employmentType.trim().toUpperCase() === 'PROBATION';
  const leaveTypesQuery = useLeaveTypes();
  const leaveTypes = leaveTypesQuery.data ?? [];
  const availableTypes = isProbation ? leaveTypes.filter((type) => type.id.toUpperCase() === 'SL' || type.name.toUpperCase().includes('SICK')) : leaveTypes;
  const defaults: FormValues = { leaveTypeId: '', startDate: todayISO(), endDate: todayISO(), halfDay: false, halfDaySession: undefined, note: '' };
  const { register, handleSubmit, control, reset, setValue, setError, clearErrors, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [start, end, halfDay] = useWatch({ control, name: ['startDate', 'endDate', 'halfDay'] });
  const earliestStartDate = dateDaysAgo(3);
  const validDates = isValidISODate(start) && isValidISODate(end) && end >= start;
  const days = validDates ? workingDays({ startDate: start, endDate: end, halfDay: halfDay && start === end }) : 0;
  const sandwichWeekend = validDates && parseISODate(start).getDay() === 5 && end === addDaysISO(start, 3);

  async function submit(values: FormValues) {
    if (isProbation && !availableTypes.some((type) => type.id === values.leaveTypeId)) {
      setError('leaveTypeId', { type: 'validate', message: 'Only Sick Leave is available during probation period.' });
      return;
    }
    setFeedback(null);
    clearErrors();
    const { note, halfDay: isHalfDay, halfDaySession, ...application } = values;
    const payload: LeaveApplicationInput = {
      ...application,
      reason: note,
      ...(isHalfDay ? { halfDay: true, halfDaySession: halfDaySession as HalfDaySession } : {}),
    };
    try {
      await onSubmit(payload);
      reset({ ...defaults, startDate: todayISO(), endDate: todayISO() });
    } catch (error) {
      const message = responseMessage(error);
      const data = isAxiosError(error) ? error.response?.data as { code?: unknown; type?: unknown; errors?: unknown; fieldErrors?: unknown; availableBalance?: unknown } | undefined : undefined;
      const code = `${data?.code ?? ''} ${data?.type ?? ''}`.toLowerCase();
      const fieldMap: Record<string, keyof FormValues> = {
        leaveTypeId: 'leaveTypeId', leave_type_id: 'leaveTypeId', leaveType: 'leaveTypeId',
        startDate: 'startDate', fromDate: 'startDate', from_date: 'startDate',
        endDate: 'endDate', toDate: 'endDate', to_date: 'endDate',
        reason: 'note', note: 'note',
      };
      const rawFieldErrors = data?.fieldErrors ?? data?.errors;
      let mappedFields = false;
      if (rawFieldErrors && typeof rawFieldErrors === 'object') {
        for (const [field, value] of Object.entries(rawFieldErrors)) {
          const fieldMessage = Array.isArray(value) ? value.find((entry) => typeof entry === 'string') : value;
          if ((field === 'days' || field === 'numberOfDays' || field === 'number_of_days') && typeof fieldMessage === 'string') {
            setFeedback({ kind: 'balance', message: fieldMessage });
            mappedFields = true;
            continue;
          }
          const target = fieldMap[field];
          if (target && typeof fieldMessage === 'string') {
            setError(target, { type: 'server', message: fieldMessage });
            mappedFields = true;
          }
        }
      }
      if (code.includes('balance') || typeof data?.availableBalance === 'number' || /insufficient.*balance/i.test(message)) {
        const available = typeof data?.availableBalance === 'number' ? ` Available balance: ${data.availableBalance} day(s).` : '';
        setFeedback({ kind: 'balance', message: `${message}${available}` });
      } else if (code.includes('advance') || /advance notice|notice period/i.test(message)) {
        setFeedback({ kind: 'advance', message });
      } else if (code.includes('probation') || /probation/i.test(message)) {
        setFeedback({ kind: 'probation', message });
      } else if (!mappedFields) {
        setFeedback({ kind: 'error', message: message || 'Your application could not be submitted. Please try again.' });
      }
    }
  }

  const dateProps = (field: 'startDate' | 'endDate') => ({
    ...register(field),
    onChange: async (event: ChangeEvent<HTMLInputElement>) => {
      setFeedback(null);
      await register(field).onChange(event);
    },
  });

  return <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
    {isProbation && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Only Sick Leave is available during probation period</div>}
    {sandwichWeekend && <div role="status" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><span aria-hidden="true">⚠️</span><span>Your selected leave range spans a weekend. Please check the company's sandwich leave policy, as intervening weekend days may be counted depending on company rules.</span></div>}
    {feedback && <div role="alert" className={`rounded-lg border p-3 text-sm ${feedback.kind === 'error' || feedback.kind === 'balance' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{feedback.message}</div>}
    {leaveTypesQuery.isError && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Unable to load leave types. <button type="button" onClick={() => void leaveTypesQuery.refetch()} className="font-semibold underline">Try again</button></div>}
    <div className="grid gap-5 sm:grid-cols-2">
      <div><label className={labelClass} htmlFor="leaveTypeId">Leave type</label><select id="leaveTypeId" {...register('leaveTypeId', { onChange: () => setFeedback(null) })} className={fieldClass} disabled={leaveTypesQuery.isLoading}><option value="">Select a type</option>{(isProbation ? leaveTypes : availableTypes).map((type) => <option key={type.id} value={type.id} disabled={isProbation && !availableTypes.some((available) => available.id === type.id)}>{type.name}</option>)}</select>{errors.leaveTypeId && <p className="mt-1 text-xs text-rose-600">{errors.leaveTypeId.message}</p>}</div>
      <div><label className={labelClass} htmlFor="leave-start-date">Start date</label><input id="leave-start-date" type="date" min={earliestStartDate} {...dateProps('startDate')} className={fieldClass} />{errors.startDate && <p className="mt-1 text-xs text-rose-600">{errors.startDate.message}</p>}</div>
      <div><label className={labelClass} htmlFor="leave-end-date">End date</label><input id="leave-end-date" type="date" min={start || undefined} {...dateProps('endDate')} className={fieldClass} />{errors.endDate && <p className="mt-1 text-xs text-rose-600">{errors.endDate.message}</p>}</div>
      <div className="flex items-center gap-3 pt-7"><input id="halfDay" type="checkbox" {...register('halfDay', { onChange: (event) => { setFeedback(null); if (!event.target.checked) setValue('halfDaySession', undefined, { shouldValidate: true }); } })} className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" /><label htmlFor="halfDay" className="text-sm font-medium text-slate-700">Apply for half a day</label></div>
      <div aria-hidden={!halfDay} className={`grid transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none ${halfDay ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}><div className="min-h-0 overflow-hidden"><label className={labelClass} htmlFor="halfDaySession">Session</label><select id="halfDaySession" disabled={!halfDay} {...register('halfDaySession')} className={fieldClass}><option value="">Select session</option><option value="FIRST_HALF">First half</option><option value="SECOND_HALF">Second half</option></select>{errors.halfDaySession && <p className="mt-1 text-xs text-rose-600">{errors.halfDaySession.message}</p>}</div></div>
    </div>
    <div><p className="text-xs text-slate-500">~{days} working days{halfDay ? ' (half day)' : ' (weekends are not counted)'}</p>{feedback?.kind === 'balance' && <p className="mt-1 text-xs text-rose-600">{feedback.message}</p>}</div>
    <div><label className={labelClass} htmlFor="leave-note">Reason</label><textarea id="leave-note" rows={3} placeholder="Why do you need this leave?" {...register('note', { onChange: () => setFeedback(null) })} className={fieldClass} />{errors.note && <p className="mt-1 text-xs text-rose-600">{errors.note.message}</p>}</div>
    <div className="flex items-center justify-end gap-3"><button type="submit" disabled={isSubmitting || leaveTypesQuery.isLoading || leaveTypesQuery.isError} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? 'Submitting...' : 'Submit application'}</button></div>
  </form>;
}
