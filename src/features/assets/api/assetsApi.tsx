import { mockAssets } from "../data/mockAssets";
import type { Asset, AssetStatus } from "../types/asset.types";

const STORAGE_KEY = "hrms-assets";

export interface AssetFilters {
  page?: number;
  limit?: number;
  status?: AssetStatus | "";
  type?: string;
  category?: string;
  search?: string;
}

export interface AssetsResponse {
  data: Asset[];
  total: number;
  page: number;
  limit: number;
}

function getStoredAssets(): Asset[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored) as Asset[];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockAssets));
  } catch {
    // Keep the inventory usable when browser storage is unavailable.
  }
  return mockAssets;
}

export async function getAssets(filters: AssetFilters = {}): Promise<AssetsResponse> {
  const { page = 1, limit = 10, status = "", type = "", category = "", search = "" } = filters;
  const searchTerm = search.trim().toLowerCase();
  const filteredAssets = getStoredAssets().filter((asset) => {
    const matchesStatus = !status || asset.status === status;
    const matchesType = !type || asset.assetType === type;
    const matchesCategory = !category || asset.category === category;
    const matchesSearch = !searchTerm || [asset.assetCode, asset.assetName, asset.brand, asset.assignedTo ?? ""]
      .some((value) => value.toLowerCase().includes(searchTerm));
    return matchesStatus && matchesType && matchesCategory && matchesSearch;
  });

  return {
    data: filteredAssets.slice((page - 1) * limit, page * limit),
    total: filteredAssets.length,
    page,
    limit,
  };
}
