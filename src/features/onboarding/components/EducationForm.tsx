import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { GraduationCap, X } from "lucide-react";
import type { EducationEntry, EducationFormInput } from "../types/onboarding.types";
import { getOnboardingDraft, saveOnboardingDraft } from "../api/onboardingApi";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";

const currentYear = new Date().getFullYear();
const emptyValues: EducationFormInput = { educationLevel: "", degree: "", institution: "", specialization: "", startYear: undefined as unknown as number, passingYear: undefined as unknown as number, grade: "" };

const educationSchema = yup.object({
  educationLevel: yup.string().test("valid-level", "Select a valid education level", (value) => !value || ["high-school", "senior-secondary", "diploma", "undergraduate", "postgraduate", "doctorate", "other"].includes(value)).required("Education level is required"),
  degree: yup.string().trim().max(120, "Degree or course name must be 120 characters or fewer").required("Degree or course name is required"),
  institution: yup.string().trim().max(160, "Institution name must be 160 characters or fewer").required("Institution name is required"),
  specialization: yup.string().trim().max(120, "Specialization must be 120 characters or fewer").required("Specialization is required"),
  startYear: yup
    .number()
    .typeError("Enter a valid start year")
    .required("Start year is required")
    .integer("Enter a valid year")
    .min(1950, "Enter a valid year")
    .max(currentYear, "Start year cannot be in the future"),
  passingYear: yup
    .number()
    .typeError("Enter a valid passing year")
    .required("Passing year is required")
    .integer("Enter a valid year")
    .min(1950, "Enter a valid year")
    .max(currentYear + 10, "Enter a valid passing year"),
  grade: yup
    .string()
    .trim()
    .required("Grade or percentage is required")
    .max(20, "Grade is too long"),
}).test("year-order", function (values) {
  if (!values || !Number.isInteger(values.startYear) || !Number.isInteger(values.passingYear) || values.passingYear >= values.startYear) return true;
  return this.createError({ path: "passingYear", message: "Passing year must be the same as or later than start year" });
});

interface EducationFormProps {
  initialData?: EducationEntry | null;
  onSubmitEntry: (data: EducationFormInput) => Promise<void> | void;
  onCancel?: () => void;
}

export const EducationForm: React.FC<EducationFormProps> = ({
  initialData,
  onSubmitEntry,
  onCancel,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EducationFormInput>({
    resolver: yupResolver(educationSchema),
    mode: "onBlur",
    defaultValues: emptyValues,
  });

  const draftScope = initialData?.id ?? "new";
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("education", values, draftScope) });

  useEffect(() => {
    const baseValues = initialData ? {
        educationLevel: initialData.educationLevel,
        degree: initialData.degree,
        institution: initialData.institution,
        specialization: initialData.specialization,
        startYear: initialData.startYear,
        passingYear: initialData.passingYear,
        grade: initialData.grade,
      } : emptyValues;
    reset(getOnboardingDraft("education", baseValues, draftScope));
  }, [draftScope, initialData, reset]);

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  const onSubmit = async (data: EducationFormInput) => {
    await onSubmitEntry(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} onBlurCapture={autosave.onBlurCapture} className="w-full">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <GraduationCap size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                {initialData ? "Edit Education" : "Add Education Details"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your academic and qualification details.
              </p>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          )}
          <AutosaveFeedback isDirty={isDirty} status={autosave.status} />
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 gap-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
          <div>
            <label className={labelClass}>Education Level *</label>
            <select {...register("educationLevel")} className={inputClass}>
              <option value="" disabled>
                Select education level
              </option>
              <option value="high-school">High School</option>
              <option value="senior-secondary">Senior Secondary</option>
              <option value="diploma">Diploma</option>
              <option value="undergraduate">Undergraduate</option>
              <option value="postgraduate">Postgraduate</option>
              <option value="doctorate">Doctorate</option>
              <option value="other">Other</option>
            </select>
            {errors.educationLevel && (
              <p className="mt-1 text-xs text-red-500">
                {errors.educationLevel.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Degree / Course *</label>
            <input
              {...register("degree")}
              placeholder="e.g. B.Tech, MBA, BCA"
              className={inputClass}
            />
            {errors.degree && (
              <p className="mt-1 text-xs text-red-500">
                {errors.degree.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Institution / University *</label>
            <input
              {...register("institution")}
              placeholder="Enter institution name"
              className={inputClass}
            />
            {errors.institution && (
              <p className="mt-1 text-xs text-red-500">
                {errors.institution.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Specialization *</label>
            <input
              {...register("specialization")}
              placeholder="e.g. Computer Science"
              className={inputClass}
            />
            {errors.specialization && (
              <p className="mt-1 text-xs text-red-500">
                {errors.specialization.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Start Year *</label>
            <input
              {...register("startYear", { valueAsNumber: true })}
              type="number"
              placeholder="e.g. 2021"
              className={inputClass}
            />
            {errors.startYear && (
              <p className="mt-1 text-xs text-red-500">
                {errors.startYear.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Passing / Expected Year *</label>
            <input
              {...register("passingYear", { valueAsNumber: true })}
              type="number"
              placeholder="e.g. 2025"
              className={inputClass}
            />
            {errors.passingYear && (
              <p className="mt-1 text-xs text-red-500">
                {errors.passingYear.message}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Grade / CGPA / Percentage *</label>
            <input
              {...register("grade")}
              placeholder="e.g. 8.5 CGPA or 85%"
              className={inputClass}
            />
            {errors.grade && (
              <p className="mt-1 text-xs text-red-500">
                {errors.grade.message}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting
              ? "Saving..."
              : initialData
              ? "Update Education"
              : "Save Education"}
          </button>
        </div>
      </div>
    </form>
  );
};
