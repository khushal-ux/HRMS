/**
 * Mock persistence for maintenance logs (repairs, services, upgrades, inspections).
 *
 * All logs of all assets live in ONE list, each log pointing at its asset by `assetId`.
 * localStorage key: `hrms:v2:assets:maintenance`
 *
 * Rules kept in sync with the asset itself:
 *   - logging maintenance  -> asset becomes "Under Repair"
 *   - COMPLETED            -> asset goes back to "Available"
 *   - SCRAPPED             -> asset becomes "Retired"
 */
import { hasKey, readJSON, storageKey, writeJSON } from '../../utils/storage';
import { findAsset, historyEntry, readInventory, requireAssetManager, writeInventory } from './assetStore';
import { validateMaintenanceInput } from './maintenanceRules';
import { maintenanceSeed } from './maintenanceSeed';
import { MAINTENANCE_TYPE_LABELS, type Asset, type MaintenanceInput, type MaintenanceLog, type MaintenanceOutcome } from './types';

function logsKey(): string {
  return storageKey('assets', 'maintenance');
}

function readLogs(): MaintenanceLog[] {
  const key = logsKey();
  if (!hasKey(key)) {
    writeJSON(key, maintenanceSeed);
    return [...maintenanceSeed];
  }
  return readJSON<MaintenanceLog[]>(key, []);
}

function writeLogs(logs: MaintenanceLog[]): void {
  writeJSON(logsKey(), logs);
}

/** All logs of one asset, newest first (by createdAt). */
export function readMaintenanceLogs(assetId: string): MaintenanceLog[] {
  requireAssetManager();
  return readLogs()
    .filter((log) => log.assetId === assetId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Sends an asset for maintenance: creates an IN_PROGRESS log and marks the asset "Under Repair". */
export function addMaintenanceLog(assetId: string, input: MaintenanceInput): MaintenanceLog {
  const actor = requireAssetManager();
  const items = readInventory();
  const asset = findAsset(items, assetId);

  const firstError = Object.values(validateMaintenanceInput(input))[0];
  if (firstError) throw new Error(firstError);
  if (asset.status === 'Assigned') throw new Error('Return this asset from its holder before logging maintenance.');
  if (asset.status === 'Retired') throw new Error('Retired assets cannot be sent for maintenance.');

  const logs = readLogs();
  if (logs.some((log) => log.assetId === assetId && log.status === 'IN_PROGRESS')) {
    throw new Error('This asset already has maintenance in progress. Complete or scrap it first.');
  }

  const now = new Date().toISOString();
  const log: MaintenanceLog = {
    ...input,
    description: input.description.trim(),
    vendor: input.vendor.trim(),
    id: `MNT-${Date.now()}`,
    assetId,
    status: 'IN_PROGRESS',
    createdAt: now,
    updatedAt: now,
  };
  const updatedAsset: Asset = {
    ...asset,
    status: 'Under Repair',
    history: [historyEntry('Maintenance', actor, null, `${MAINTENANCE_TYPE_LABELS[log.maintenanceType]}: sent to ${log.vendor}`), ...asset.history],
  };

  writeInventory(items.map((item) => (item.id === assetId ? updatedAsset : item)));
  writeLogs([log, ...logs]);
  return log;
}

/** Closes an IN_PROGRESS log as COMPLETED or SCRAPPED and updates the asset to match. */
export function updateMaintenanceStatus(logId: string, outcome: MaintenanceOutcome): MaintenanceLog {
  const actor = requireAssetManager();
  if (outcome !== 'COMPLETED' && outcome !== 'SCRAPPED') throw new Error('A maintenance log can only be completed or scrapped.');

  const logs = readLogs();
  const log = logs.find((item) => item.id === logId);
  if (!log) throw new Error('Maintenance log not found.');
  if (log.status !== 'IN_PROGRESS') throw new Error('Only maintenance that is in progress can be updated.');

  const items = readInventory();
  const asset = findAsset(items, log.assetId);
  if (outcome === 'SCRAPPED' && asset.status === 'Assigned') throw new Error('Return this asset from its holder before scrapping it.');

  const label = MAINTENANCE_TYPE_LABELS[log.maintenanceType];
  const updatedAsset: Asset =
    outcome === 'SCRAPPED'
      ? { ...asset, status: 'Retired', history: [historyEntry('Maintenance', actor, null, `${label} scrapped, asset retired`), ...asset.history] }
      : { ...asset, status: asset.status === 'Under Repair' ? 'Available' : asset.status, history: [historyEntry('Maintenance', actor, null, `${label} completed`), ...asset.history] };

  const updatedLog: MaintenanceLog = { ...log, status: outcome, updatedAt: new Date().toISOString() };
  writeInventory(items.map((item) => (item.id === asset.id ? updatedAsset : item)));
  writeLogs(logs.map((item) => (item.id === logId ? updatedLog : item)));
  return updatedLog;
}
