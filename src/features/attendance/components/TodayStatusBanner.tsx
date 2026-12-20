import { formatTime } from '../../../utils/date';
import { useTodayStatus } from '../hooks/useAttendanceQueries';

/** Strip at the top of the dashboard: today's real status from useTodayStatus. Missing punches show "–:–". */
export function TodayStatusBanner({ employeeId }: { employeeId: string }) {
  const { data, isLoading, isError } = useTodayStatus(employeeId);

  if (isLoading) return <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  if (isError || !data) {
    return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">Could not load today&apos;s status.</div>;
  }

  const punch = (iso: string | null | undefined) => (iso ? formatTime(iso) : '–:–');
  const record = data.record;
  const statusText =
    data.dayType === 'WEEKEND' ? 'Weekend'
    : data.dayType === 'HOLIDAY' ? `Holiday${data.holidayName ? ` · ${data.holidayName}` : ''}`
    : data.dayType === 'ON_LEAVE' ? 'On approved leave'
    : record?.clock_out ? 'Day completed'
    : record?.clock_in ? (record.status === 'WFH' ? 'Working from home' : 'Working')
    : 'Not clocked in yet';

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3" aria-label="Today's status">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Today · {data.date}</p>
        <p className="text-sm font-semibold text-slate-900">{statusText}</p>
      </div>
      <div className="flex items-center gap-6 text-xs">
        <div><span className="text-slate-500">Clock in </span><strong className="text-sm text-slate-900">{punch(record?.clock_in)}</strong></div>
        <div><span className="text-slate-500">Clock out </span><strong className="text-sm text-slate-900">{punch(record?.clock_out)}</strong></div>
      </div>
    </div>
  );
}