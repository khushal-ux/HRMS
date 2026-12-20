/** Domain types for the Assets module (company equipment given to employees). */

export const ASSET_CATEGORIES = [
  'Laptop',
  'Monitor',
  'Mobile Phone',
  'Keyboard & Mouse',
  'Headset',
  'Access Card',
  'Furniture',
  'Other',
] as const;

export const ASSET_STATUSES = ['Available', 'Assigned', 'Under Repair', 'Retired', 'Lost'] as const;

/** Statuses an admin can set by hand. "Assigned" only happens through the Assign action. */
export const MANUAL_STATUSES = ['Available', 'Under Repair', 'Retired'] as const;

export const ASSET_CONDITIONS = ['New', 'Good', 'Fair', 'Poor'] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number];
export type AssetStatus = (typeof ASSET_STATUSES)[number];
export type ManualAssetStatus = (typeof MANUAL_STATUSES)[number];
export type AssetStatusTransition = 'Retired' | 'Lost';
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];
export type AssignmentCondition = 'Good' | 'Fair' | 'Poor';

export interface AssetAssignmentInput {
  employeeId: string;
  assignedDate: string;
  condition: AssignmentCondition;
  notes: string;
}

export type AssetHistoryAction = 'Added' | 'Updated' | 'Assigned' | 'Returned' | 'Maintenance';
export interface AssetHistoryEntry {
  id: string;
  action: AssetHistoryAction;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Employee involved (for Assigned / Returned), otherwise null. */
  employeeId: string | null;
  note?: string;
  /** Name of the person who made the change. */
  by: string;
}

/** What the admin types into the Add / Edit form. */
export interface AssetInput {
  assetTag: string;
  name: string;
  category: AssetCategory;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: string;
  purchaseCost: number;
  warrantyUntil: string;
  condition: AssetCondition;
  status: ManualAssetStatus;
  notes: string;
}

export interface Asset extends Omit<AssetInput, 'status'> {
  id: string;
  status: AssetStatus;
  /** employeeId (e.g. EMP-1002) of the current holder, or null when nobody has it. */
  assignedToEmployeeId: string | null;
  assignedDate: string | null;
  assignmentCondition?: AssignmentCondition | null;
  assignmentNotes?: string;
  history: AssetHistoryEntry[];
}
/* ------------------------------ Maintenance ------------------------------ */

/**
 * These values are written exactly like the backend spec (UPPER_SNAKE_CASE).
 * `*_LABELS` below turn them into friendly text for the screen.
 */
export const MAINTENANCE_TYPES = ['REPAIR', 'SERVICE', 'UPGRADE', 'INSPECTION'] as const;
export const MAINTENANCE_STATUSES = ['IN_PROGRESS', 'COMPLETED', 'SCRAPPED'] as const;

export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  REPAIR: 'Repair',
  SERVICE: 'Service',
  UPGRADE: 'Upgrade',
  INSPECTION: 'Inspection',
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  SCRAPPED: 'Scrapped',
};

/** What HR types into the "Log maintenance" form. */
export interface MaintenanceInput {
  maintenanceType: MaintenanceType;
  description: string;
  /** Local calendar date, YYYY-MM-DD. */
  sentForRepairAt: string;
  vendor: string;
}

/** One saved maintenance log of one asset. */
export interface MaintenanceLog extends MaintenanceInput {
  id: string;
  assetId: string;
  status: MaintenanceStatus;
  /** Full timestamp (ISO). The history table is sorted by this, newest first. */
  createdAt: string;
  /** Full timestamp (ISO) of the last status change. */
  updatedAt: string;
}
/** The two ways an in-progress maintenance log can end. */
export type MaintenanceOutcome = Exclude<MaintenanceStatus, 'IN_PROGRESS'>;
