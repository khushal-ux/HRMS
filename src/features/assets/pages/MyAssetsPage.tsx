import { useEffect, useMemo, useState } from 'react';
import { Laptop } from 'lucide-react';
import { useMyAssets } from '../useAssets';
import AssetDetailsModal from '../components/AssetDetailsModal';
import AssetLoadingSkeleton from '../components/AssetLoadingSkeleton';
import { useAssetLoadingSkeleton } from '../useAssetLoadingSkeleton';
import { formatDisplayDate } from '../../../utils/date';

/** Every signed-in employee: only the company assets assigned to them. */
export default function MyAssetsPage() {
  const assetsQuery = useMyAssets();
  const showAssetSkeleton = useAssetLoadingSkeleton(assetsQuery.isLoading || assetsQuery.isFetching);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const assets = useMemo(() => assetsQuery.data ?? [], [assetsQuery.data]);
  const query = debouncedSearch.trim().toLowerCase();
  const visible = assets.filter((item) => !query || [item.name, item.assetTag, item.category, item.brand, item.model, item.serialNumber].join(' ').toLowerCase().includes(query));
  const selected = assets.find((item) => item.id === selectedId) ?? null;
  const latestAssigned = assets.map((item) => item.assignedDate ?? '').sort().at(-1) ?? '';
  const stats: [string, string][] = [
    ['Assets assigned to you', String(assets.length)],
    ['Categories', String(new Set(assets.map((item) => item.category)).size)],
    ['Most recent assignment', latestAssigned ? formatDisplayDate(latestAssigned) : '-'],
  ];

  return <div className="mx-auto max-w-6xl space-y-6">
    <div><h1 className="text-2xl font-bold text-slate-900">My Assets</h1><p className="mt-1 text-sm text-slate-500">Company equipment currently assigned to you.</p></div>

    <div className="grid gap-4 sm:grid-cols-3">{stats.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-xl font-bold text-slate-900">{value}</p></div>)}</div>

    {assetsQuery.isError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Unable to load your assets. Please try again later.</p>}

    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Your equipment</h2>
        <input aria-label="Search my assets" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, tag, serial..." className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm max-sm:w-full" />
      </div>

      {showAssetSkeleton ? <AssetLoadingSkeleton variant="employee-cards" />
      : assets.length === 0 ? <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center"><Laptop className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-medium text-slate-700">No assets assigned to you yet</p><p className="mt-1 text-sm text-slate-500">When a laptop, phone or other equipment is assigned to you, it will show up here.</p></div>
      : visible.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">No assets match your search.</p>
      : <div className="grid gap-4 md:grid-cols-2">{visible.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Laptop size={20} /></div>
            <div className="min-w-0"><h3 className="truncate font-semibold text-slate-900">{item.name}</h3><p className="text-xs text-slate-500">{item.assetTag} - {item.category}</p></div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs font-medium text-slate-500">Serial number</dt><dd className="mt-0.5 break-all text-slate-800">{item.serialNumber}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Condition</dt><dd className="mt-0.5 text-slate-800">{item.condition}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Assigned on</dt><dd className="mt-0.5 text-slate-800">{item.assignedDate ? formatDisplayDate(item.assignedDate) : '-'}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Warranty until</dt><dd className="mt-0.5 text-slate-800">{item.warrantyUntil ? formatDisplayDate(item.warrantyUntil) : '-'}</dd></div>
          </dl>
          <button type="button" onClick={() => setSelectedId(item.id)} className="mt-4 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50">View details</button>
        </article>)}</div>}
    </section>

    {selected && <AssetDetailsModal asset={selected} onClose={() => setSelectedId(null)} />}
  </div>;
}
