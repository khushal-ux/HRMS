import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { z } from "zod";
import { getDemoAccounts } from "../../auth/auth";
import type { Asset } from "../types/asset.types";

const employees = getDemoAccounts();
const LEGACY_ASSIGNMENT = "__legacy_assignment__";

const editAssetSchema = z.object({
  assetType: z.string().trim().min(1, "Asset type is required"),
  assetName: z.string().trim().min(1, "Asset name is required"),
  brand: z.string().trim().min(1, "Brand is required"),
  status: z.enum(["ASSIGNED", "AVAILABLE", "UNDER_REPAIR", "RETIRED", "LOST"]),
  location: z.string().trim().min(1, "Location is required"),
  assignedToEmployeeId: z.string(),
});

type EditAssetFormData = z.infer<typeof editAssetSchema>;

interface EditAssetFormProps {
  asset: Asset;
  onSave: (data: Omit<EditAssetFormData, "assignedToEmployeeId"> & { assignedTo: string | null; assignedToEmployeeId?: string }) => void;
  onCancel: () => void;
}

const inputClass = "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const labelClass = "text-sm font-medium text-gray-700";

export default function EditAssetForm({ asset, onSave, onCancel }: EditAssetFormProps) {
  const matchingEmployee = employees.find((employee) => employee.employeeId === asset.assignedToEmployeeId)
    ?? employees.find((employee) => `${employee.firstName} ${employee.lastName}` === asset.assignedTo);
  const hasLegacyAssignment = Boolean(asset.assignedTo && !matchingEmployee);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<EditAssetFormData>({
    resolver: zodResolver(editAssetSchema),
    defaultValues: {
      assetType: asset.assetType,
      assetName: asset.assetName,
      brand: asset.brand,
      status: asset.status,
      location: asset.location,
      assignedToEmployeeId: matchingEmployee?.employeeId ?? (hasLegacyAssignment ? LEGACY_ASSIGNMENT : ""),
    },
  });

  return (
    <form onSubmit={handleSubmit((data) => {
      const employee = employees.find((item) => item.employeeId === data.assignedToEmployeeId);
      onSave({
        ...data,
        assignedTo: employee ? `${employee.firstName} ${employee.lastName}` : data.assignedToEmployeeId === LEGACY_ASSIGNMENT ? asset.assignedTo : null,
        assignedToEmployeeId: employee?.employeeId,
      });
    })} className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">{asset.assetCode}</p>
        <h2 className="mt-1 text-xl font-semibold text-gray-900">Edit asset</h2>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Asset Type<input {...register("assetType")} className={inputClass} /></label>
          {errors.assetType && <p className="mt-1 text-xs text-red-600">{errors.assetType.message}</p>}
        </div>
        <div>
          <label className={labelClass}>Asset Name<input {...register("assetName")} className={inputClass} /></label>
          {errors.assetName && <p className="mt-1 text-xs text-red-600">{errors.assetName.message}</p>}
        </div>
        <div>
          <label className={labelClass}>Brand<input {...register("brand")} className={inputClass} /></label>
          {errors.brand && <p className="mt-1 text-xs text-red-600">{errors.brand.message}</p>}
        </div>
        <div>
          <label className={labelClass}>Status
            <select {...register("status")} className={inputClass}>
              <option value="AVAILABLE">Available</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="RETIRED">Retired</option>
              <option value="LOST">Lost</option>
            </select>
          </label>
        </div>
        <div>
          <label className={labelClass}>Location<input {...register("location")} className={inputClass} /></label>
          {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location.message}</p>}
        </div>
        <div>
          <label className={labelClass}>Assigned To
            <select {...register("assignedToEmployeeId")} className={inputClass}>
              <option value="">Unassigned</option>
              {hasLegacyAssignment && <option value={LEGACY_ASSIGNMENT} disabled>{asset.assignedTo} (not in employee list)</option>}
              {employees.map((employee) => (
                <option key={employee.employeeId} value={employee.employeeId}>
                  {employee.firstName} {employee.lastName} · {employee.employeeId}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"><Save size={16} />Save Changes</button>
      </div>
    </form>
  );
}

