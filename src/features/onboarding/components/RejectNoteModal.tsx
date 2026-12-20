import React, { useEffect, useState } from 'react';

interface RejectNoteModalProps {
  employeeName: string;
  docCategory: string;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}

const RejectNoteModal: React.FC<RejectNoteModalProps> = ({
  employeeName,
  docCategory,
  onCancel,
  onConfirm,
}) => {
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);

  const isEmpty = note.trim().length === 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const handleSubmit = () => {
    setTouched(true);
    if (isEmpty) return;
    onConfirm(note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="reject-title" className="text-lg font-bold text-slate-900">
          Reject document
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {employeeName} · {docCategory}
        </p>

        <label
          htmlFor="rejection-note"
          className="mt-4 block text-sm font-semibold text-slate-700"
        >
          Reason for rejection
        </label>
        <textarea
          id="rejection-note"
          rows={4}
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="Tell the employee what to fix before re-uploading"
          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
            touched && isEmpty
              ? 'border-red-400 focus:ring-red-200'
              : 'border-slate-200 focus:ring-indigo-200'
          }`}
        />
        {touched && isEmpty && (
          <p className="mt-1 text-xs text-red-600">
            A rejection note is required.
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={touched && isEmpty}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reject document
          </button>
        </div>
      </div>
    </div>
  );
};

export default RejectNoteModal;