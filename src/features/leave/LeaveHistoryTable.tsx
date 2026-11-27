import { formatDisplayDate } from '../../utils/date';
import { workingDays } from './leaveStore';
import LeaveStatusBadge from './LeaveStatusBadge';
import type { LeaveApplication, LeaveType } from './types';

interface Props {
  records: LeaveApplication[];
  leaveTypes: LeaveType[];
  isLoading: boolean;
}

export default function LeaveHistoryTable({ records, leaveTypes, isLoading }: Props) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Type', 'From', 'To', 'Days', 'Status', 'Created at'].map((heading) => <th key={heading} className="px-5 py-3 font-semibold">{heading}</th>)}</tr></thead>
    {isLoading ? <tbody className="divide-y divide-slate-100" aria-label="Loading leave history">{Array.from({ length: 5 }, (_, index) => <tr key={index}>{Array.from({ length: 6 }, (_, cell) => <td key={cell} className="px-5 py-5"><span className="block h-4 animate-pulse rounded bg-slate-100" /></td>)}</tr>)}</tbody>
    : records.length === 0 ? <tbody><tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">No leave applications match these filters.</td></tr></tbody>
    : <tbody className="divide-y divide-slate-100">{records.map((item) => <tr key={item.id} className="text-slate-700">
      <td className="px-5 py-4 font-medium text-slate-900">{leaveTypes.find((type) => type.id === item.leaveTypeId)?.name ?? 'Leave'}</td>
      <td className="whitespace-nowrap px-5 py-4">{formatDisplayDate(item.startDate)}</td><td className="whitespace-nowrap px-5 py-4">{formatDisplayDate(item.endDate)}</td>
      <td className="px-5 py-4">{workingDays(item)}</td><td className="px-5 py-4"><LeaveStatusBadge status={item.status} /></td>
      <td className="whitespace-nowrap px-5 py-4">{item.createdAt ? formatDisplayDate(item.createdAt) : '—'}</td>
    </tr>)}</tbody>}
  </table></div>;
}
