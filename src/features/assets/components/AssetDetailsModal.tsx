import { useState, type FormEvent } from 'react';
import ModalShell from './ModalShell';
import AssetStatusBadge from './AssetStatusBadge';
import { formatDisplayDate, todayISO } from '../../../utils/date';
import { MAINTENANCE_STATUS_LABELS, MAINTENANCE_TYPE_LABELS, MAINTENANCE_TYPES, type Asset, type MaintenanceInput, type MaintenanceLog, type MaintenanceOutcome, type MaintenanceType } from '../types';

interface AssetDetailsModalProps {
  asset: Asset;
  /** Admin sees purchase cost, the current holder and the full history. Employees do not. */
  showAdminInfo?: boolean;
  /** Turns an employeeId into a display name (used for the holder and the history). */
  nameOf?: (employeeId: string | null) => string;
  isHr?: boolean;
  onEdit?: () => void;
  onChangeStatus?: () => void;
  maintenanceLogs?: MaintenanceLog[];
  maintenanceLoading?: boolean;
  maintenanceError?: string;
  onLogMaintenance?: (input: MaintenanceInput) => Promise<void>;
  onMaintenanceOutcome?: (logId: string, outcome: MaintenanceOutcome) => Promise<void>;
  onClose: () => void;
}

const inr = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const dash = (value?: string | null) => (value && value.trim() ? value : '-');
const date = (value?: string | null) => (value ? formatDisplayDate(value) : '-');

