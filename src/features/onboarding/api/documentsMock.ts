import type {
  PendingDocument,
  VerificationStatus,
  VerifyDocumentPayload,
  ReuploadDocumentPayload,
} from '../types/documents.types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Generates a placeholder "scanned document" image
const sampleDoc = (title: string, owner: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">
      <rect width="600" height="800" fill="#ffffff" stroke="#cbd5e1" stroke-width="4"/>
      <rect x="40" y="40" width="520" height="70" fill="#e0e7ff"/>
      <text x="60" y="88" font-size="28" font-family="Arial" fill="#3730a3">${title}</text>
      <text x="60" y="170" font-size="20" font-family="Arial" fill="#334155">Name: ${owner}</text>
      <text x="60" y="210" font-size="20" font-family="Arial" fill="#334155">Document No: XXXX-XXXX-1234</text>
      <text x="60" y="250" font-size="20" font-family="Arial" fill="#334155">Issued: 2020-01-15</text>
      <text x="60" y="760" font-size="16" font-family="Arial" fill="#94a3b8">Sample preview (mock data)</text>
    </svg>`
  )}`;

const seedDocs: PendingDocument[] = [
  { id: 'd1', employee_name: 'Aarav Sharma', doc_category: 'Aadhaar Card', uploaded_at: '2026-11-24T09:15:00Z', verification_status: 'PENDING' },
  { id: 'd2', employee_name: 'Priya Singh', doc_category: 'PAN Card', uploaded_at: '2026-11-24T11:40:00Z', verification_status: 'PENDING' },
  { id: 'd3', employee_name: 'Rohan Verma', doc_category: 'Educational Certificate', uploaded_at: '2026-11-25T08:05:00Z', verification_status: 'PENDING' },
  { id: 'd4', employee_name: 'Simran Kaur', doc_category: 'Bank Details', uploaded_at: '2026-11-25T14:30:00Z', verification_status: 'PENDING' },
  { id: 'd5', employee_name: 'Karan Mehta', doc_category: 'Offer Letter (signed)', uploaded_at: '2026-11-26T10:00:00Z', verification_status: 'PENDING' },
  {
    id: 'd6',
    employee_name: 'Aarav Sharma',
    doc_category: 'Passport',
    uploaded_at: '2026-11-23T10:00:00Z',
    verification_status: 'REJECTED',
    rejection_note: 'Image is blurry. Please upload a clear scan showing all four corners.',
  },
];

let mockDocs: PendingDocument[] = seedDocs.map((doc) => ({
  ...doc,
  file_name: `${doc.doc_category}.svg`,
  file_url: sampleDoc(doc.doc_category, doc.employee_name),
}));

// ---------- Reviewer (HR / Admin) ----------

export const mockGetPendingDocuments = async (): Promise<PendingDocument[]> => {
  await wait(600);
  return mockDocs.filter((d) => d.verification_status === 'PENDING');
};

export const mockVerifyDocument = async ({
  id,
  action,
  rejection_note,
}: VerifyDocumentPayload) => {
  await wait(800);

  // Test rollback: set localStorage.setItem('mockFail', '1') in the browser console
  if (localStorage.getItem('mockFail') === '1') {
    throw new Error('Mock failure');
  }

  mockDocs = mockDocs.map((d) =>
    d.id === id
      ? {
          ...d,
          verification_status: (action === 'VERIFY' ? 'VERIFIED' : 'REJECTED') as VerificationStatus,
          rejection_note: action === 'REJECT' ? rejection_note : undefined,
        }
      : d
  );
  return { id };
};

// ---------- Employee (not used by the current UI, safe to keep) ----------

export const mockGetMyDocuments = async (): Promise<PendingDocument[]> => {
  await wait(600);
  return [...mockDocs];
};

export const mockReuploadDocument = async ({
  id,
  file,
}: ReuploadDocumentPayload): Promise<PendingDocument> => {
  await wait(800);

  if (localStorage.getItem('mockFail') === '1') {
    throw new Error('Mock failure');
  }

  const existing = mockDocs.find((d) => d.id === id);
  if (!existing) throw new Error('Document not found');

  const updated: PendingDocument = {
    ...existing,
    file_name: file.name,
    file_url: URL.createObjectURL(file),
    verification_status: 'PENDING',
    rejection_note: undefined,
  };

  mockDocs = mockDocs.map((d) => (d.id === id ? updated : d));
  return updated;
};