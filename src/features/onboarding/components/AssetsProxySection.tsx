import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Laptop, ShieldCheck } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { acknowledgeAsset, getOnboardingAssets } from "../api/onboardingApi";

const formatDate = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

export default function AssetsProxySection({ onSuccess }: { onSuccess?: () => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const assetsQuery = useQuery({
    queryKey: ["onboarding-assets", user.employeeId],
    queryFn: getOnboardingAssets,
  });
  const acknowledgeMutation = useMutation<void, Error, string>({
    mutationFn: acknowledgeAsset,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["onboarding-assets", user.employeeId] }),
        queryClient.invalidateQueries({ queryKey: ["onboarding-completion"] }),
      ]);
      onSuccess?.();
    },
  });

  const assignments = assetsQuery.data ?? [];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
        <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600"><Laptop size={22} /></span>
        <div><h2 className="text-lg font-semibold text-slate-900">Assigned Assets</h2><p className="mt-1 text-sm text-slate-500">Review equipment assigned to you and acknowledge receipt.</p></div>
      </header>

      {acknowledgeMutation.isError && <p role="alert" className="mx-6 mt-5 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 sm:mx-8">{acknowledgeMutation.error.message || "Could not acknowledge this asset."}</p>}
      {assetsQuery.isError && <div className="p-8 text-center"><p role="alert" className="text-sm text-rose-700">Unable to load your assigned assets.</p><button type="button" onClick={() => void assetsQuery.refetch()} className="mt-2 text-sm font-medium text-indigo-700">Try again</button></div>}
      {assetsQuery.isLoading ? <p className="p-8 text-center text-sm text-slate-500">Loading assigned assets...</p>
        : assetsQuery.isError ? null
        : assignments.length === 0 ? <div className="px-6 py-12 text-center"><Laptop className="mx-auto text-slate-300" size={32} /><p className="mt-3 font-medium text-slate-700">No assets assigned</p><p className="mt-1 text-sm text-slate-500">Assigned equipment will appear here.</p></div>
        : <div className="overflow-x-auto p-4 sm:p-6"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Asset Code", "Asset Type", "Asset Name", "Assigned On", "Acknowledgement", "Action"].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{assignments.map((asset) => {
          const acknowledged = asset.acknowledgement_status === "ACKNOWLEDGED";
          const isSaving = acknowledgeMutation.isPending && acknowledgeMutation.variables === asset.assignmentId;
          return <tr key={asset.assignmentId}><td className="px-4 py-4 font-mono text-xs font-semibold text-slate-800">{asset.asset_code}</td><td className="px-4 py-4 text-slate-600">{asset.asset_type.replaceAll("_", " ")}</td><td className="px-4 py-4 font-medium text-slate-800">{asset.asset_name}</td><td className="px-4 py-4 text-slate-600">{formatDate(asset.assigned_on)}</td><td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${acknowledged ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{acknowledged ? <><Check size={13} />Acknowledged</> : <><ShieldCheck size={13} />Pending</>}</span></td><td className="px-4 py-4"><button type="button" disabled={acknowledged || acknowledgeMutation.isPending} onClick={() => { acknowledgeMutation.reset(); acknowledgeMutation.mutate(asset.assignmentId); }} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${acknowledged ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "bg-indigo-600 text-white hover:bg-indigo-700"}`}>{acknowledged ? "Acknowledged ✓" : isSaving ? "Saving..." : "Acknowledge"}</button></td></tr>;
        })}</tbody></table></div>}
    </section>
  );
}
