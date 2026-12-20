import type { AttendanceLogItem, LogBadgeStatus } from '../types/attendance.types';
import type { KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
interface AttendanceRequestsFeedProps {
  items: AttendanceLogItem[];
    /** Ids of rows that can be opened (e.g. regularization requests). Other rows stay plain. */
  clickableIds?: ReadonlySet<string>;
  onSelect?: (id: string) => void;
  isAddingRequest?: boolean;
  onAddRequest?: () => void;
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

export function AttendanceRequestsFeed({ items, clickableIds, onSelect, isAddingRequest = false, onAddRequest }: AttendanceRequestsFeedProps) {  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Requests created by you
          </h2>
          <p className="text-xs text-slate-500">
            Your regularization, partial-day and leave requests
          </p>
        </div>
        {onAddRequest && (
          <button
            type="button"
            aria-expanded={isAddingRequest}
            aria-controls="attendance-request-forms"
            onClick={onAddRequest}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            {isAddingRequest ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            {isAddingRequest ? 'Close form' : 'Add request'}
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {items.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">
            No requests yet.
          </p>
        )}
                {items.map((item) => {
          const clickable = Boolean(onSelect && clickableIds?.has(item.id));
          return (
          <div
            key={item.id}
            {...(clickable
              ? {
                  role: 'button',
                  tabIndex: 0,
                  title: 'View approval status',
                  onClick: () => onSelect?.(item.id),
                  onKeyDown: (event: KeyboardEvent) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect?.(item.id);
                    }
                  },
                }
              : {})}
            className={`flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 ${clickable ? 'cursor-pointer transition hover:border-blue-200 hover:bg-blue-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500' : ''}`}          >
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
       );
        })}
      </div>
    </div>
  );
}