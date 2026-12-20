import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Laptop, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { getAllEmployees } from '../../auth/auth';
import { useAllAssets, useAssetDetails, useAssignAsset, useCanManageAssets, useChangeAssetStatus, useCreateAsset, useCreateMaintenanceLog, useDeleteAsset, useImportAssets, useMaintenanceLogs, useReturnAsset, useSetMaintenanceOutcome, useUpdateAsset } from '../useAssets';
import AssetStatusBadge from '../components/AssetStatusBadge';
import AssetFormModal from '../components/AssetFormModal';
import AssignAssetModal from '../components/AssignAssetModal';
import ReturnAssetModal from '../components/ReturnAssetModal';
import AssetDetailsModal from '../components/AssetDetailsModal';
import AssetLoadingSkeleton from '../components/AssetLoadingSkeleton';
import ChangeAssetStatusModal from '../components/ChangeAssetStatusModal';
import AssetCsvImportModal from '../components/AssetCsvImportModal';
import AssetReportPage from './AssetReportPage';
import { useAssetLoadingSkeleton } from '../useAssetLoadingSkeleton';
import { useAssetListUrlState } from '../useAssetListUrlState';
import ModalShell from '../components/ModalShell';
import { ASSET_CATEGORIES, ASSET_STATUSES, type AssetAssignmentInput, type AssetCategory, type AssetInput, type AssetStatus, type AssetStatusTransition, type ManualAssetStatus } from '../types';
import type { AssetCsvRow } from '../csvImport';
import type { MaintenanceInput, MaintenanceOutcome } from '../types';

type Tab = 'All Assets' | 'By Employee';
type ModalState =
  | { kind: 'form'; assetId: string | null }
  | { kind: 'assign' | 'return' | 'details' | 'delete' | 'status'; assetId: string }
  | null;
type ToastState = { kind: 'success' | 'error'; message: string } | null;

const tabs: Tab[] = ['All Assets', 'By Employee'];
const filterClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
const linkButton = 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50';

