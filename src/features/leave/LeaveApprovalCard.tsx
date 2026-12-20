import { useState } from 'react';
import { workingDays } from './leaveStore';
import type { ApprovalLeave } from '../approvals/approvalsApi';

interface LeaveApprovalCardProps {
  request: ApprovalLeave;
  leaveTypeName: string;
  isProcessing?: boolean;
  onApprove: () => Promise<void>;
  onReject: (reason: string) => Promise<void>;
}

const dateLabel = (value?: string) => value ? new Date(value).toLocaleDateString() : '—';

export default function LeaveApprovalCard({ request, leaveTypeName, isProcessing = false, onApprove, onReject }: LeaveApprovalCardProps) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const canProcess = request.status === 'PENDING_RM' && request.approvalStage === 'RM';

  async function approve() {
    setError('');
    try { await onApprove(); } catch (actionError) { setError(actionError instanceof Error ? actionError.message : 'Approval failed. Please try again.'); }
  }

  async function reject() {
    const clean = reason.trim();
    if (!clean) { setError('Enter a rejection reason before confirming.'); return; }
    setError('');
    try { await onReject(clean); setRejecting(false); setReason(''); } catch (actionError) { setError(actionError instanceof Error ? actionError.message : 'Rejection failed. Please try again.'); }
  }

  return <>
    <tr className="align-top">
      <td className="px-4 py-4 font-medium text-slate-800">{request.employeeName}</td>
      <td className="px-4 py-4">{leaveTypeName}</td>
      <td className="whitespace-nowrap px-4 py-4">{dateLabel(request.startDate)}</td>
      <td className="whitespace-nowrap px-4 py-4">{dateLabel(request.endDate)}</td>
      <td className="px-4 py-4">{workingDays(request)}</td>
      <td className="max-w-56 px-4 py-4">{request.reason}</td>
      <td className="whitespace-nowrap px-4 py-4">{dateLabel(request.createdAt)}</td>
      <td className="px-4 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{request.status}</span></td>
      <td className="px-4 py-4"><div className="flex gap-2">{canProcess && <><button type="button" disabled={isProcessing} onClick={() => void approve()} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button type="button" disabled={isProcessing} onClick={() => { setRejecting((value) => !value); setError(''); }} className="rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">{rejecting ? 'Close' : 'Reject'}</button></>}</div></td>
    </tr>
    {rejecting && canProcess && <tr><td colSpan={9} className="bg-rose-50/50 px-4 pb-4"><label className="block text-sm font-medium text-slate-700" htmlFor={`rm-rejection-${request.id}`}>Rejection reason</label><textarea id={`rm-rejection-${request.id}`} value={reason} disabled={isProcessing} onChange={(event) => { setReason(event.target.value); setError(''); }} rows={3} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="Explain why this request is being rejected" />{error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}<div className="mt-3 flex justify-end"><button type="button" disabled={isProcessing} onClick={() => void reject()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isProcessing ? 'Submitting…' : 'Confirm Rejection'}</button></div></td></tr>}
    {error && !rejecting && <tr><td colSpan={9} className="bg-rose-50 px-4 py-2 text-sm text-rose-700" role="alert">{error}</td></tr>}
  </>;
}
