export type AssetStatus =
  | "ASSIGNED"
  | "AVAILABLE"
  | "UNDER_REPAIR"
  | "RETIRED"
  | "LOST";

export interface Asset {
  id: string;
  assetCode: string;
  assetType: string;
  assetName: string;
  brand: string;
  status: AssetStatus;
  location: string;
  assignedTo: string | null;
  assignedToEmployeeId?: string;
  category?: string;
  model?: string;
  serialNo?: string;
  purchaseDate?: string;
  purchaseCostINR?: number;
  vendor?: string;
  warrantyExpiry?: string;
  notes?: string;
}