/** Admin view: the whole company inventory and who holds what. */
export default function AdminAssetsPage() {
  const { isHr } = useAuth();
  const canManage = useCanManageAssets();
  const assetsQuery = useAllAssets();
  const showAssetSkeleton = useAssetLoadingSkeleton(assetsQuery.isLoading || assetsQuery.isFetching);
  const create = useCreateAsset();
  const update = useUpdateAsset();
  const assign = useAssignAsset();
  const changeStatus = useChangeAssetStatus();
  const giveBack = useReturnAsset();
  const remove = useDeleteAsset();
  const createMaintenance = useCreateMaintenanceLog();
  const setMaintenanceOutcome = useSetMaintenanceOutcome();
  const importMutation = useImportAssets();

  const { params, updateParams } = useAssetListUrlState();
  const tab: Tab = params.get('view') === 'employees' ? 'By Employee' : 'All Assets';
  const search = params.get('q') ?? '';
  const pageValue = Number(params.get('page'));
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const sizeValue = Number(params.get('pageSize'));
  const pageSize = [10, 20, 50].includes(sizeValue) ? sizeValue : 10;
  const categoryValue = params.get('category') ?? 'all';
  const category: AssetCategory | 'all' = ASSET_CATEGORIES.includes(categoryValue as AssetCategory) ? categoryValue as AssetCategory : 'all';
  const statusValue = params.get('status') ?? 'all';
  const status: AssetStatus | 'all' = ASSET_STATUSES.includes(statusValue as AssetStatus) ? statusValue as AssetStatus : 'all';
  const [modal, setModal] = useState<ModalState>(null);
  const [showReport, setShowReport] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState<ToastState>(null);
  const [showImport, setShowImport] = useState(false);
  const detailsQuery = useAssetDetails(modal?.kind === 'details' ? modal.assetId : null);
  const maintenanceQuery = useMaintenanceLogs(modal?.kind === 'details' ? modal.assetId : null);

  const setSearch = (value: string) => updateParams({ q: value || null, page: null }, true);
  const setCategory = (value: AssetCategory | 'all') => updateParams({ category: value === 'all' ? null : value, page: null });
  const setStatus = (value: AssetStatus | 'all') => updateParams({ status: value === 'all' ? null : value, page: null });
  const setPage = (value: number | ((current: number) => number)) => {
    const next = typeof value === 'function' ? value(page) : value;
    updateParams({ page: next <= 1 ? null : String(next) });
  };
  const setPageSize = (value: number) => updateParams({ pageSize: value === 10 ? null : String(value), page: null });
  const setTab = (value: Tab) => updateParams({ view: value === 'All Assets' ? null : 'employees', page: null });

  const assets = useMemo(() => assetsQuery.data ?? [], [assetsQuery.data]);
  const employees = useMemo(() => getAllEmployees(), [assetsQuery.data]);
  const employeeById = useMemo(() => new Map(employees.map((person) => [person.employeeId, person] as const)), [employees]);

  const nameOf = (employeeId: string | null): string => {
    if (!employeeId) return 'Nobody';
    const person = employeeById.get(employeeId);
    return person ? `${person.firstName} ${person.lastName}` : employeeId;
  };

  function showToast(kind: 'success' | 'error', message: string) {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), kind === 'error' ? 5000 : 3500);
  }

  const modalAsset = modal && modal.assetId ? (modal.kind === 'details' ? detailsQuery.data : undefined) ?? assets.find((item) => item.id === modal.assetId) ?? null : null;
  const assignableEmployees = employees.filter((person) => person.status !== 'Inactive');

  /* ----------------------------- derived data ----------------------------- */
  const query = search.trim().toLowerCase();
  const countOf = (target: AssetStatus) => assets.filter((item) => item.status === target).length;

  const filteredAssets = assets.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (status !== 'all' && item.status !== status) return false;
    if (!query) return true;
    const text = [item.name, item.assetTag, item.serialNumber, item.brand, item.model, item.category, item.assignedToEmployeeId ? nameOf(item.assignedToEmployeeId) : ''].join(' ').toLowerCase();
    return text.includes(query);
  });

  const employeeRows = employees
    .map((person) => ({ person, held: assets.filter((item) => item.assignedToEmployeeId === person.employeeId) }))
    // Inactive employees only show up if they still hold something that must be collected.
    .filter(({ person, held }) => person.status !== 'Inactive' || held.length > 0)
    .filter(({ person, held }) => {
      if (!query) return true;
      const text = [person.firstName, person.lastName, person.email, person.employeeId, person.department, ...held.flatMap((item) => [item.name, item.assetTag])].join(' ').toLowerCase();
      return text.includes(query);
    });

  const paginatedAssets = filteredAssets.slice((page - 1) * pageSize, page * pageSize);
  const paginatedEmployeeRows = employeeRows.slice((page - 1) * pageSize, page * pageSize);
  const totalRows = tab === 'All Assets' ? filteredAssets.length : employeeRows.length;
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  if (!canManage) return <div role="alert" className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700">Access denied. HR and Admin users only.</div>;
  if (showReport) return <AssetReportPage onBack={() => setShowReport(false)} />;

  /* ------------------------------- handlers ------------------------------- */
  const closeModal = () => setModal(null);
  const open = (kind: 'assign' | 'return' | 'details' | 'delete', assetId: string) => { setDeleteError(''); setModal({ kind, assetId }); };

  async function handleSave(input: AssetInput) {
    if (modalAsset) {
      await update.mutateAsync({ id: modalAsset.id, input });
      showToast('success', 'Asset updated.');
    } else {
      await create.mutateAsync(input);
      showToast('success', 'Asset added.');
    }
    closeModal();
  }

  async function handleAssign(input: AssetAssignmentInput) {
    if (!modalAsset) return;
    await assign.mutateAsync({ id: modalAsset.id, input });
    showToast('success', `${modalAsset.name} assigned to ${nameOf(input.employeeId)}.`);
    closeModal();
  }

  async function handleReturn(nextStatus: ManualAssetStatus) {
    if (!modalAsset) return;
    await giveBack.mutateAsync({ id: modalAsset.id, status: nextStatus });
    showToast('success', `${modalAsset.name} returned.`);
    closeModal();
  }

  async function handleDelete() {
    if (!modalAsset) return;
    try {
      await remove.mutateAsync(modalAsset.id);
      showToast('success', 'Asset deleted.');
      closeModal();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Asset could not be deleted.');
    }
  }

  async function handleStatusChange(nextStatus: AssetStatusTransition) {
    if (!modalAsset) return;
    await changeStatus.mutateAsync({ id: modalAsset.id, status: nextStatus });
    showToast('success', 'Asset status updated.');
    closeModal();
  }

  async function handleLogMaintenance(input: MaintenanceInput) {
    if (!modalAsset) return;
    await createMaintenance.mutateAsync({ assetId: modalAsset.id, input });
    showToast('success', 'Maintenance logged.');
  }

  async function handleMaintenanceOutcome(logId: string, outcome: MaintenanceOutcome) {
    if (!modalAsset) return;
    await setMaintenanceOutcome.mutateAsync({ assetId: modalAsset.id, logId, status: outcome });
    showToast('success', outcome === 'COMPLETED' ? 'Maintenance completed.' : 'Asset marked as scrapped.');
  }

  async function handleImport(file: File, rows: AssetCsvRow[]) {
    const result = await importMutation.mutateAsync({ file, rows });
    if (result.importedCount > 0) showToast('success', `${result.importedCount} asset(s) imported.`);
    return result;
  }

  const loadError = assetsQuery.isError ? 'Unable to load assets. Please try again later.' : '';
  const stats: [string, number][] = [
    ['Total assets', assets.length],
    ['Assigned', countOf('Assigned')],
    ['Available', countOf('Available')],
    ['Under repair / retired', countOf('Under Repair') + countOf('Retired')],
  ];

  return <div className="mx-auto max-w-6xl space-y-6">
    {toast && <div role={toast.kind === 'error' ? 'alert' : 'status'} className={`fixed bottom-5 right-5 z-[60] max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.kind === 'success' ? 'bg-emerald-700' : 'bg-rose-700'}`}>{toast.message}</div>}

    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-slate-900">Assets Management</h1><p className="mt-1 text-sm text-slate-500">Every company asset, and which employee holds it.</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Import CSV</button><button type="button" onClick={() => setShowReport(true)} className="rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50">Asset report</button><button type="button" onClick={() => setModal({ kind: 'form', assetId: null })} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={17} /> Add asset</button></div>
    </div>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stats.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-xl font-bold text-slate-900">{value}</p></div>)}</div>

    <div className="flex gap-1 border-b border-slate-200">{tabs.map((item) => <button key={item} type="button" onClick={() => setTab(item)} className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === item ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{item}</button>)}</div>

    {loadError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{loadError}</p>}

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold text-slate-900">{tab === 'All Assets' ? 'Company assets' : 'Assets held by each employee'}</h2>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Search assets" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === 'All Assets' ? 'Search name, tag, serial, employee...' : 'Search employee or asset...'} className={`${filterClass} w-64 max-sm:w-full`} />
          {tab === 'All Assets' && <>
            <select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value as AssetCategory | 'all')} className={filterClass}><option value="all">All categories</option>{ASSET_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}</select>
            <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as AssetStatus | 'all')} className={filterClass}><option value="all">All statuses</option>{ASSET_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </>}
        </div>
      </div>

      {showAssetSkeleton ? <AssetLoadingSkeleton variant="admin-table" employeeView={tab === 'By Employee'} />
      : tab === 'All Assets' ? (
        filteredAssets.length === 0 ? <div className="px-5 py-12 text-center"><Laptop className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-medium text-slate-700">No assets found</p><p className="mt-1 text-sm text-slate-500">Try changing the filters or add a new asset.</p></div>
        : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Asset', 'Category', 'Serial number', 'Assigned to', 'Status', 'Actions'].map((label) => <th key={label} className="px-5 py-3 font-semibold">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{paginatedAssets.map((item) => {
            const holder = item.assignedToEmployeeId ? employeeById.get(item.assignedToEmployeeId) : undefined;
            return <tr key={item.id}>
              <td className="px-5 py-4"><button type="button" onClick={() => open('details', item.id)} className="text-left font-medium text-slate-800 hover:text-indigo-700">{item.name}</button><span className="block text-xs font-normal text-slate-500">{item.assetTag}</span></td>
              <td className="px-5 py-4 text-slate-700">{item.category}</td>
              <td className="px-5 py-4 text-slate-700">{item.serialNumber}</td>
              <td className="px-5 py-4">{item.assignedToEmployeeId ? <><span className="font-medium text-slate-800">{nameOf(item.assignedToEmployeeId)}</span><span className="block text-xs text-slate-500">{holder ? `${holder.department} (${holder.employeeId})` : item.assignedToEmployeeId}</span></> : <span className="text-slate-400">Not assigned</span>}</td>
              <td className="px-5 py-4"><AssetStatusBadge status={item.status} /></td>
              <td className="px-5 py-4"><div className="flex flex-wrap items-center gap-1">
                <button type="button" onClick={() => open('details', item.id)} className={linkButton}>Details</button>
                {item.status === 'Available' && <button type="button" onClick={() => open('assign', item.id)} className={linkButton}>Assign</button>}
                {item.status === 'Assigned' && <button type="button" onClick={() => open('return', item.id)} className={linkButton}>Return</button>}
                {isHr && item.status !== 'Retired' && item.status !== 'Lost' && <button type="button" onClick={() => setModal({ kind: 'status', assetId: item.id })} className={linkButton}>Change status</button>}
                <button type="button" aria-label={`Delete ${item.name}`} title={item.status === 'Assigned' ? 'Return this asset before deleting it' : 'Delete'} disabled={item.status === 'Assigned'} onClick={() => open('delete', item.id)} className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500"><Trash2 size={15} /></button>
              </div></td>
            </tr>;
          })}</tbody></table></div>
      ) : (
        employeeRows.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">No employees match your search.</p>
        : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Employee', 'Department', 'Assets', 'Assigned assets'].map((label) => <th key={label} className="px-5 py-3 font-semibold">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{paginatedEmployeeRows.map(({ person, held }) => <tr key={person.employeeId}>
            <td className="px-5 py-4 font-medium text-slate-800">{person.firstName} {person.lastName}<span className="block text-xs font-normal text-slate-500">{person.employeeId} - {person.email}</span>{person.status === 'Inactive' && <span className="mt-1 inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">Inactive - collect assets</span>}</td>
            <td className="px-5 py-4 text-slate-700">{person.department}</td>
            <td className="px-5 py-4 font-semibold text-slate-800">{held.length}</td>
            <td className="px-5 py-4">{held.length === 0 ? <span className="text-slate-400">No assets</span> : <div className="flex flex-wrap gap-1.5">{held.map((item) => <button key={item.id} type="button" onClick={() => open('details', item.id)} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700">{item.name} ({item.assetTag})</button>)}</div>}</td>
          </tr>)}</tbody></table></div>
      )}
      {!assetsQuery.isLoading && (tab === 'All Assets' ? filteredAssets.length : employeeRows.length) > 0 && <div className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-500">Rows per page<select aria-label="Rows per page" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></label>
          <div className="flex items-center gap-1.5" aria-label="Pagination">
            <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={17} /></button>
            <span className="min-w-24 text-center text-sm font-medium text-slate-700">Page {page} <span className="font-normal text-slate-400">of</span> {pageCount}</span>
            <button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={17} /></button>
          </div>
        </div>
      </div>}
    </section>

    {modal?.kind === 'form' && <AssetFormModal key={modal.assetId ?? 'new'} asset={modalAsset} onSubmit={handleSave} onClose={closeModal} />}
    {modal?.kind === 'assign' && modalAsset && <AssignAssetModal asset={modalAsset} employees={assignableEmployees} onAssign={handleAssign} onClose={closeModal} />}
    {modal?.kind === 'return' && modalAsset && <ReturnAssetModal asset={modalAsset} holderName={nameOf(modalAsset.assignedToEmployeeId)} onConfirm={handleReturn} onClose={closeModal} />}
    {modal?.kind === 'details' && (detailsQuery.isLoading ? <ModalShell title="Asset details" titleId="asset-details-loading" onClose={closeModal}><p role="status" className="py-8 text-center text-sm text-slate-500">Loading asset details...</p></ModalShell> : detailsQuery.isError ? <ModalShell title="Asset details" titleId="asset-details-error" onClose={closeModal}><p role="alert" className="text-sm text-rose-700">Unable to load asset details.</p></ModalShell> : modalAsset && <AssetDetailsModal asset={modalAsset} showAdminInfo nameOf={nameOf} isHr={canManage} maintenanceLogs={maintenanceQuery.data ?? []} maintenanceLoading={maintenanceQuery.isLoading} maintenanceError={maintenanceQuery.isError ? 'Unable to load maintenance history.' : ''} onLogMaintenance={handleLogMaintenance} onMaintenanceOutcome={handleMaintenanceOutcome} onEdit={() => setModal({ kind: 'form', assetId: modalAsset.id })} onChangeStatus={() => setModal({ kind: 'status', assetId: modalAsset.id })} onClose={closeModal} />)}
    {modal?.kind === 'status' && modalAsset && <ChangeAssetStatusModal asset={modalAsset} onSave={handleStatusChange} onClose={closeModal} />}
    {modal?.kind === 'delete' && modalAsset && <ModalShell title="Delete asset?" titleId="delete-asset-title" onClose={closeModal}>
      <p className="text-sm text-slate-600">Delete “{modalAsset.name}” ({modalAsset.assetTag})? This action cannot be undone.</p>
      {deleteError && <p role="alert" className="mt-3 text-sm text-rose-700">{deleteError}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={closeModal} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="button" disabled={remove.isPending} onClick={() => void handleDelete()} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{remove.isPending ? 'Deleting...' : 'Delete'}</button>
      </div>
    </ModalShell>}
    {showImport && <AssetCsvImportModal onImport={handleImport} onClose={() => setShowImport(false)} />}
  </div>;
}
