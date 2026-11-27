import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { todayISO } from '../../utils/date';
import { workingDays } from './leaveStore';
import { useLeaveTypes } from './useLeave';
import type { HalfDaySession, LeaveApplicationInput } from './types';

/** EL maps to Earned Leave in this project's leaveTypes.json. */
export const EL_LEAVE_TYPE_ID = 'LT003';
/** Set this to the approved policy threshold (calendar days) when HR confirms it. */
export const EL_ADVANCE_NOTICE_DAYS: number | undefined = undefined;

const schema = z.object({
  leaveTypeId: z.string().min(1, 'Please select a leave type'),
  startDate: z.string().min(1, 'Select the first day of leave'),
  endDate: z.string().min(1, 'Select the last day of leave'),
  halfDay: z.boolean(),
  halfDaySession: z.enum(['FIRST_HALF', 'SECOND_HALF']).optional(),
  note: z.string().trim().min(5, 'Please give a short note (at least 5 characters)').max(300, 'Note cannot exceed 300 characters'),
}).superRefine((value, ctx) => {
  if (value.startDate && value.endDate && value.endDate < value.startDate) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End date cannot be before the start date' });
  }
  if (value.halfDay && !value.halfDaySession) {
    ctx.addIssue({ code: 'custom', path: ['halfDaySession'], message: 'Select a half-day session' });
  }
  if (value.halfDay && value.startDate !== value.endDate) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Half-day leave must be for a single date' });
  }
});

type FormValues = z.infer<typeof schema>;
const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const labelClass = 'block text-sm font-medium text-slate-700';
interface Props { serverError?: string | null; onSubmit: (values: LeaveApplicationInput) => Promise<unknown>; }

export default function LeaveApplyForm({ serverError, onSubmit }: Props) {
  const leaveTypesQuery = useLeaveTypes();
  const leaveTypes = leaveTypesQuery.data ?? [];
  const defaults: FormValues = { leaveTypeId: '', startDate: todayISO(), endDate: todayISO(), halfDay: false, halfDaySession: undefined, note: '' };
  const { register, handleSubmit, watch, reset, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });
  const leaveTypeId = watch('leaveTypeId');
  const start = watch('startDate');
  const end = watch('endDate');
  const halfDay = watch('halfDay');
  const isEarnedLeave = leaveTypeId === EL_LEAVE_TYPE_ID || leaveTypes.find((type) => type.id === leaveTypeId)?.name.toLocaleLowerCase() === 'earned leave';
  const noticeDays = start ? Math.floor((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${todayISO()}T00:00:00Z`)) / 86_400_000) : null;
  const days = start && end ? workingDays({ startDate: start, endDate: end, halfDay: halfDay && start === end }) : 0;

  async function submit(values: FormValues) {
    const { note, halfDay: isHalfDay, halfDaySession, ...application } = values;
    const payload: LeaveApplicationInput = {
      ...application,
      reason: note,
      ...(isHalfDay ? { halfDay: true, halfDaySession: halfDaySession as HalfDaySession } : {}),
    };
    try {
      await onSubmit(payload);
      reset({ ...defaults, startDate: todayISO(), endDate: todayISO() });
    } catch {
      // Parent renders mutation errors.
    }
  }

  return <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
    {serverError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{serverError}</p>}
    {leaveTypesQuery.isError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Unable to load leave types. Please try again.</p>}
    <div className="grid gap-5 sm:grid-cols-2">
      <div><label className={labelClass} htmlFor="leaveTypeId">Leave type</label><select id="leaveTypeId" {...register('leaveTypeId')} className={fieldClass} disabled={leaveTypesQuery.isLoading}><option value="">Select a type</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>{errors.leaveTypeId && <p className="mt-1 text-xs text-rose-600">{errors.leaveTypeId.message}</p>}</div>
      <div><label className={labelClass} htmlFor="leave-start-date">Start date</label><input id="leave-start-date" type="date" {...register('startDate')} className={fieldClass} />{errors.startDate && <p className="mt-1 text-xs text-rose-600">{errors.startDate.message}</p>}</div>
      <div><label className={labelClass} htmlFor="leave-end-date">End date</label><input id="leave-end-date" type="date" min={start || undefined} {...register('endDate')} className={fieldClass} />{errors.endDate && <p className="mt-1 text-xs text-rose-600">{errors.endDate.message}</p>}</div>
      <div className="flex items-center gap-3 pt-7"><input id="halfDay" type="checkbox" {...register('halfDay', { onChange: (event) => { if (!event.target.checked) setValue('halfDaySession', undefined, { shouldValidate: true }); } })} className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" /><label htmlFor="halfDay" className="text-sm font-medium text-slate-700">Apply for half a day</label></div>
      {halfDay && <div><label className={labelClass} htmlFor="halfDaySession">Session</label><select id="halfDaySession" {...register('halfDaySession')} className={fieldClass}><option value="">Select session</option><option value="FIRST_HALF">First half</option><option value="SECOND_HALF">Second half</option></select>{errors.halfDaySession && <p className="mt-1 text-xs text-rose-600">{errors.halfDaySession.message}</p>}</div>}
    </div>
    {isEarnedLeave && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{EL_ADVANCE_NOTICE_DAYS === undefined ? 'Advance notice is required for Earned Leave. The notice period has not been configured; please confirm the required number of days with HR.' : noticeDays === null ? `Earned Leave requires ${EL_ADVANCE_NOTICE_DAYS} calendar days of advance notice.` : `Earned Leave requires ${EL_ADVANCE_NOTICE_DAYS} calendar days of advance notice. Your request is ${Math.max(noticeDays, 0)} day${Math.max(noticeDays, 0) === 1 ? '' : 's'} ahead.`}</div>}
    <div><label className={labelClass} htmlFor="leave-note">Note</label><textarea id="leave-note" rows={3} placeholder="Why do you need this leave?" {...register('note')} className={fieldClass} />{errors.note && <p className="mt-1 text-xs text-rose-600">{errors.note.message}</p>}</div>
    <div className="flex items-center justify-between gap-3"><p className="text-xs text-slate-500">{days} working day{days === 1 ? '' : 's'}{halfDay ? ' (half day)' : ' (weekends are not counted)'}</p><button type="submit" disabled={isSubmitting || leaveTypesQuery.isLoading || leaveTypesQuery.isError} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? 'Submitting...' : 'Submit application'}</button></div>
  </form>;
}
