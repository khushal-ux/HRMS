type AssetLoadingSkeletonProps = {
  variant: 'admin-table' | 'employee-cards';
  employeeView?: boolean;
};

/** Loading placeholders shaped to match the asset lists. */
export default function AssetLoadingSkeleton({ variant, employeeView = false }: AssetLoadingSkeletonProps) {
  if (variant === 'employee-cards') {
    return <div role="status" aria-label="Loading your assets" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading your assets...</span>
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3"><div className="h-10 w-10 shrink-0 rounded-lg bg-slate-200" /><div className="min-w-0 flex-1 space-y-2"><div className="h-4 w-2/3 rounded bg-slate-200" /><div className="h-3 w-1/2 rounded bg-slate-100" /></div></div>
        <div className="mt-5 grid grid-cols-2 gap-4">{Array.from({ length: 4 }, (_, fieldIndex) => <div key={fieldIndex} className="space-y-2"><div className="h-3 w-2/3 rounded bg-slate-100" /><div className="h-4 w-4/5 rounded bg-slate-200" /></div>)}</div>
        <div className="mt-5 h-8 w-28 rounded-lg bg-slate-100" />
      </div>)}
    </div>;
  }

  const columns = employeeView ? 4 : 6;
  return <div role="status" aria-label="Loading asset management list" className="overflow-hidden rounded-lg">
    <span className="sr-only">Loading assets...</span>
    <div className="overflow-x-auto"><table className={`w-full ${employeeView ? 'min-w-[760px]' : 'min-w-[900px]'} text-left text-sm`}>
      <thead className="bg-slate-50"><tr>{Array.from({ length: columns }, (_, index) => <th key={index} className="px-5 py-3"><div className="h-3 w-20 animate-pulse rounded bg-slate-200" /></th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{Array.from({ length: 5 }, (_, rowIndex) => <tr key={rowIndex} className="animate-pulse">{Array.from({ length: columns }, (_, columnIndex) => <td key={columnIndex} className="px-5 py-5"><div className={`h-4 rounded bg-slate-200 ${columnIndex === 0 ? 'w-36' : 'w-24'}`} />{columnIndex === 0 && <div className="mt-2 h-3 w-20 rounded bg-slate-100" />}</td>)}</tr>)}</tbody>
    </table></div>
  </div>;
}
