import { useState, type FormEvent, type ReactNode } from 'react';
import ModalShell from './ModalShell';
import { todayISO } from '../../../utils/date';
import { ASSET_CATEGORIES, ASSET_CONDITIONS, MANUAL_STATUSES, type Asset, type AssetCategory, type AssetCondition, type AssetInput, type ManualAssetStatus } from '../types';

interface AssetFormModalProps {
  /** Pass an asset to edit it; leave out to add a new one. */
  asset?: Asset | null;
  onSubmit: (input: AssetInput) => Promise<unknown>;
  onClose: () => void;
}

interface FormValues {
  assetTag: string;
  name: string;
  category: AssetCategory;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: string;
  purchaseCost: string;
  warrantyUntil: string;
  condition: AssetCondition;
  status: ManualAssetStatus;
  notes: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const labelClass = 'block text-sm font-medium text-slate-700';

function initialValues(asset?: Asset | null): FormValues {
  return {
    assetTag: asset?.assetTag ?? '',
    name: asset?.name ?? '',
    category: asset?.category ?? 'Laptop',
    brand: asset?.brand ?? '',
    model: asset?.model ?? '',
    serialNumber: asset?.serialNumber ?? '',
    purchaseDate: asset?.purchaseDate ?? todayISO(),
    purchaseCost: asset ? String(asset.purchaseCost) : '',
    warrantyUntil: asset?.warrantyUntil ?? '',
    condition: asset?.condition ?? 'New',
    status: asset && (asset.status === 'Under Repair' || asset.status === 'Retired') ? asset.status : 'Available',
    notes: asset?.notes ?? '',
  };
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!values.assetTag.trim()) errors.assetTag = 'Asset tag is required (e.g. LAP-0010)';
  if (!values.serialNumber.trim()) errors.serialNumber = 'Serial number is required';
  if (!values.purchaseDate) errors.purchaseDate = 'Purchase date is required';
  const cost = Number(values.purchaseCost);
  if (values.purchaseCost.trim() === '' || Number.isNaN(cost) || cost < 0) errors.purchaseCost = 'Enter a valid cost (0 or more)';
  if (values.warrantyUntil && values.purchaseDate && values.warrantyUntil < values.purchaseDate) errors.warrantyUntil = 'Warranty cannot end before the purchase date';
  if (values.notes.length > 300) errors.notes = 'Notes cannot exceed 300 characters';
  return errors;
}

function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className={labelClass} htmlFor={htmlFor}>{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export default function AssetFormModal({ asset, onSubmit, onClose }: AssetFormModalProps) {
  const [values, setValues] = useState<FormValues>(() => initialValues(asset));
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const isAssigned = asset?.status === 'Assigned';

  function change<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setServerError('');
    try {
      await onSubmit({ ...values, purchaseCost: Number(values.purchaseCost) });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Asset could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title={asset ? 'Edit asset' : 'Add asset'} titleId="asset-form-title" onClose={onClose} widthClass="max-w-3xl">
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
        {serverError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{serverError}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Asset name" htmlFor="asset-name" error={errors.name}>
            <input id="asset-name" value={values.name} onChange={(event) => change('name', event.target.value)} placeholder="e.g. Dell Latitude 5440" className={fieldClass} />
          </Field>
          <Field label="Asset tag" htmlFor="asset-tag" error={errors.assetTag}>
            <input id="asset-tag" value={values.assetTag} onChange={(event) => change('assetTag', event.target.value)} placeholder="e.g. LAP-0010" className={fieldClass} />
          </Field>
          <Field label="Category" htmlFor="asset-category">
            <select id="asset-category" value={values.category} onChange={(event) => change('category', event.target.value as AssetCategory)} className={fieldClass}>
              {ASSET_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Serial number" htmlFor="asset-serial" error={errors.serialNumber}>
            <input id="asset-serial" value={values.serialNumber} onChange={(event) => change('serialNumber', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Brand" htmlFor="asset-brand">
            <input id="asset-brand" value={values.brand} onChange={(event) => change('brand', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Model" htmlFor="asset-model">
            <input id="asset-model" value={values.model} onChange={(event) => change('model', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Purchase date" htmlFor="asset-purchase-date" error={errors.purchaseDate}>
            <input id="asset-purchase-date" type="date" value={values.purchaseDate} onChange={(event) => change('purchaseDate', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Purchase cost (₹)" htmlFor="asset-cost" error={errors.purchaseCost}>
            <input id="asset-cost" type="number" min="0" step="0.01" value={values.purchaseCost} onChange={(event) => change('purchaseCost', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Warranty until (optional)" htmlFor="asset-warranty" error={errors.warrantyUntil}>
            <input id="asset-warranty" type="date" value={values.warrantyUntil} onChange={(event) => change('warrantyUntil', event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Condition" htmlFor="asset-condition">
            <select id="asset-condition" value={values.condition} onChange={(event) => change('condition', event.target.value as AssetCondition)} className={fieldClass}>
              {ASSET_CONDITIONS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          {isAssigned ? (
            <div>
              <span className={labelClass}>Status</span>
              <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Assigned. Return the asset to change its status.</p>
            </div>
          ) : (
            <Field label="Status" htmlFor="asset-status">
              <select id="asset-status" value={values.status} onChange={(event) => change('status', event.target.value as ManualAssetStatus)} className={fieldClass}>
                {MANUAL_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
          )}
        </div>
        <Field label="Notes (optional)" htmlFor="asset-notes" error={errors.notes}>
          <textarea id="asset-notes" rows={3} value={values.notes} onChange={(event) => change('notes', event.target.value)} className={fieldClass} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{saving ? 'Saving...' : asset ? 'Save changes' : 'Add asset'}</button>
        </div>
      </form>
    </ModalShell>
  );
}
