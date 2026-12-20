import { apiClient } from '../../../api/client';
import type {
  PendingDocument,
  VerifyDocumentPayload,
} from '../types/documents.types';
import { getCurrentUser, isAdminUser, isHrUser } from '../../auth/auth';

function requireDocumentReviewer() {
  const user = getCurrentUser();
  if (!user || (!isAdminUser(user) && !isHrUser(user))) throw new Error('Only HR and Admin users can review onboarding documents.');
}

interface BackendPendingDocument {
  id: string;
  file_name: string;
  category: string;
  verification_status: PendingDocument['verification_status'];
  employeeId: string;
  employee_name: string;
  doc_category: string;
  uploaded_at: string;
  file_url?: string;
}

export async function getPendingDocuments(): Promise<PendingDocument[]> {
  requireDocumentReviewer();
  const { data } = await apiClient.get<BackendPendingDocument[]>('/approvals/documents');
  if (!Array.isArray(data)) {
    throw new Error('The server returned an invalid pending-documents response.');
  }
  return data.map((document) => ({
    id: document.id,
    employeeId: document.employeeId,
    file_name: document.file_name,
    employee_name: document.employee_name,
    doc_category: document.doc_category,
    uploaded_at: document.uploaded_at,
    verification_status: document.verification_status,
    file_url: document.file_url,
  }));
}

// The backend uses separate POST routes for approval and rejection.
export async function verifyDocument({
  id,
  action,
  rejection_note,
}: VerifyDocumentPayload) {
  requireDocumentReviewer();
  const decision = action === 'VERIFY' ? 'approve' : 'reject';
  const reason = rejection_note?.trim() ?? '';
  if (action === 'REJECT' && !reason) {
    throw new Error('A rejection note is required.');
  }
  const { data } = await apiClient.post(
    `/approvals/documents/${encodeURIComponent(id)}/${decision}`,
    action === 'REJECT' ? { reason } : {},
  );
  return data;
}