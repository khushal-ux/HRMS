import { useRegularizationBalance } from '../hooks/useAttendanceQueries';
import { getAttendanceErrorMessage } from '../utils/attendanceErrors';

function Meter({ label, used, quota }: { label: string; used: number; quota: number }) {
  const full = used >= quota;
  const percent = Math.min(100, Math.round((used / quota) * 100));
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className={`font-semibold ${full ? 'text-rose-600' : 'text-slate-900'}`}>{used} / {quota} used</span>
      </div>
      <div
        role="progressbar" aria-label={`${label} regularizations used`} aria-valuemin={0} aria-valuemax={quota} aria-valuenow={Math.min(used, quota)}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <div className={`h-full rounded-full transition-all ${full ? 'bg-rose-500' : 'bg-blue-600'}`} style={{ width: `${percent}%` }} />
      </div>
      {full && <p className="mt-1 text-[11px] font-medium text-rose-600">Monthly quota reached</p>}
    </div>
  );
}

/** Calls GET /attendance/regularization/balance (via useRegularizationBalance): one meter each for TYPE_A and TYPE_B. */
export function RegularizationBalanceCard({ employeeId }: { employeeId: string }) {
  const { data, isLoading, isError, error, refetch } = useRegularizationBalance(employeeId);

  if (isLoading) return <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  if (isError || !data) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
        <p>{error ? getAttendanceErrorMessage(error) : 'Could not load your regularization balance.'}</p>
        <button type="button" onClick={() => void refetch()} className="mt-2 underline">Retry</button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-base font-semibold text-slate-900">Regularization Balance</h2>
      <p className="text-xs text-slate-500">{data.quota} requests per type each month · {data.month}</p>
      <div className="mt-4 space-y-4">
        <Meter label="With times" used={data.TYPE_A.used} quota={data.quota} />
        <Meter label="No times" used={data.TYPE_B.used} quota={data.quota} />
      </div>
    </div>
  );
}