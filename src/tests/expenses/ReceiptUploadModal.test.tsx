
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReceiptUploadModal from '../../features/expenses/ReceiptUploadModal';

// Create mock API function
const { mockUploadReceipt } = vi.hoisted(() => ({
  mockUploadReceipt: vi.fn(),
}));

vi.mock('../../features/expenses/expensesApi', () => ({
  uploadReceipt: mockUploadReceipt,
}));

const mockOnUploaded = vi.fn();
const mockOnClose = vi.fn();

function renderModal() {
  return render(
    <ReceiptUploadModal
      onUploaded={mockOnUploaded}
      onClose={mockOnClose}
    />,
  );
}

function createValidFile() {
  return new File(['receipt content'], 'receipt.pdf', {
    type: 'application/pdf',
  });
}

describe('ReceiptUploadModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should show an error for files larger than 10 MB', async () => {
    const user = userEvent.setup();
    renderModal();

    const largeFile = new File(
      [new Uint8Array(10 * 1024 * 1024 + 1)],
      'large-receipt.pdf',
      { type: 'application/pdf' },
    );

    await user.upload(screen.getByLabelText('Receipt file'), largeFile);

    expect(
      screen.getByText('Receipt files must be 10 MB or smaller.'),
    ).toBeInTheDocument();

    expect(mockUploadReceipt).not.toHaveBeenCalled();
  });

  it('should show upload progress for a valid file', async () => {
    const user = userEvent.setup();

    let resolveUpload!: (value: { s3URL: string }) => void;

    mockUploadReceipt.mockImplementation(
      (_file, onProgress) => {
        onProgress(40);

        return new Promise((resolve) => {
          resolveUpload = resolve;
        });
      },
    );

    renderModal();

    const file = createValidFile();

    await user.upload(screen.getByLabelText('Receipt file'), file);
    await user.click(screen.getByRole('button', { name: 'Upload receipt' }));

    expect(await screen.findByText('40%')).toBeInTheDocument();

    expect(screen.getByRole('progressbar', {
      name: 'Receipt upload progress',
    })).toHaveAttribute('value', '40');

    resolveUpload({ s3URL: 'https://example.com/receipt.pdf' });

    await waitFor(() => {
      expect(mockOnUploaded).toHaveBeenCalledWith(
        'https://example.com/receipt.pdf',
        'receipt.pdf',
      );
    });
  });

  it('should pass the returned s3URL and filename to the parent', async () => {
    const user = userEvent.setup();

    mockUploadReceipt.mockResolvedValue({
      s3URL: 'https://example.com/uploaded-receipt.pdf',
    });

    renderModal();

    const file = createValidFile();

    await user.upload(screen.getByLabelText('Receipt file'), file);
    await user.click(screen.getByRole('button', { name: 'Upload receipt' }));

    await waitFor(() => {
      expect(mockOnUploaded).toHaveBeenCalledWith(
        'https://example.com/uploaded-receipt.pdf',
        'receipt.pdf',
      );
    });

    expect(mockUploadReceipt).toHaveBeenCalledWith(
      file,
      expect.any(Function),
    );
  });
});
