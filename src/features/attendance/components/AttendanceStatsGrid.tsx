import type { AttendanceStatMetric } from '../types/attendance.types';

interface AttendanceStatsGridProps {
  metrics: AttendanceStatMetric[];
}

const badgeStyles: Record<AttendanceStatMetric['accentColor'], string> = {
  emerald: 'bg-emerald-50 text-emerald-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
};

const noteStyles: Record<AttendanceStatMetric['accentColor'], string> = {
  emerald: 'text-emerald-600',
  indigo: 'text-slate-500',
  violet: 'text-emerald-600',
  amber: 'text-amber-600',
};

export function AttendanceStatsGrid({ metrics }: AttendanceStatsGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {metrics.map((item) => (
        <div
          key={item.id}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">{item.title}</p>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-semibold ${badgeStyles[item.accentColor]}`}
            >
              •
            </span>
          </div>

          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {item.value}
            </span>
            <span className="text-xs text-slate-500">{item.subValue}</span>
          </div>

          <p className={`mt-3 text-xs font-medium ${noteStyles[item.accentColor]}`}>
            {item.footnote}
          </p>
        </div>
      ))}
    </div>
  );
}