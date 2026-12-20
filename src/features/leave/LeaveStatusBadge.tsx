import type { LeaveStatus, LeaveStatusCode } from './types';

type BadgeStatus = LeaveStatus | LeaveStatusCode;
const styles: Record<LeaveStatusCode, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
};
const labels: Record<LeaveStatusCode, string> = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled' };

export default function LeaveStatusBadge({ status }: { status?: BadgeStatus }) {
  const code = (status ?? 'Pending').toLocaleUpperCase();
  const style = code.startsWith('PENDING') ? styles.PENDING : styles[code as LeaveStatusCode] ?? styles.CANCELLED;
  const label = code === 'PENDING_RM' ? 'Pending RM' : code === 'PENDING_HR' ? 'Pending HR' : code === 'PENDING_MD' ? 'Pending MD' : labels[code as LeaveStatusCode] ?? status ?? 'Pending';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>{label}</span>;
}
