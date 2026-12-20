import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { useCancelLeave, useLeaveTypes, usePendingLeave } from './useLeave';
import { workingDays } from './leaveStore';
import { formatDisplayDate } from '../../utils/date';
import type { LeaveApplication } from './types';

export default function PendingLeaveList() {
  const pending = usePendingLeave();
  const types = useLeaveTypes();
  const cancel = useCancelLeave();
  const [selected, setSelected] = useState<LeaveApplication | null>(null);
  async function confirmCancel() {
    if (!selected) return;
    await cancel.mutateAsync(selected.id);
    setSelected(null);
  }

  return <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Pending leave</h2><p className="mt-1 text-sm text-slate-500">Applications waiting for approval</p></div>
    {pending.isLoading || types.isLoading ? <p className="px-5 py-8 text-center text-sm text-slate-500">Loading pending leave...</p>
    : pending.isError || types.isError ? <p role="alert" className="px-5 py-8 text-center text-sm text-rose-700">Unable to load pending leave. Please try again.</p>
    : (pending.data ?? []).length === 0 ? <div className="px-5 py-10 text-center"><CalendarDays className="mx-auto text-slate-300" size={28} /><p className="mt-2 text-sm text-slate-600">No pending leave applications.</p></div>
    : <div className="grid gap-3 p-4 sm:grid-cols-2">{pending.data?.map((item) => <article key={item.id} className="rounded-lg border border-slate-200 p-4">
      <p className="font-semibold text-slate-900">{types.data?.find((type) => type.id === item.leaveTypeId)?.name ?? 'Leave'}</p>
      <p className="mt-2 text-sm text-slate-600">{formatDisplayDate(item.startDate)} – {formatDisplayDate(item.endDate)}</p>
      <p className="mt-1 text-xs text-slate-500">{workingDays(item)} working day{workingDays(item) === 1 ? '' : 's'}</p>
      <button type="button" onClick={() => { setSelected(item); cancel.reset(); }} className="mt-4 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50">Cancel</button>
    </article>)}</div>}
    {cancel.isError && !selected && <p role="alert" className="border-t border-rose-100 px-5 py-3 text-sm text-rose-700">{cancel.error?.message || 'Leave could not be cancelled.'}</p>}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="cancel-leave-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
      <h3 id="cancel-leave-title" className="text-lg font-semibold text-slate-900">Cancel this leave request?</h3><p className="mt-2 text-sm text-slate-600">Cancel your {types.data?.find((type) => type.id === selected.leaveTypeId)?.name ?? 'leave'} application for {formatDisplayDate(selected.startDate)} – {formatDisplayDate(selected.endDate)}?</p>
      {cancel.isError && <p role="alert" className="mt-3 text-sm text-rose-700">{cancel.error?.message || 'Leave could not be cancelled.'}</p>}
      <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Keep application</button><button type="button" disabled={cancel.isPending} onClick={() => void confirmCancel()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{cancel.isPending ? 'Cancelling...' : 'Confirm cancel'}</button></div>
    </section></div>}
  </section>;
}
