
import { useQuery } from "@tanstack/react-query";
import { getAssets, type AssetFilters } from "../api/assetsApi";

export function useAssets(filters: AssetFilters = {}) {
  return useQuery({
    queryKey: ["assets", filters],
    queryFn: () => getAssets(filters),
  });
}
