import { useState, type FormEvent } from 'react';
import ModalShell from './ModalShell';
import { MANUAL_STATUSES, type Asset, type ManualAssetStatus } from '../types';

interface ReturnAssetModalProps {
  asset: Asset;
  holderName: string;
  onConfirm: (status: ManualAssetStatus) => Promise<unknown>;
  onClose: () => void;
}

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export default function ReturnAssetModal({ asset, holderName, onConfirm, onClose }: ReturnAssetModalProps) {
  const [status, setStatus] = useState<ManualAssetStatus>('Available');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onConfirm(status);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Asset could not be returned.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Return asset" titleId="return-asset-title" onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
        <p className="text-sm text-slate-600">Take <span className="font-semibold text-slate-800">{asset.name}</span> ({asset.assetTag}) back from <span className="font-semibold text-slate-800">{holderName}</span>.</p>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <div>
          <label htmlFor="return-status" className="block text-sm font-medium text-slate-700">Status after return</label>
          <select id="return-status" value={status} onChange={(event) => setStatus(event.target.value as ManualAssetStatus)} className={fieldClass}>
            {MANUAL_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{saving ? 'Returning...' : 'Confirm return'}</button>
        </div>
      </form>
    </ModalShell>
  );
}
