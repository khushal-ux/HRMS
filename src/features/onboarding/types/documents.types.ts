export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';



export interface VerifyDocumentPayload {
  id: string;
  action: 'VERIFY' | 'REJECT';
  rejection_note?: string;
}
export interface PendingDocument {
  id: string;
  employeeId?: string;
  employee_name: string;
  doc_category: string;
  uploaded_at: string; // ISO date string
  verification_status: VerificationStatus;
  rejection_note?: string;
  file_url?: string;   // link to the uploaded file (image or PDF)
  file_name?: string;
}
export interface VerifyDocumentPayload {
  id: string;
  action: 'VERIFY' | 'REJECT';
  rejection_note?: string;
}


export interface ReuploadDocumentPayload {
  id: string;
  file: File;
}