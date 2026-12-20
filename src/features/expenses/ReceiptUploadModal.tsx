import { useState } from 'react';
import { uploadReceipt } from './expensesApi';

interface ReceiptUploadModalProps {
  onUploaded: (s3URL: string, fileName: string) => void;
  onClose: () => void;
}

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export default function ReceiptUploadModal({ onUploaded, onClose }: ReceiptUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  function selectFile(nextFile: File | null) {
    setError('');
    if (!nextFile) { setFile(null); return; }
    if (!ACCEPTED_TYPES.includes(nextFile.type)) { setFile(null); setError('Choose a PDF, JPG, PNG, or WebP receipt.'); return; }
    if (nextFile.size > MAX_SIZE) { setFile(null); setError('Receipt files must be 10 MB or smaller.'); return; }
    setFile(nextFile);
  }

  async function submit() {
    if (!file) { setError('Choose a receipt file to upload.'); return; }
    setUploading(true);
    setError('');
    try {
      const result = await uploadReceipt(file, setProgress);
      onUploaded(result.s3URL, file.name);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Receipt upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !uploading) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="receipt-upload-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
      <h2 id="receipt-upload-title" className="text-lg font-semibold text-slate-900">Upload receipt</h2>
      <p className="mt-1 text-sm text-slate-500">PDF or image, up to 10 MB.</p>
      <label htmlFor="receipt-file" className="mt-5 block text-sm font-medium text-slate-700">Receipt file</label>
      <input id="receipt-file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => selectFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-medium file:text-indigo-700" />
      {file && <p className="mt-2 truncate text-xs text-slate-500">{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</p>}
      {uploading && <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-slate-500"><span>Uploading</span><span>{progress}%</span></div><progress aria-label="Receipt upload progress" max={100} value={progress} className="h-2 w-full accent-indigo-600" /></div>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-2"><button type="button" disabled={uploading} onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Cancel</button><button type="button" disabled={uploading} onClick={() => void submit()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{uploading ? 'Uploading…' : 'Upload receipt'}</button></div>
    </section>
  </div>;
}
