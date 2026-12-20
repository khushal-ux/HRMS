
import type { AssetStatus as OldAssetStatus } from "../types/asset.types";
import type { AssetStatus as NewAssetStatus } from "../types";

type BadgeStatus = OldAssetStatus | NewAssetStatus;

interface AssetStatusBadgeProps {
  status: BadgeStatus;
}

const statusStyles: Record<BadgeStatus, string> = {
  ASSIGNED: "bg-blue-100 text-blue-700",
  AVAILABLE: "bg-green-100 text-green-700",
  UNDER_REPAIR: "bg-orange-100 text-orange-700",
  RETIRED: "bg-gray-100 text-gray-700",
  LOST: "bg-red-100 text-red-700",

  Assigned: "bg-indigo-50 text-indigo-700",
  Available: "bg-emerald-50 text-emerald-700",
  "Under Repair": "bg-amber-50 text-amber-700",
  Retired: "bg-slate-100 text-slate-600",
  Lost: "bg-rose-50 text-rose-700",
};

export default function AssetStatusBadge({
  status,
}: AssetStatusBadgeProps) {
  const displayStatus = status.replace("_", " ");

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status]}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {displayStatus}
    </span>
  );
}
