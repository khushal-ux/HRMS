import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import DocumentsTable from '../components/DocumentsTable';
import RejectNoteModal from '../components/RejectNoteModal';
import ViewDocumentModal from '../components/ViewDocumentModal';
import { getPendingDocuments, verifyDocument } from '../api/documentsApi';
import type {
  PendingDocument,
  VerifyDocumentPayload,
} from '../types/documents.types';

const QUERY_KEY = ['pending-documents'];

type Toast = { type: 'success' | 'error'; message: string } | null;

const DocumentVerificationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [rejectTarget, setRejectTarget] = useState<PendingDocument | null>(null);
  const [viewTarget, setViewTarget] = useState<PendingDocument | null>(null);
  const [toast, setToast] = useState<Toast>(null);

  const {
    data: documents = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getPendingDocuments,
  });

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const reviewMutation = useMutation({
    mutationFn: verifyDocument,

    // Optimistic update: remove the row immediately
    onMutate: async (payload: VerifyDocumentPayload) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEY });
      const previous = queryClient.getQueryData<PendingDocument[]>(QUERY_KEY);

      queryClient.setQueryData<PendingDocument[]>(QUERY_KEY, (old = []) =>
        old.filter((doc) => doc.id !== payload.id)
      );

      return { previous };
    },

    // Roll back if the request fails
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(QUERY_KEY, context.previous);
      }
      setToast({
        type: 'error',
        message: 'Could not update the document. The row has been restored.',
      });
    },

    onSuccess: (_data, payload) => {
      setToast({
        type: 'success',
        message:
          payload.action === 'VERIFY' ? 'Document verified.' : 'Document rejected.',
      });
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });

  const handleVerify = (doc: PendingDocument) => {
    reviewMutation.mutate({ id: doc.id, action: 'VERIFY' });
  };

  const handleRejectConfirm = (note: string) => {
    if (!rejectTarget) return;
    reviewMutation.mutate({
      id: rejectTarget.id,
      action: 'REJECT',
      rejection_note: note,
    });
    setRejectTarget(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Document Verification
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review uploaded onboarding documents and verify or reject them.
        </p>
      </div>

      {isLoading && (
        <p className="rounded-xl bg-white p-6 text-center text-slate-500">
          Loading documents...
        </p>
      )}

      {isError && (
        <p className="rounded-xl bg-white p-6 text-center text-red-600">
          Unable to load documents. Please try again.
        </p>
      )}

      {!isLoading && !isError && (
        <DocumentsTable
          documents={documents}
          onView={setViewTarget}
          onVerify={handleVerify}
          onReject={setRejectTarget}
        />
      )}

      {viewTarget && (
        <ViewDocumentModal
          document={viewTarget}
          onClose={() => setViewTarget(null)}
          onVerify={(doc) => {
            setViewTarget(null);
            handleVerify(doc);
          }}
          onReject={(doc) => {
            setViewTarget(null);
            setRejectTarget(doc);
          }}
        />
      )}

      {rejectTarget && (
        <RejectNoteModal
          employeeName={rejectTarget.employee_name}
          docCategory={rejectTarget.doc_category}
          onCancel={() => setRejectTarget(null)}
          onConfirm={handleRejectConfirm}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 rounded-lg px-5 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default DocumentVerificationPage;