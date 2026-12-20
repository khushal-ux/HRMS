import React, { useEffect } from 'react';
import type { PendingDocument } from '../types/documents.types';

interface ViewDocumentModalProps {
  document: PendingDocument;
  onClose: () => void;
  onVerify: (doc: PendingDocument) => void;
  onReject: (doc: PendingDocument) => void;
}

const isPdf = (url: string) => url.toLowerCase().split('?')[0].endsWith('.pdf');

const ViewDocumentModal: React.FC<ViewDocumentModalProps> = ({
  document: doc,
  onClose,
  onVerify,
  onReject,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const url = doc.file_url ?? '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-doc-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <h2 id="view-doc-title" className="text-lg font-bold text-slate-900">
              {doc.doc_category}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{doc.employee_name}</p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              Open in new tab
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 p-4">
          {isPdf(url) ? (
            <iframe
              src={url}
              title={doc.file_name ?? doc.doc_category}
              className="h-[60vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <img
              src={url}
              alt={`${doc.doc_category} uploaded by ${doc.employee_name}`}
              className="mx-auto max-h-[60vh] rounded-lg border border-slate-200 bg-white object-contain"
            />
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={() => onReject(doc)}
            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => onVerify(doc)}
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            Verify
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewDocumentModal;