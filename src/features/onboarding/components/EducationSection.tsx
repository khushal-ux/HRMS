
import React, { useCallback, useEffect, useState } from "react";
import { GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";
import type {
  EducationEntry,
  EducationFormInput,
} from "../types/onboarding.types";
import {
  addEducation,
  deleteEducation,
  getProfile,
  updateEducation,
} from "../api/onboardingApi";
import { EducationForm } from "./EducationForm";
import { getErrorMessage } from "../../../utils/apiError";

interface EducationSectionProps {
  onSuccess?: () => void;
}

const educationLevelLabels: Record<string, string> = {
  "high-school": "High School",
  "senior-secondary": "Senior Secondary",
  diploma: "Diploma",
  undergraduate: "Undergraduate",
  postgraduate: "Postgraduate",
  doctorate: "Doctorate",
  other: "Other",
};

export const EducationSection: React.FC<EducationSectionProps> = ({
  onSuccess,
}) => {
  const [entries, setEntries] = useState<EducationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EducationEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<EducationEntry | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadEducation = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const profile = await getProfile();
      setEntries(profile.education ?? []);
    } catch (err) {
      console.error("Error loading education:", err);
      setError("Unable to load education entries. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const task = window.setTimeout(() => void loadEducation(), 0);
    return () => window.clearTimeout(task);
  }, [loadEducation]);

  const openAddModal = () => {
    setEditingEntry(null);
    setIsModalOpen(true);
  };

  const openEditModal = (entry: EducationEntry) => {
    setEditingEntry(entry);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingEntry(null);
  };

  const handleSaveEntry = async (data: EducationFormInput) => {
    try {
      if (editingEntry) {
        await updateEducation(editingEntry.id, data);
      } else {
        await addEducation(data);
      }

      closeModal();
      await loadEducation();
      onSuccess?.();
    } catch (error) {
      setError(getErrorMessage(error, "Unable to save education details."));
    }
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;

    setIsDeleting(true);

    try {
      await deleteEducation(entryToDelete.id);
      setEntryToDelete(null);
      await loadEducation();
      onSuccess?.();
    } catch (error) {
      setError(getErrorMessage(error, "Unable to delete education details."));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Section Header */}
      <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <GraduationCap size={22} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              Education
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Add and manage your academic qualifications.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          <Plus size={16} />
          Add Education
        </button>
      </div>

      {/* Education List */}
      <div className="p-6 sm:px-8">
        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-40 rounded bg-slate-200" />
                  <div className="h-3 w-64 max-w-full rounded bg-slate-200" />
                  <div className="h-3 w-48 rounded bg-slate-200" />
                </div>

                <div className="flex gap-2 self-end sm:self-center">
                  <div className="h-8 w-16 rounded-lg bg-slate-200" />
                  <div className="h-8 w-20 rounded-lg bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}

            <button
              type="button"
              onClick={loadEducation}
              className="ml-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <GraduationCap
              size={32}
              className="mx-auto text-slate-400"
            />

            <p className="mt-3 text-sm font-medium text-slate-700">
              No education added yet
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Add your academic qualifications to complete your profile.
            </p>

            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} />
              Add your first education entry
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {entry.degree}
                    </h3>

                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-600">
                      {educationLevelLabels[entry.educationLevel] ?? entry.educationLevel}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-slate-600">
                    {entry.institution} • {entry.specialization}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {entry.startYear} – {entry.passingYear} • Grade:{" "}
                    <span className="font-medium text-slate-700">
                      {entry.grade}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => openEditModal(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => setEntryToDelete(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl">
            <EducationForm
              initialData={editingEntry}
              onSubmitEntry={handleSaveEntry}
              onCancel={closeModal}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {entryToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Education Entry?
            </h3>

            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-medium text-slate-800">
                {entryToDelete.degree}
              </span>{" "}
              from{" "}
              <span className="font-medium text-slate-800">
                {entryToDelete.institution}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setEntryToDelete(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
