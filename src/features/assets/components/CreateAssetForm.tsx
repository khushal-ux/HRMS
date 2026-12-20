import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { assetSchema, type AssetFormData } from '../schemas/assetSchema';

interface CreateAssetFormProps {
  onCreateAsset: (data: AssetFormData) => void;
  onCancel: () => void;
}

const inputClass = 'mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-sm font-medium text-gray-700';

export default function CreateAssetForm({ onCreateAsset, onCancel }: CreateAssetFormProps) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AssetFormData>({
    resolver: zodResolver(assetSchema),
    defaultValues: { assetType: '', assetName: '', brand: '', model: '', category: '', serialNo: '', purchaseDate: '', vendor: '', warrantyExpiry: '', location: '', notes: '' },
  });
  const error = (field: keyof AssetFormData) => errors[field]?.message;

  return (
    <form onSubmit={handleSubmit(onCreateAsset)} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div><label className={labelClass}>Asset Type<select {...register('assetType')} className={inputClass}><option value="">Select type</option><option>Laptop</option><option>Monitor</option><option>Smartphone</option><option>Workstation</option><option>Access Card</option><option>Other</option></select></label>{error('assetType') && <p className="mt-1 text-xs text-red-600">{error('assetType')}</p>}</div>
        <div><label className={labelClass}>Category<select {...register('category')} className={inputClass}><option value="">Select category</option><option>IT Equipment</option><option>Access Control</option><option>Office Equipment</option><option>Other</option></select></label>{error('category') && <p className="mt-1 text-xs text-red-600">{error('category')}</p>}</div>
        {([['assetName', 'Asset Name'], ['brand', 'Brand'], ['model', 'Model'], ['serialNo', 'Serial Number'], ['vendor', 'Vendor'], ['location', 'Location']] as const).map(([name, label]) => (
          <div key={name}><label className={labelClass}>{label}<input {...register(name)} className={inputClass} /></label>{error(name) && <p className="mt-1 text-xs text-red-600">{error(name)}</p>}</div>
        ))}
        <div><label className={labelClass}>Purchase Date<input type="date" {...register('purchaseDate')} className={inputClass} /></label>{error('purchaseDate') && <p className="mt-1 text-xs text-red-600">{error('purchaseDate')}</p>}</div>
        <div><label className={labelClass}>Purchase Cost (INR)<input type="number" min="0" step="0.01" {...register('purchaseCostINR', { valueAsNumber: true })} className={inputClass} /></label>{error('purchaseCostINR') && <p className="mt-1 text-xs text-red-600">{error('purchaseCostINR')}</p>}</div>
        <div><label className={labelClass}>Warranty Expiry<input type="date" {...register('warrantyExpiry')} className={inputClass} /></label>{error('warrantyExpiry') && <p className="mt-1 text-xs text-red-600">{error('warrantyExpiry')}</p>}</div>
      </div>
      <div><label className={labelClass}>Notes<textarea rows={3} {...register('notes')} className={inputClass} /></label></div>
      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"><Plus size={16} />Create Asset</button>
      </div>
    </form>
  );
}
