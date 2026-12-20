import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  UserRound,
  CalendarDays,
  Droplets,
  ArrowRight,
} from "lucide-react";
import { getOnboardingDraft, getProfile, saveOnboardingDraft, updatePrimaryDetails } from "../api/onboardingApi";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";
import { isOnboardingApiEnabled } from "../../auth/auth";
import { getErrorMessage } from "../../../utils/apiError";

const primarySchema = yup.object({
  // .required() comes first so an empty field shows "required", not "too short"
  firstName: yup
    .string()
    .trim()
    .required("First name is required")
    .min(2, "First name must be at least 2 characters")
    .max(80, "First name must be 80 characters or fewer")
    .matches(/^[\p{L}\p{M}][\p{L}\p{M}'’ -]*$/u, "Enter a valid first name"),

  lastName: yup
    .string()
    .trim()
    .required("Last name is required")
    .min(2, "Last name must be at least 2 characters")
    .max(80, "Last name must be 80 characters or fewer")
    .matches(/^[\p{L}\p{M}][\p{L}\p{M}'’ -]*$/u, "Enter a valid last name"),

  dateOfBirth: yup
    .string()
    .required("Date of birth is required")
    .test("valid-dob", "Enter a valid past date of birth", (value) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const [year, month, day] = value.split("-").map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      const today = new Date();
      const isCalendarDate = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
      const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
      return isCalendarDate && year >= 1900 && date.getTime() <= todayUtc;
    }),

  gender: yup.string().required("Please select a gender"),

  bloodGroup: yup.string().required("Please select a blood group"),
});

type PrimaryFormValues = yup.InferType<typeof primarySchema>;
const primaryDefaults: PrimaryFormValues = { firstName: "", lastName: "", dateOfBirth: "", gender: "", bloodGroup: "" };

interface ProfilePrimaryFormProps {
  onSuccess?: () => void;
}

export const ProfilePrimaryForm: React.FC<ProfilePrimaryFormProps> = ({
  onSuccess,
}) => {
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PrimaryFormValues>({
    resolver: yupResolver(primarySchema),
    defaultValues: primaryDefaults,
    mode: "onBlur",
  });
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("primary", values) });

  useEffect(() => {
    reset(getOnboardingDraft("primary", primaryDefaults));
    if (!isOnboardingApiEnabled()) return;

    let active = true;
    void getProfile()
      .then((profile) => {
        if (active) reset(profile.primary, { keepDirtyValues: true });
      })
      .catch((error: unknown) => {
        if (active) setFormError(getErrorMessage(error, "Unable to load your profile."));
      });
    return () => {
      active = false;
    };
  }, [reset]);

  const onSubmit = async (data: PrimaryFormValues) => {
    setFormError("");
    try {
      await updatePrimaryDetails(data);
      // toast.success("Primary details saved!");
      onSuccess?.();
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to save your profile."));
    }
  };

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-slate-700";

  return (
    <form onSubmit={handleSubmit(onSubmit)} onBlurCapture={autosave.onBlurCapture} className="w-full">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Form Header */}
        <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><UserRound size={22} /></div>
              <div><h2 className="text-lg font-semibold text-slate-900">Primary Information</h2><p className="mt-0.5 text-sm text-slate-500">Enter your basic personal details.</p></div>
            </div>
            <AutosaveFeedback isDirty={isDirty} status={autosave.status} />
          </div>
        </div>

        {/* Fields */}
        <div className="space-y-5 px-6 py-6 sm:px-8">
          {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          {/* First Name and Last Name */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>
                First Name <span className="text-red-500">*</span>
              </label>

              <input
                type="text"
                placeholder="Enter first name"
                {...register("firstName")}
                className={`${inputClass} ${
                  errors.firstName
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : ""
                }`}
              />

              {errors.firstName && (
                <p className="mt-1.5 text-xs text-red-500">
                  {errors.firstName.message}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                Last Name <span className="text-red-500">*</span>
              </label>

              <input
                type="text"
                placeholder="Enter last name"
                {...register("lastName")}
                className={`${inputClass} ${
                  errors.lastName
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : ""
                }`}
              />

              {errors.lastName && (
                <p className="mt-1.5 text-xs text-red-500">
                  {errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          {/* Date of Birth */}
          <div>
            <label className={labelClass}>
              Date of Birth <span className="text-red-500">*</span>
            </label>

            <div className="relative">
              <CalendarDays
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="date"
                {...register("dateOfBirth")}
                className={`${inputClass} pl-10 ${
                  errors.dateOfBirth
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : ""
                }`}
              />
            </div>

            {errors.dateOfBirth && (
              <p className="mt-1.5 text-xs text-red-500">
                {errors.dateOfBirth.message}
              </p>
            )}
          </div>

          {/* Gender and Blood Group */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass}>
                Gender <span className="text-red-500">*</span>
              </label>

              <select
                {...register("gender")}
                defaultValue=""
                className={`${inputClass} ${
                  errors.gender
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : ""
                }`}
              >
                <option value="" disabled>
                  Select gender
                </option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>

              {errors.gender && (
                <p className="mt-1.5 text-xs text-red-500">
                  {errors.gender.message}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                Blood Group <span className="text-red-500">*</span>
              </label>

              <div className="relative">
                <Droplets
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <select
                  {...register("bloodGroup")}
                  defaultValue=""
                  className={`${inputClass} pl-10 ${
                    errors.bloodGroup
                      ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                      : ""
                  }`}
                >
                  <option value="" disabled>
                    Select blood group
                  </option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                </select>
              </div>

              {errors.bloodGroup && (
                <p className="mt-1.5 text-xs text-red-500">
                  {errors.bloodGroup.message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-slate-500">
            <span className="text-red-500">*</span> Required fields
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Save & Next"}
            {!isSubmitting && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </form>
  );
};
