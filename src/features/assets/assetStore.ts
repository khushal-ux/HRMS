/**
 * Mock persistence for company assets.
 *
 * Unlike leave/expenses (one record per employee), assets are ONE shared company
 * inventory. Each asset says who currently holds it (`assignedToEmployeeId`), and
 * "My Assets" is simply that inventory filtered to the signed-in employee.
 *
 * localStorage key: `hrms:v2:assets:inventory`
 */
import assetsSeed from '../../data/assets.json';
import { getAllEmployees, getCurrentUser, type HrmsUser } from '../auth/auth';
import { hasKey, readJSON, storageKey, writeJSON } from '../../utils/storage';
import { todayISO } from '../../utils/date';
import { canManageAssets } from './permissions';
import type { Asset, AssetAssignmentInput, AssetHistoryAction, AssetHistoryEntry, AssetInput, AssetStatusTransition, ManualAssetStatus } from './types';

const DOMAIN = 'assets';
const INVENTORY_ID = 'inventory';

type SeedAsset = Omit<Asset, 'history'>;

function inventoryKey(): string {
  return storageKey(DOMAIN, INVENTORY_ID);
}

function fromSeed(seed: SeedAsset): Asset {
  const history: AssetHistoryEntry[] = [
    { id: `${seed.id}-H1`, action: 'Added', date: seed.purchaseDate, employeeId: null, by: 'System' },
  ];
  // Newest first.
  if (seed.assignedToEmployeeId && seed.assignedDate) {
    history.unshift({ id: `${seed.id}-H2`, action: 'Assigned', date: seed.assignedDate, employeeId: seed.assignedToEmployeeId, by: 'System' });
  }
  return { ...seed, history };
}

export function readInventory(): Asset[] {
  const key = inventoryKey();
  if (!hasKey(key)) {
    const seed = (assetsSeed as unknown as SeedAsset[]).map(fromSeed);
    writeJSON(key, seed);
    return seed;
  }
  const stored = readJSON<Asset[]>(key, []);
  const seen = new Set<string>();
  let repairedDuplicateIds = false;
  const normalized = stored.map((asset, index) => {
    if (!seen.has(asset.id)) { seen.add(asset.id); return asset; }
    repairedDuplicateIds = true;
    let suffix = 1;
    let id = `AST-${Date.now()}-${index + 1}`;
    while (seen.has(id)) { suffix += 1; id = `AST-${Date.now()}-${index + 1}-${suffix}`; }
    seen.add(id);
    return { ...asset, id };
  });
  if (repairedDuplicateIds) writeJSON(key, normalized);
  return normalized;
}

export function writeInventory(items: Asset[]): void {
  writeJSON(inventoryKey(), items);
}

export function requireAssetManager(): HrmsUser {
  const user = getCurrentUser();
  if (!user || !canManageAssets(user)) throw new Error('Only HR or Admin users can manage company assets.');
  return user;
}

function actorName(user: HrmsUser): string {
  return `${user.firstName} ${user.lastName}`;
}

export function historyEntry(action: AssetHistoryAction, actor: HrmsUser, employeeId: string | null, note?: string): AssetHistoryEntry {
  return { id: `H-${Date.now()}`, action, date: todayISO(), employeeId, note: note || undefined, by: actorName(actor) };
}

function normalize(input: AssetInput): AssetInput {
  return {
    ...input,
    assetTag: input.assetTag.trim().toUpperCase(),
    name: input.name.trim(),
    brand: input.brand.trim(),
    model: input.model.trim(),
    serialNumber: input.serialNumber.trim(),
    purchaseCost: Number(input.purchaseCost),
    notes: input.notes.trim(),
  };
}

function assertUniqueTag(items: Asset[], assetTag: string, ignoreId?: string): void {
  if (items.some((item) => item.id !== ignoreId && item.assetTag.toLowerCase() === assetTag.toLowerCase())) {
    throw new Error(`Asset tag ${assetTag} is already in use.`);
  }
}

export function findAsset(items: Asset[], id: string): Asset {
  const target = items.find((item) => item.id === id);
  if (!target) throw new Error('Asset not found.');
  return target;
}

/* ------------------------------ reads ------------------------------ */

