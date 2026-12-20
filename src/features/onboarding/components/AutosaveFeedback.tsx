import type { AutosaveStatus } from "../hooks/useOnboardingAutosave";

export function AutosaveFeedback({ isDirty, status }: { isDirty: boolean; status: AutosaveStatus }) {
  const label = status === "saving" ? "Saving…"
    : status === "error" ? "Save failed"
    : isDirty ? "Unsaved changes"
    : status === "saved" ? "Saved"
    : "All changes saved";
  const color = status === "error" ? "text-rose-600"
    : status === "saving" ? "text-indigo-600"
    : isDirty ? "text-amber-700"
    : "text-emerald-700";

  return (
    <div className="flex flex-col items-end gap-1">
      <span aria-live="polite" className={`whitespace-nowrap text-xs font-medium ${color}`}>{label}</span>
      {isDirty && (
        <p role="status" className="max-w-xs rounded-md bg-amber-50 px-2 py-1 text-right text-[11px] font-medium text-amber-800">
          Unsaved changes. Leave a field to autosave, or submit to finish.
        </p>
      )}
    </div>
  );
}
