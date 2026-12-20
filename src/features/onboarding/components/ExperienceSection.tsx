
import { useCallback, useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  addExperience,
  deleteExperience,
  getExperiences,
  updateExperience,
} from "../api/onboardingApi";

import type {
  ExperienceEntry,
  ExperienceFormInput,
} from "../types/onboarding.types";

import { ExperienceForm } from "./ExperienceForm";

export function ExperienceSection({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const [entries, setEntries] = useState<ExperienceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ExperienceEntry | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const items = await getExperiences();
      setEntries(items);
    } catch (cause) {
      console.error("Error loading experience:", cause);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load experience entries. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const task = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(task);
  }, [reload]);

  const save = async (data: ExperienceFormInput) => {
    setError("");

    try {
      if (editing) {
        await updateExperience(editing.id, data);
      } else {
        await addExperience(data);
      }

      setModalOpen(false);
      setEditing(null);

      await reload();
      onSuccess?.();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save experience. Please try again."
      );
    }
  };

  const remove = async (id: string) => {
    setDeleting(id);
    setError("");

    try {
      await deleteExperience(id);
      await reload();
      onSuccess?.();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to delete experience. Please try again."
      );
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Section Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <BriefcaseBusiness size={22} />
          </span>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Work Experience
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add and manage your employment history.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          <Plus size={16} />
          Add Experience
        </button>
      </header>

      {/* Experience List */}
      <div className="space-y-3 p-6 sm:px-8">
        {loading ? (
          <div className="space-y-3 animate-pulse" aria-label="Loading experience entries">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-56 max-w-full rounded bg-slate-200" />
                  <div className="h-3 w-64 max-w-full rounded bg-slate-200" />
                  <div className="h-3 w-40 max-w-full rounded bg-slate-200" />
                </div>

                <div className="flex gap-2">
                  <div className="h-8 w-16 rounded-lg bg-slate-200" />
                  <div className="h-8 w-20 rounded-lg bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={reload}
              className="mt-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <BriefcaseBusiness
              size={32}
              className="mx-auto text-slate-400"
            />

            <p className="mt-3 text-sm font-medium text-slate-700">
              No work experience added yet
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Add your employment history to complete your profile.
            </p>

            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              <Plus size={16} />
              Add your first experience entry
            </button>
          </div>
        ) : (
          entries.map((entry) => (
            <article
              key={entry.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <h3 className="font-semibold text-slate-900">
                  {entry.job_title} · {entry.company_name}
                </h3>

                <p className="mt-1 text-sm text-slate-600">
                  {entry.employment_type} · {entry.start_date} –{" "}
                  {entry.currently_working
                    ? "Present"
                    : entry.end_date || "End date not provided"}
                </p>

                {entry.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">
                    {entry.description}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(entry);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs transition hover:bg-slate-50"
                >
                  <Pencil size={14} />
                  Edit
                </button>

                <button
                  type="button"
                  disabled={deleting === entry.id}
                  onClick={() => void remove(entry.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  {deleting === entry.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-2xl">
            <ExperienceForm
              initialData={editing}
              onSubmitEntry={save}
              onCancel={() => {
                setModalOpen(false);
                setEditing(null);
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
