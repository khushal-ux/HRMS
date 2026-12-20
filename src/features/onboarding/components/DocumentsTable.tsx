import React from 'react';
import type { PendingDocument } from '../types/documents.types';

interface DocumentsTableProps {
  documents: PendingDocument[];
  onView: (doc: PendingDocument) => void;
  onVerify: (doc: PendingDocument) => void;
  onReject: (doc: PendingDocument) => void;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const DocumentsTable: React.FC<DocumentsTableProps> = ({
  documents,
  onView,
  onVerify,
  onReject,
}) => {
  if (documents.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500">
        No documents are waiting for verification.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="px-4 py-3 font-semibold">Employee</th>
            <th className="px-4 py-3 font-semibold">Document category</th>
            <th className="px-4 py-3 font-semibold">Uploaded at</th>
            <th className="px-4 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {documents.map((doc) => (
            <tr key={doc.id}>
              <td className="px-4 py-3 font-medium text-slate-900">
                {doc.employee_name}
              </td>
              <td className="px-4 py-3 text-slate-700">{doc.doc_category}</td>
              <td className="px-4 py-3 text-slate-500">
                {formatDate(doc.uploaded_at)}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onView(doc)}
                    disabled={!doc.file_url}
                    title={doc.file_url ? 'View document' : 'No file available'}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => onVerify(doc)}
                    className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => onReject(doc)}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Reject
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default DocumentsTable;