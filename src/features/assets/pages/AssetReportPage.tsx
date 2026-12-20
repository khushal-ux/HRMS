import { useMemo, useState } from 'react';
import { useAllAssets } from '../useAssets';
import AssetStatusBadge from '../components/AssetStatusBadge';
import { ASSET_CATEGORIES, ASSET_STATUSES, type Asset, type AssetCategory, type AssetStatus } from '../types';
import { todayISO } from '../../../utils/date';
import { getAllEmployees } from '../../auth/auth';

interface AssetReportPageProps { onBack: () => void; }

const dayMs = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) => Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs);
const fieldClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700';
const summary = [
  { label: 'Total assets', status: 'all', tone: 'text-slate-900' },
  { label: 'Available', status: 'Available', tone: 'text-emerald-700' },
  { label: 'Assigned', status: 'Assigned', tone: 'text-indigo-700' },
  { label: 'Under Repair', status: 'Under Repair', tone: 'text-amber-700' },
  { label: 'Retired', status: 'Retired', tone: 'text-slate-600' },
] as const;

function warrantyDays(asset: Asset, today: string): number | null {
  if (!asset.warrantyUntil) return null;
  const left = daysBetween(today, asset.warrantyUntil);
  return left >= 0 && left <= 30 ? left : null;
}

export default function AssetReportPage({ onBack }: AssetReportPageProps) {
  const assetsQuery = useAllAssets();
  const assets = assetsQuery.data ?? [];
  const employeeNames = useMemo(() => new Map(getAllEmployees().map((employee) => [employee.employeeId, `${employee.firstName} ${employee.lastName}`])), []);
  const today = todayISO();
  const [type, setType] = useState('all');
  const [category, setCategory] = useState<AssetCategory | 'all'>('all');
  const [status, setStatus] = useState<AssetStatus | 'all'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const types = useMemo(() => [...new Set(assets.map((asset) => asset.name))].sort(), [assets]);
  const filtered = assets.filter((asset) =>
    (type === 'all' || asset.name === type) &&
    (category === 'all' || asset.category === category) &&
    (status === 'all' || asset.status === status) &&
    (!fromDate || asset.purchaseDate >= fromDate) &&
    (!toDate || asset.purchaseDate <= toDate),
  );
  const dueSoon = filtered
    .map((asset) => ({ asset, days: warrantyDays(asset, today) }))
    .filter((item): item is { asset: Asset; days: number } => item.days !== null)
    .sort((a, b) => a.days - b.days);

  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><button type="button" onClick={onBack} className="mb-2 text-sm font-medium text-indigo-700 hover:text-indigo-900">← Back to Asset Management</button><h1 className="text-2xl font-bold text-slate-900">Asset Report</h1><p className="mt-1 text-sm text-slate-500">Inventory summary, filtered asset records, and upcoming warranty expiries.</p></div>
    </div>

    <section aria-label="Asset report filters" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
      <label className="text-xs font-semibold text-slate-600">Type<select aria-label="Filter by type" value={type} onChange={(event) => setType(event.target.value)} className={`${fieldClass} mt-1 block w-full`}><option value="all">All types</option>{types.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Category<select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value as AssetCategory | 'all')} className={`${fieldClass} mt-1 block w-full`}><option value="all">All categories</option>{ASSET_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Status<select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as AssetStatus | 'all')} className={`${fieldClass} mt-1 block w-full`}><option value="all">All statuses</option>{ASSET_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Purchase date from<input aria-label="Date range start" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className={`${fieldClass} mt-1 block w-full`} /></label>
      <label className="text-xs font-semibold text-slate-600">Purchase date to<input aria-label="Date range end" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={`${fieldClass} mt-1 block w-full`} /></label>
    </section>

    {assetsQuery.isError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Unable to load the asset report.</p>}
    <section aria-label="Asset summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {summary.map((card) => <article key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{card.label}</p><p className={`mt-1 text-2xl font-bold ${card.tone}`}>{card.status === 'all' ? filtered.length : filtered.filter((asset) => asset.status === card.status).length}</p></article>)}
    </section>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Asset details</h2><p className="mt-1 text-xs text-slate-500">Showing {filtered.length} asset{filtered.length === 1 ? '' : 's'}</p></div>
      {assetsQuery.isLoading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Loading assets…</p> : filtered.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No assets match these filters.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Asset', 'Tag', 'Type', 'Category', 'Status', 'Purchase date', 'Warranty until', 'Assigned to'].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((asset) => <tr key={asset.id}><td className="px-4 py-3 font-medium text-slate-800">{asset.name}</td><td className="px-4 py-3 font-mono text-xs text-slate-600">{asset.assetTag}</td><td className="px-4 py-3 text-slate-700">{asset.name}</td><td className="px-4 py-3 text-slate-700">{asset.category}</td><td className="px-4 py-3"><AssetStatusBadge status={asset.status} /></td><td className="px-4 py-3 text-slate-700">{asset.purchaseDate || '—'}</td><td className="px-4 py-3 text-slate-700">{asset.warrantyUntil || '—'}</td><td className="px-4 py-3 text-slate-700">{asset.assignedToEmployeeId ?? 'Unassigned'}</td></tr>)}</tbody></table></div>}
    </section>

    <section className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
      <div className="border-b border-amber-100 bg-amber-50 px-5 py-4"><h2 className="font-semibold text-amber-950">Warranty expires within 30 days</h2><p className="mt-1 text-xs text-amber-800">Upcoming expiries among the filtered assets.</p></div>
      {dueSoon.length === 0 ? <p className="p-6 text-sm text-slate-500">No warranties expire within the next 30 days.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-amber-50 text-xs uppercase text-amber-900"><tr><th className="px-5 py-3 font-semibold">Asset</th><th className="px-5 py-3 font-semibold">Assigned to</th><th className="px-5 py-3 text-right font-semibold">Warranty expiry</th></tr></thead><tbody className="divide-y divide-amber-100">{dueSoon.map(({ asset, days }) => <tr key={asset.id} className="bg-amber-50/50"><td className="px-5 py-3"><p className="font-medium text-slate-900">{asset.name} <span className="font-mono text-xs text-slate-500">{asset.assetTag}</span></p><p className="mt-0.5 text-xs text-amber-900">Expires {asset.warrantyUntil}</p></td><td className="px-5 py-3 text-slate-700">{asset.assignedToEmployeeId ? employeeNames.get(asset.assignedToEmployeeId) ?? asset.assignedToEmployeeId : 'Unassigned'}</td><td className="px-5 py-3 text-right"><span className="inline-flex rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">{days} {days === 1 ? 'day' : 'days'} left</span></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
