import { useState, type FormEvent } from 'react';
import ModalShell from './ModalShell';
import type { Asset, AssetStatusTransition } from '../types';

interface ChangeAssetStatusModalProps {
  asset: Asset;
  onSave: (status: AssetStatusTransition) => Promise<unknown>;
  onClose: () => void;
}

export default function ChangeAssetStatusModal({ asset, onSave, onClose }: ChangeAssetStatusModalProps) {
  const assigned = asset.status === 'Assigned';
  const [status, setStatus] = useState<AssetStatusTransition>(assigned ? 'Lost' : 'Retired');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assigned && status === 'Retired') return;
    setSaving(true);
    setError('');
    try { await onSave(status); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Status could not be changed.'); }
    finally { setSaving(false); }
  }

  return <ModalShell title="Change asset status" titleId="change-asset-status-title" onClose={onClose}>
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <p className="text-sm text-slate-600">Choose a final status for <span className="font-semibold text-slate-900">{asset.name}</span>.</p>
      {assigned && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-900">This asset is currently ASSIGNED — unassign before retiring it.</p>}
      <label htmlFor="asset-status" className="block text-sm font-medium text-slate-700">Status
        <select id="asset-status" value={status} onChange={(event) => setStatus(event.target.value as AssetStatusTransition)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800">
          {!assigned && <option value="Retired">RETIRED</option>}
          {assigned && <option value="Retired" disabled>RETIRED (unassign first)</option>}
          <option value="Lost">LOST</option>
        </select>
      </label>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button><button type="submit" disabled={saving || (assigned && status === 'Retired') || status === asset.status} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save status'}</button></div>
    </form>
  </ModalShell>;
}
