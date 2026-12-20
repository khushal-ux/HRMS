
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Plus, Trash2, Users } from "lucide-react";
import { getOnboardingDraft, getProfile, saveOnboardingDraft, updateRelations } from "../api/onboardingApi";
import type { RelationEntry, RelationType } from "../types/onboarding.types";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";
import { isOnboardingApiEnabled } from "../../auth/auth";
import { getErrorMessage } from "../../../utils/apiError";

interface RelationsFormProps {
  onSuccess?: () => void;
}

type RelationFormValues = { relations: RelationEntry[] };

const fixedRelations: RelationType[] = ["Mother", "Father", "Spouse"];
const emptyRelations: RelationFormValues = {
  relations: fixedRelations.map((relation_type) => ({
    relation_type,
    name: "",
    phone: "",
  })),
};

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export function RelationsForm({ onSuccess }: RelationsFormProps) {
  const [error, setError] = useState("");

  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { isSubmitting, isDirty, errors },
  } = useForm<RelationFormValues>({
    mode: "onBlur",
    defaultValues: emptyRelations,
  });
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("relations", values) });

  useEffect(() => {
    reset(getOnboardingDraft("relations", emptyRelations));
    if (!isOnboardingApiEnabled()) return;

    let active = true;
    void getProfile()
      .then((profile) => {
        if (active) reset({ relations: profile.relations }, { keepDirtyValues: true });
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause, "Unable to load family relations."));
      });
    return () => {
      active = false;
    };
  }, [reset]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "relations",
  });

  const submit = async ({ relations }: RelationFormValues) => {
    setError("");

    try {
      await updateRelations(
        relations.filter(
          (relation) => relation.name.trim() || relation.phone.trim(),
        ),
      );

      onSuccess?.();
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not save relations."));
    }
  };

  return (
    <form
      onSubmit={handleSubmit(submit)}
      onBlurCapture={autosave.onBlurCapture}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
        <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
          <Users size={22} />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Family Relations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Add parent, spouse, and child details.
          </p>
        </div>
        <AutosaveFeedback isDirty={isDirty} status={autosave.status} />
      </header>

      <div className="space-y-5 px-6 py-6 sm:px-8">
        {fields.map((field, index) => {
          const isChild = field.relation_type === "Child";
          const phoneField = register(`relations.${index}.phone`, {
            validate: (value) => !value || /^[6-9]\d{9}$/.test(value) || "Enter a valid 10-digit mobile number",
          });

          return (
            <section
              key={field.id}
              className="grid gap-4 rounded-xl border border-slate-100 p-4 sm:grid-cols-[120px_1fr_1fr_auto] sm:items-end"
            >
              <div>
                <span className="text-sm font-medium text-slate-700">
                  {field.relation_type}
                </span>
                <input
                  type="hidden"
                  {...register(`relations.${index}.relation_type`)}
                  value={field.relation_type}
                />
              </div>

              <label className="text-sm font-medium text-slate-700">
                Name
                <input
                  {...register(`relations.${index}.name`)}
                  className={inputClass}
                  placeholder={`${field.relation_type}'s name`}
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Phone
                <input
                  className={inputClass}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Phone number"
                  {...phoneField}
                  onChange={(event) => { event.target.value = event.target.value.replace(/\D/g, "").slice(0, 10); void phoneField.onChange(event); }}
                />
                {errors.relations?.[index]?.phone && <small className="text-rose-600">{errors.relations[index]?.phone?.message}</small>}
              </label>

              {isChild && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                  aria-label="Remove child"
                >
                  <Trash2 size={16} />
                  Remove
                </button>
              )}
            </section>
          );
        })}

        <button
          type="button"
          onClick={() =>
            append({ relation_type: "Child", name: "", phone: "" })
          }
          className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
        >
          <Plus size={16} />
          Add child
        </button>

        {error && (
          <p role="alert" className="text-sm text-rose-600">
            {error}
          </p>
        )}
      </div>

      <footer className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
        <button
          disabled={isSubmitting}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : "Save Relations"}
        </button>
      </footer>
    </form>
  );
}
