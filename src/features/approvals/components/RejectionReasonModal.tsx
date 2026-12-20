import { useState } from 'react';

export interface RejectionReasonModalProps {
  employeeName: string;
  requestType: string;
  isSubmitting?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

export default function RejectionReasonModal({ employeeName, requestType, isSubmitting = false, error, onCancel, onConfirm }: RejectionReasonModalProps) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');
  async function submit() {
    const clean = reason.trim();
    if (!clean) { setValidationError('Enter a reason for rejection.'); return; }
    setValidationError('');
    try { await onConfirm(clean); } catch { /* The caller keeps the dialog open and supplies the request error. */ }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSubmitting) onCancel(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="rejection-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
      <h2 id="rejection-title" className="text-lg font-semibold text-slate-900">Reject Request</h2>
      <p className="mt-2 text-sm text-slate-600">Rejecting {requestType} for <strong>{employeeName}</strong>.</p>
      <label htmlFor="rejection-reason" className="mt-5 block text-sm font-medium text-slate-700">Rejection Reason</label>
      <textarea id="rejection-reason" rows={4} value={reason} disabled={isSubmitting} onChange={(event) => { setReason(event.target.value); setValidationError(''); }} className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
      {(validationError || error) && <p role="alert" className="mt-2 text-sm text-rose-700">{validationError || error}</p>}
      <div className="mt-6 flex justify-end gap-2"><button type="button" disabled={isSubmitting} onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Cancel</button><button type="button" disabled={isSubmitting} onClick={() => void submit()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? 'Submitting...' : 'Confirm Rejection'}</button></div>
    </section>
  </div>;
}
