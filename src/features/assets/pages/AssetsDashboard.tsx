
import { useEffect, useState } from "react";
import {
  Search,
  Plus,
  Download,
  Laptop,
  CheckCircle,
  Users,
  Wrench,
  Archive,
  X,
  Pencil,
} from "lucide-react";

import { mockAssets } from "../data/mockAssets";
import AssetStatusBadge from "../components/AssetStatusBadge";
import CreateAssetForm from "../components/CreateAssetForm";
import EditAssetForm from "../components/EditAssetForm";
import type { Asset } from "../types/asset.types";
import type { AssetFormData } from "../schemas/assetSchema";

const STORAGE_KEY = "hrms-assets";

export default function AssetsDashboard() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [assetToEdit, setAssetToEdit] = useState<Asset | null>(null);

  const [assets, setAssets] = useState<Asset[]>(() => {
    try {
      const savedAssets = localStorage.getItem(STORAGE_KEY);
      return savedAssets ? JSON.parse(savedAssets) as Asset[] : mockAssets;
    } catch {
      return mockAssets;
    }
  });

  useEffect(() => {
    const isModalOpen = isFormOpen || assetToEdit !== null;
    if (!isModalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isFormOpen, assetToEdit]);

  const handleCreateAsset = (data: AssetFormData) => {
    const highestNumber = assets.reduce((highest, asset) => {
      const number = Number(asset.assetCode.replace("AST-", ""));
      return Math.max(highest, number);
    }, 0);

    const nextNumber = highestNumber + 1;

    const newAsset: Asset = {
      id: Date.now().toString(),
      assetCode: `AST-${String(nextNumber).padStart(4, "0")}`,
      assetType: data.assetType,
      assetName: data.assetName,
      brand: data.brand,
      status: "AVAILABLE",
      location: data.location,
      assignedTo: null,
      category: data.category,
    };

    const updatedAssets = [newAsset, ...assets];

    setAssets(updatedAssets);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedAssets));
    setIsFormOpen(false);
  };

  const handleUpdateAsset = (data: Pick<Asset, "assetType" | "assetName" | "brand" | "status" | "location"> & { assignedTo: string | null; assignedToEmployeeId?: string }) => {
    if (!assetToEdit) return;

    const updatedAssets = assets.map((asset) => asset.id === assetToEdit.id
      ? { ...asset, ...data, assignedTo: data.assignedTo?.trim() || null }
      : asset);

    setAssets(updatedAssets);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedAssets));
    setAssetToEdit(null);
  };

  const filteredAssets = assets.filter((asset) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      asset.assetCode.toLowerCase().includes(searchText) ||
      asset.assetName.toLowerCase().includes(searchText) ||
      asset.brand.toLowerCase().includes(searchText) ||
      (asset.assignedTo?.toLowerCase().includes(searchText) ?? false);

    const matchesStatus =
      statusFilter === "ALL" || asset.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const summaryCards = [
    {
      title: "Total Assets",
      value: assets.length,
      icon: Laptop,
      color: "text-gray-700",
      bg: "bg-gray-100",
    },
    {
      title: "Available",
      value: assets.filter((a) => a.status === "AVAILABLE").length,
      icon: CheckCircle,
      color: "text-green-600",
      bg: "bg-green-100",
    },
    {
      title: "Assigned",
      value: assets.filter((a) => a.status === "ASSIGNED").length,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-100",
    },
    {
      title: "Under Repair",
      value: assets.filter((a) => a.status === "UNDER_REPAIR").length,
      icon: Wrench,
      color: "text-orange-600",
      bg: "bg-orange-100",
    },
    {
      title: "Retired",
      value: assets.filter((a) => a.status === "RETIRED").length,
      icon: Archive,
      color: "text-gray-500",
      bg: "bg-gray-100",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Inventory & Hardware
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-900">Assets</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage and track your organization's assets.
          </p>
        </div>

        <div className="flex gap-3">
          <button className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            <Download size={16} />
            CSV Import
          </button>

          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Asset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-500">
                  {card.title}
                </span>
                <div className={`rounded-lg p-2 ${card.bg}`}>
                  <Icon size={19} className={card.color} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-gray-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            placeholder="Search by code, name, brand or employee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="AVAILABLE">Available</option>
          <option value="UNDER_REPAIR">Under Repair</option>
          <option value="RETIRED">Retired</option>
          <option value="LOST">Lost</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">Asset Inventory</h2>
          <p className="mt-1 text-sm text-gray-500">
            View and manage all registered assets.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Asset Code</th>
                <th className="px-5 py-4 font-semibold">Asset Type</th>
                <th className="px-5 py-4 font-semibold">Asset Name</th>
                <th className="px-5 py-4 font-semibold">Brand</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Location</th>
                <th className="px-5 py-4 font-semibold">Assigned To</th>
                <th className="px-5 py-4 font-semibold"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredAssets.map((asset) => (
                <tr key={asset.id} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-5 py-4 font-medium text-blue-600">
                    {asset.assetCode}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                    {asset.assetType}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-medium text-gray-900">
                    {asset.assetName}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                    {asset.brand}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <AssetStatusBadge status={asset.status} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                    {asset.location}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                    {asset.assignedTo ?? "Unassigned"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => setAssetToEdit(asset)}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      aria-label={`Edit ${asset.assetCode}`}
                    >
                      <Pencil size={15} />Edit
                    </button>
                  </td>
                </tr>
              ))}

              {filteredAssets.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-gray-500">
                    No assets found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-5 py-4 text-sm text-gray-500">
          Showing {filteredAssets.length} of {assets.length} assets
        </div>
      </div>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="absolute right-5 top-5 rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              aria-label="Close form"
            >
              <X size={20} />
            </button>

            <CreateAssetForm
              onCreateAsset={handleCreateAsset}
              onCancel={() => setIsFormOpen(false)}
            />
          </div>
        </div>
      )}

      {assetToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setAssetToEdit(null)}
              className="absolute right-5 top-5 rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              aria-label="Close edit form"
            >
              <X size={20} />
            </button>
            <EditAssetForm
              asset={assetToEdit}
              onSave={handleUpdateAsset}
              onCancel={() => setAssetToEdit(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

