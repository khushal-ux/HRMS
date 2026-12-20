import axios from 'axios';
import { getErrorMessage } from '../../utils/apiError';
import { addAsset, assignAsset, changeAssetStatus, patchAsset, readAllAssets, readMyAssets, removeAsset, returnAsset } from './assetStore';
import { addMaintenanceLog, readMaintenanceLogs, updateMaintenanceStatus } from './maintenanceStore';
import type { AssetCsvRow, AssetImportSummary } from './csvImport';
import type { Asset, AssetAssignmentInput, AssetInput, AssetStatusTransition, MaintenanceInput, MaintenanceLog, MaintenanceOutcome, ManualAssetStatus } from './types';

const useMockData = import.meta.env.VITE_USE_MOCK_DATA !== 'false';
const assetsClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api', headers: { 'Content-Type': 'application/json' } });
const unwrap = <T,>(data: T[] | { data: T[] }): T[] => (Array.isArray(data) ? data : data.data);

/** Re-throws any failure as a plain Error carrying a readable message. */
function fail(error: unknown, fallback: string): never {
  throw new Error(getErrorMessage(error, fallback));
}

/**
 * In mock mode these use the local store. With a real backend (VITE_USE_MOCK_DATA=false)
 * the server must identify the caller from the auth token and enforce:
 *   - GET /assets        -> HR/Admin (whole inventory)
 *   - GET /assets/:id    -> HR/Admin (one asset with full details)
 *   - GET /assets/me     -> the caller's own assets only
 *   - every write        -> HR/Admin
 */

/** Admin: the whole inventory. */
export async function getAllAssets(): Promise<Asset[]> {
  if (useMockData) return [...readAllAssets()];
  try { const { data } = await assetsClient.get<Asset[] | { data: Asset[] }>('/assets'); return unwrap(data); }
  catch (error) { return fail(error, 'Unable to load assets.'); }
}

/** Admin/HR: one asset's full details. */
export async function getAssetById(id: string): Promise<Asset> {
  if (useMockData) {
    const asset = readAllAssets().find((item) => item.id === id);
    if (!asset) throw new Error('Asset not found.');
    return asset;
  }
  try {
    const { data } = await assetsClient.get<Asset | { data: Asset }>(`/assets/${encodeURIComponent(id)}`);
    return 'data' in data ? data.data : data;
  } catch (error) { return fail(error, 'Unable to load asset details.'); }
}

/** Employee: assets assigned to the signed-in employee. */
export async function getMyAssets(employeeId: string): Promise<Asset[]> {
  if (useMockData) return [...readMyAssets(employeeId)];
  try { const { data } = await assetsClient.get<Asset[] | { data: Asset[] }>('/assets/me'); return unwrap(data); }
  catch (error) { return fail(error, 'Unable to load your assets.'); }
}

export async function createAsset(input: AssetInput): Promise<Asset> {
  if (useMockData) return addAsset(input);
  try { const { data } = await assetsClient.post<Asset>('/assets', input); return data; }
  catch (error) { return fail(error, 'Asset could not be saved.'); }
}

export async function updateAsset(id: string, input: AssetInput): Promise<Asset> {
  if (useMockData) return patchAsset(id, input);
  try { const { data } = await assetsClient.put<Asset>(`/assets/${id}`, input); return data; }
  catch (error) { return fail(error, 'Asset could not be updated.'); }
}

export async function assignAssetToEmployee(id: string, input: AssetAssignmentInput): Promise<Asset> {
  if (useMockData) return assignAsset(id, input);
  try { const { data } = await assetsClient.post<Asset>(`/assets/${id}/assign`, input); return data; }
  catch (error) { return fail(error, 'Asset could not be assigned.'); }
}

export async function returnAssetFromEmployee(id: string, status: ManualAssetStatus): Promise<Asset> {
  if (useMockData) return returnAsset(id, status);
  try { const { data } = await assetsClient.post<Asset>(`/assets/${id}/return`, { status }); return data; }
  catch (error) { return fail(error, 'Asset could not be returned.'); }
}

export async function transitionAssetStatus(id: string, status: AssetStatusTransition): Promise<Asset> {
  if (useMockData) return changeAssetStatus(id, status);
  try { const { data } = await assetsClient.patch<Asset>(`/assets/${encodeURIComponent(id)}/status`, { status }); return data; }
  catch (error) { return fail(error, 'Asset status could not be changed.'); }
}

export async function deleteAsset(id: string): Promise<void> {
  if (useMockData) { removeAsset(id); return; }
  try { await assetsClient.delete(`/assets/${id}`); }
  catch (error) { return fail(error, 'Asset could not be deleted.'); }
}

export async function getMaintenanceLogs(assetId: string): Promise<MaintenanceLog[]> {
  if (useMockData) return readMaintenanceLogs(assetId);
  try {
    const { data } = await assetsClient.get<MaintenanceLog[] | { data: MaintenanceLog[] }>(`/assets/${encodeURIComponent(assetId)}/maintenance`);
    return unwrap(data).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) { return fail(error, 'Unable to load maintenance history.'); }
}

export async function createMaintenanceLog(assetId: string, input: MaintenanceInput): Promise<MaintenanceLog> {
  if (useMockData) return addMaintenanceLog(assetId, input);
  try {
    const { data } = await assetsClient.post<MaintenanceLog>(`/assets/${encodeURIComponent(assetId)}/maintenance`, input);
    return data;
  } catch (error) { return fail(error, 'Maintenance could not be logged.'); }
}

export async function setMaintenanceOutcome(assetId: string, logId: string, status: MaintenanceOutcome): Promise<MaintenanceLog> {
  if (useMockData) return updateMaintenanceStatus(logId, status);
  try {
    const { data } = await assetsClient.patch<MaintenanceLog>(`/assets/${encodeURIComponent(assetId)}/maintenance/${encodeURIComponent(logId)}`, { status });
    return data;
  } catch (error) { return fail(error, 'Maintenance status could not be updated.'); }
}

export async function importAssets(file: File, rows: AssetCsvRow[]): Promise<AssetImportSummary> {
  if (useMockData) {
    const errors = rows.filter((row) => row.error).map((row) => ({ rowNumber: row.rowNumber, reason: row.error! }));
    let importedCount = 0;
    for (const row of rows) {
      if (!row.input) continue;
      try { addAsset(row.input); importedCount += 1; }
      catch (error) { errors.push({ rowNumber: row.rowNumber, reason: error instanceof Error ? error.message : 'Asset could not be imported.' }); }
    }
    return { importedCount, skippedCount: errors.length, errors };
  }

  try {
    const form = new FormData();
    form.append('file', file);
    const { data } = await assetsClient.post<unknown>('/assets/import', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    const payload = data && typeof data === 'object' && 'data' in data ? (data as { data: unknown }).data : data;
    const result = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
    const rawErrors = Array.isArray(result.errors) ? result.errors : [];
    return {
      importedCount: Number(result.importedCount ?? result.imported_count ?? result.imported ?? 0),
      skippedCount: Number(result.skippedCount ?? result.skipped_count ?? result.skipped ?? 0),
      errors: rawErrors.map((item: unknown) => {
        const row = item as Record<string, unknown>;
        return { rowNumber: Number(row.rowNumber ?? row.row_number ?? row.lineNumber ?? row.row ?? 0), reason: String(row.reason ?? row.message ?? row.error ?? 'Import failed for this row.') };
      }),
    };
  } catch (error) { return fail(error, 'CSV import failed.'); }
}
