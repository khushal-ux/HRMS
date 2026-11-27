import type { AttendanceLogItem, LogBadgeStatus } from '../types/attendance.types';

interface AttendanceRequestsFeedProps {
  items: AttendanceLogItem[];
}

const statusPillClass: Record<LogBadgeStatus, string> = {
  Pending: 'bg-amber-50 text-amber-700',
  Approved: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-rose-50 text-rose-700',
  Cancelled: 'bg-slate-100 text-slate-500',
};

const iconBoxClass: Record<AttendanceLogItem['tone'], string> = {
  amber: 'bg-amber-50 text-amber-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  rose: 'bg-rose-50 text-rose-600',
  slate: 'bg-slate-100 text-slate-500',
};

export function AttendanceRequestsFeed({ items }: AttendanceRequestsFeedProps) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Requests &amp; Leave
          </h2>
          <p className="text-xs text-slate-500">
            Regularizations, partial-day and leave requests
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {items.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">
            No requests yet.
          </p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${iconBoxClass[item.tone]}`}
              >
                •
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
                <p className="mt-1 text-[11px] text-slate-400">{item.stageOrMeta}</p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusPillClass[item.status]}`}
            >
              {item.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}