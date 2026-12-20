import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('../../api/client', () => ({
  apiClient: { get: mockGet, post: mockPost },
}));

vi.mock('../../features/auth/auth', () => ({
  getCurrentUser: () => ({ id: 'hr-1', employeeId: 'hr-1' }),
  isAdminUser: () => false,
  isHrUser: () => true,
}));

import { getPendingDocuments, verifyDocument } from '../../features/onboarding/api/documentsApi';

describe('onboarding document review API', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset().mockResolvedValue({});
  });

  it('loads pending documents from the review endpoint and maps its fields', async () => {
    mockGet.mockResolvedValue({
      data: [{
        id: '15',
        file_name: 'aadhaar.pdf',
        category: 'aadhaar',
        verification_status: 'PENDING',
        employee_name: 'Asha Verma',
        doc_category: 'aadhaar',
        uploaded_at: '2026-12-01T10:00:00Z',
        file_url: 'https://storage.example/aadhaar.pdf',
      }],
    });

    await expect(getPendingDocuments()).resolves.toEqual([{
      id: '15',
      file_name: 'aadhaar.pdf',
      employee_name: 'Asha Verma',
      doc_category: 'aadhaar',
      uploaded_at: '2026-12-01T10:00:00Z',
      verification_status: 'PENDING',
      file_url: 'https://storage.example/aadhaar.pdf',
    }]);
    expect(mockGet).toHaveBeenCalledWith('/approvals/documents');
  });

  it('uses the backend approve/reject route and request shape', async () => {
    await verifyDocument({ id: '15', action: 'VERIFY' });
    await verifyDocument({
      id: '16',
      action: 'REJECT',
      rejection_note: '  Image is unreadable.  ',
    });

    expect(mockPost).toHaveBeenNthCalledWith(
      1,
      '/approvals/documents/15/approve',
      {},
    );
    expect(mockPost).toHaveBeenNthCalledWith(
      2,
      '/approvals/documents/16/reject',
      { reason: 'Image is unreadable.' },
    );
  });

  it('does not send a rejection without a reason', async () => {
    await expect(verifyDocument({
      id: '16',
      action: 'REJECT',
      rejection_note: ' ',
    })).rejects.toThrow('A rejection note is required.');

    expect(mockPost).not.toHaveBeenCalled();
  });
});