export default function AssetDetailsModal({ asset, showAdminInfo = false, nameOf, isHr = false, onEdit, onChangeStatus, maintenanceLogs = [], maintenanceLoading = false, maintenanceError = '', onLogMaintenance, onMaintenanceOutcome, onClose }: AssetDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<'details' | 'maintenance'>('details');
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>('REPAIR');
  const [description, setDescription] = useState('');
  const [sentForRepairAt, setSentForRepairAt] = useState(todayISO());
  const [vendor, setVendor] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmOutcome, setConfirmOutcome] = useState<{ log: MaintenanceLog; outcome: MaintenanceOutcome } | null>(null);
  const [updatingLog, setUpdatingLog] = useState(false);
  const rows: [string, string][] = [
    ['Asset ID', asset.id],
    ['Asset tag', asset.assetTag],
    ['Category', asset.category],
    ['Brand', dash(asset.brand)],
    ['Model', dash(asset.model)],
    ['Serial number', asset.serialNumber],
    ['Condition', asset.condition],
    ['Purchase date', date(asset.purchaseDate)],
    ['Warranty until', date(asset.warrantyUntil)],
  ];
  if (asset.status !== 'Assigned') rows.push(['Assigned on', date(asset.assignedDate)]);
  if (showAdminInfo) {
    rows.splice(6, 0, ['Purchase cost', inr(asset.purchaseCost)]);
    rows.push(['Assigned to', asset.assignedToEmployeeId ? (nameOf?.(asset.assignedToEmployeeId) ?? asset.assignedToEmployeeId) : 'Nobody']);
  }

  async function submitMaintenance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onLogMaintenance) return;
    setFormError('');
    setSaving(true);
    try {
      await onLogMaintenance({ maintenanceType, description, sentForRepairAt, vendor });
      setDescription(''); setVendor(''); setShowMaintenanceForm(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Maintenance could not be logged.');
    } finally { setSaving(false); }
  }

  async function applyOutcome() {
    if (!confirmOutcome || !onMaintenanceOutcome) return;
    setUpdatingLog(true);
    try {
      await onMaintenanceOutcome(confirmOutcome.log.id, confirmOutcome.outcome);
      setConfirmOutcome(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Maintenance status could not be updated.');
      setConfirmOutcome(null);
    } finally { setUpdatingLog(false); }
  }

  return (
    <ModalShell title={asset.name} titleId="asset-details-title" onClose={onClose} widthClass="max-w-2xl">
      <div className="space-y-5">
        <div className="flex items-center gap-2"><AssetStatusBadge status={asset.status} /></div>
        {isHr && <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label="Asset details sections">
          <button type="button" role="tab" aria-selected={activeTab === 'details'} onClick={() => setActiveTab('details')} className={`border-b-2 px-3 py-2 text-sm font-medium ${activeTab === 'details' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Details</button>
          <button type="button" role="tab" aria-selected={activeTab === 'maintenance'} onClick={() => setActiveTab('maintenance')} className={`border-b-2 px-3 py-2 text-sm font-medium ${activeTab === 'maintenance' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Maintenance</button>
        </div>}
        {activeTab === 'details' && <>
        {asset.status === 'Assigned' && asset.assignedToEmployeeId && <section aria-label="Current assignment" className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
          <h3 className="text-sm font-semibold text-slate-900">Current assignment</h3>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div><dt className="text-xs font-medium text-slate-500">Employee</dt><dd className="mt-1 text-sm font-medium text-slate-900">{nameOf?.(asset.assignedToEmployeeId) ?? asset.assignedToEmployeeId}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Employee code</dt><dd className="mt-1 text-sm text-slate-900">{asset.assignedToEmployeeId}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Assigned on</dt><dd className="mt-1 text-sm text-slate-900">{date(asset.assignedDate)}</dd></div>
            {asset.assignmentCondition && <div><dt className="text-xs font-medium text-slate-500">Condition at assignment</dt><dd className="mt-1 text-sm text-slate-900">{asset.assignmentCondition}</dd></div>}
          </dl>
        </section>}
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-0.5 text-sm text-slate-900">{value}</dd></div>
          ))}
        </dl>
        {asset.notes && <div><p className="text-xs font-medium text-slate-500">Notes</p><p className="mt-0.5 text-sm text-slate-700">{asset.notes}</p></div>}
        {asset.assignmentNotes && <div><p className="text-xs font-medium text-slate-500">Assignment notes</p><p className="mt-0.5 text-sm text-slate-700">{asset.assignmentNotes}</p></div>}
        {showAdminInfo && (
          <div>
            <p className="text-sm font-semibold text-slate-900">History</p>
            {asset.history.length === 0 ? <p className="mt-2 text-sm text-slate-500">No history yet.</p> : (
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {asset.history.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="text-slate-800"><span className="font-medium">{entry.action}</span>{entry.employeeId ? ` - ${nameOf?.(entry.employeeId) ?? entry.employeeId}` : ''}{entry.note ? ` (${entry.note})` : ''}</span>
                    <span className="text-xs text-slate-500">{date(entry.date)} by {entry.by}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {isHr && <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          {asset.status !== 'Retired' && asset.status !== 'Lost' && <button type="button" onClick={onEdit} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Edit</button>}
          {asset.status !== 'Retired' && asset.status !== 'Lost' && <button type="button" onClick={onChangeStatus} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Change Status</button>}
        </div>}
        </>}
        {activeTab === 'maintenance' && isHr && <section className="space-y-4" role="tabpanel">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-slate-900">Maintenance history</h3><p className="text-xs text-slate-500">Newest records appear first.</p></div>
            <button type="button" disabled={asset.status === 'Assigned' || asset.status === 'Retired'} title={asset.status === 'Assigned' ? 'Return this asset before maintenance' : asset.status === 'Retired' ? 'Retired assets cannot be maintained' : ''} onClick={() => setShowMaintenanceForm((open) => !open)} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{showMaintenanceForm ? 'Cancel' : 'Log maintenance'}</button>
          </div>
          {formError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{formError}</p>}
          {showMaintenanceForm && <form onSubmit={(event) => void submitMaintenance(event)} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Maintenance type<select value={maintenanceType} onChange={(event) => setMaintenanceType(event.target.value as MaintenanceType)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">{MAINTENANCE_TYPES.map((type) => <option key={type} value={type}>{MAINTENANCE_TYPE_LABELS[type]}</option>)}</select></label>
            <label className="text-sm font-medium text-slate-700">Sent for repair date<input required type="date" value={sentForRepairAt} onChange={(event) => setSentForRepairAt(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Vendor<input required minLength={2} maxLength={100} value={vendor} onChange={(event) => setVendor(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea required minLength={3} maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" /></label>
            <div className="sm:col-span-2 flex justify-end"><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save maintenance log'}</button></div>
          </form>}
          {maintenanceLoading ? <p role="status" className="py-5 text-center text-sm text-slate-500">Loading maintenance history...</p>
            : maintenanceError ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{maintenanceError}</p>
            : maintenanceLogs.length === 0 ? <p className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">No maintenance records for this asset.</p>
            : <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Type', 'Description', 'Sent date', 'Vendor', 'Status', 'Action'].map((label) => <th key={label} className="px-3 py-2 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{maintenanceLogs.map((log) => <tr key={log.id}>
              <td className="px-3 py-3">{MAINTENANCE_TYPE_LABELS[log.maintenanceType]}</td><td className="max-w-56 px-3 py-3">{log.description}</td><td className="px-3 py-3">{date(log.sentForRepairAt)}</td><td className="px-3 py-3">{log.vendor}</td><td className="px-3 py-3">{MAINTENANCE_STATUS_LABELS[log.status]}</td>
              <td className="px-3 py-3">{log.status === 'IN_PROGRESS' && <div className="flex gap-1"><button type="button" onClick={() => setConfirmOutcome({ log, outcome: 'COMPLETED' })} className="rounded px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50">Complete</button><button type="button" onClick={() => setConfirmOutcome({ log, outcome: 'SCRAPPED' })} className="rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50">Scrap</button></div>}</td>
            </tr>)}</tbody></table></div>}
        </section>}
      </div>
      {confirmOutcome && <ModalShell title={confirmOutcome.outcome === 'COMPLETED' ? 'Complete maintenance?' : 'Scrap asset?'} titleId="maintenance-confirm-title" onClose={() => setConfirmOutcome(null)} widthClass="max-w-md">
        <p className="text-sm text-slate-600">{confirmOutcome.outcome === 'COMPLETED' ? 'Mark this maintenance log completed? The asset will become available.' : 'Mark this maintenance log scrapped? The asset will be retired.'}</p>
        <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={updatingLog} onClick={() => setConfirmOutcome(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">Cancel</button><button type="button" disabled={updatingLog} onClick={() => void applyOutcome()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{updatingLog ? 'Updating...' : 'Confirm'}</button></div>
      </ModalShell>}
    </ModalShell>
  );
}