/** Admin: the whole company inventory, including who holds what. */
export function readAllAssets(): Asset[] {
  requireAssetManager();
  return readInventory();
}

/**
 * Employee: only the assets assigned to the signed-in account.
 * The history (which names other employees) is left out on purpose.
 */
export function readMyAssets(employeeId: string): Asset[] {
  if (getCurrentUser()?.employeeId !== employeeId) throw new Error('You can only view assets assigned to your signed-in account.');
  return readInventory()
    .filter((item) => item.assignedToEmployeeId === employeeId)
    .map((item) => ({ ...item, history: [] }));
}

/* ----------------------------- admin writes ----------------------------- */

export function addAsset(input: AssetInput): Asset {
  const actor = requireAssetManager();
  const items = readInventory();
  const next = normalize(input);
  assertUniqueTag(items, next.assetTag);
  let id = `AST-${Date.now()}`;
  let suffix = 1;
  while (items.some((item) => item.id === id)) { id = `AST-${Date.now()}-${suffix}`; suffix += 1; }
  const asset: Asset = {
    ...next,
    id,
    status: next.status,
    assignedToEmployeeId: null,
    assignedDate: null,
    history: [historyEntry('Added', actor, null)],
  };
  writeInventory([asset, ...items]);
  return asset;
}

export function patchAsset(id: string, input: AssetInput): Asset {
  const actor = requireAssetManager();
  const items = readInventory();
  const target = findAsset(items, id);
  const next = normalize(input);
  assertUniqueTag(items, next.assetTag, id);
  const updated: Asset = {
    ...target,
    ...next,
    // An assigned asset stays "Assigned" until it is returned.
    status: target.status === 'Assigned' ? 'Assigned' : next.status,
    history: [historyEntry('Updated', actor, target.assignedToEmployeeId), ...target.history],
  };
  writeInventory(items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function assignAsset(id: string, input: AssetAssignmentInput): Asset {
  const actor = requireAssetManager();
  const items = readInventory();
  const target = findAsset(items, id);
  if (target.status !== 'Available') throw new Error('Only assets marked Available can be assigned.');
  const employee = getAllEmployees().find((person) => person.employeeId === input.employeeId);
  if (!employee || employee.status === 'Inactive') throw new Error('Select an active employee.');
  const updated: Asset = {
    ...target,
    status: 'Assigned',
    assignedToEmployeeId: employee.employeeId,
    assignedDate: input.assignedDate,
    assignmentCondition: input.condition,
    assignmentNotes: input.notes.trim(),
    history: [historyEntry('Assigned', actor, employee.employeeId, input.notes), ...target.history],
  };
  writeInventory(items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function returnAsset(id: string, nextStatus: ManualAssetStatus = 'Available'): Asset {
  const actor = requireAssetManager();
  const items = readInventory();
  const target = findAsset(items, id);
  if (target.status !== 'Assigned' || !target.assignedToEmployeeId) throw new Error('This asset is not assigned to anyone.');
  const updated: Asset = {
    ...target,
    status: nextStatus,
    assignedToEmployeeId: null,
    assignedDate: null,
    assignmentCondition: null,
    assignmentNotes: '',
    history: [historyEntry('Returned', actor, target.assignedToEmployeeId, `Marked ${nextStatus}`), ...target.history],
  };
  writeInventory(items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function changeAssetStatus(id: string, nextStatus: AssetStatusTransition): Asset {
  const actor = requireAssetManager();
  const items = readInventory();
  const target = findAsset(items, id);
  if (target.status === 'Retired' || target.status === 'Lost') throw new Error('This asset already has a final status.');
  if (nextStatus === 'Retired' && target.status === 'Assigned') {
    throw new Error('This asset is currently ASSIGNED — unassign before retiring it.');
  }
  const updated: Asset = {
    ...target,
    status: nextStatus,
    history: [historyEntry('Updated', actor, target.assignedToEmployeeId, `Status changed to ${nextStatus}`), ...target.history],
  };
  writeInventory(items.map((item) => (item.id === id ? updated : item)));
  return updated;
}

export function removeAsset(id: string): void {
  requireAssetManager();
  const items = readInventory();
  const target = findAsset(items, id);
  if (target.status === 'Assigned') throw new Error('Return this asset before deleting it.');
  writeInventory(items.filter((item) => item.id !== id));
}
