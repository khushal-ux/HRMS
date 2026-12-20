import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { BriefcaseBusiness, X } from "lucide-react";
import type { ExperienceEntry, ExperienceFormInput } from "../types/onboarding.types";
import { getOnboardingDraft, saveOnboardingDraft } from "../api/onboardingApi";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";

type ExperienceFormValues = Omit<ExperienceFormInput, "end_date"> & { end_date: string };
interface Props { initialData?: ExperienceEntry | null; onSubmitEntry: (data: ExperienceFormInput) => Promise<void>; onCancel: () => void; }
const blank: ExperienceFormValues = { company_name: "", job_title: "", employment_type: "Full-time", start_date: "", end_date: "", currently_working: false, description: "" };
const isCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};
const experienceSchema = yup.object({
  company_name: yup.string().trim().min(2, "Company name must be at least 2 characters").max(120, "Company name must be 120 characters or fewer").required("Company name is required"),
  job_title: yup.string().trim().min(2, "Job title must be at least 2 characters").max(120, "Job title must be 120 characters or fewer").required("Job title is required"),
  employment_type: yup.string().test("valid-type", "Select a valid employment type", (value) => !value || ["Full-time", "Part-time", "Contract", "Internship", "Freelance"].includes(value)).required("Employment type is required"),
  start_date: yup.string().required("Start date is required").test("valid-start", "Enter a valid start date", (value) => Boolean(value && isCalendarDate(value))),
  end_date: yup.string().defined()
    .test("required-end", "End date is required when you are not currently working", (value, context) => context.parent.currently_working || Boolean(value))
    .test("valid-end", "Enter a valid end date", (value, context) => context.parent.currently_working || !value || isCalendarDate(value))
    .test("date-order", "End date cannot be before the start date", (value, context) => context.parent.currently_working || !value || !context.parent.start_date || value >= context.parent.start_date),
  currently_working: yup.boolean().required(),
  description: yup.string().max(1000, "Description must be 1000 characters or fewer").defined(),
});
const inputClass = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export function ExperienceForm({ initialData, onSubmitEntry, onCancel }: Props) {
  const { register, handleSubmit, reset, getValues, setValue, control, formState: { errors, isSubmitting, isDirty } } = useForm<ExperienceFormValues>({ resolver: yupResolver(experienceSchema), mode: "onBlur", defaultValues: blank });
  const draftScope = initialData?.id ?? "new";
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("experience", values, draftScope) });
  const currentlyWorking = useWatch({ control, name: "currently_working" });
  useEffect(() => {
    const baseValues = initialData ? { ...initialData, end_date: initialData.end_date ?? "" } : blank;
    reset(getOnboardingDraft("experience", baseValues, draftScope));
  }, [draftScope, initialData, reset]);

  const submit = async (values: ExperienceFormValues) => {
    await onSubmitEntry({ ...values, end_date: values.currently_working ? null : values.end_date || null });
  };

  return (
    <form onSubmit={handleSubmit(submit)} onBlurCapture={autosave.onBlurCapture} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5"><div className="flex items-center gap-3"><span className="rounded-xl bg-indigo-50 p-3 text-indigo-600"><BriefcaseBusiness size={21} /></span><div><h2 className="font-semibold text-slate-900">{initialData ? "Edit Experience" : "Add Experience"}</h2><p className="mt-1 text-sm text-slate-500">Enter your employment details.</p></div></div><div className="flex items-center gap-3"><AutosaveFeedback isDirty={isDirty} status={autosave.status} /><button type="button" onClick={onCancel} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={20} /></button></div></header>
      <div className="grid gap-4 px-6 py-6 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Company name<input maxLength={120} {...register("company_name")} className={inputClass} />{errors.company_name && <small className="text-rose-600">{errors.company_name.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">Job title<input maxLength={120} {...register("job_title")} className={inputClass} />{errors.job_title && <small className="text-rose-600">{errors.job_title.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">Employment type<select {...register("employment_type")} className={inputClass}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option><option>Freelance</option></select>{errors.employment_type && <small className="text-rose-600">{errors.employment_type.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">Start date<input type="date" {...register("start_date")} className={inputClass} />{errors.start_date && <small className="text-rose-600">{errors.start_date.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">End date<input type="date" {...register("end_date")} disabled={currentlyWorking} className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`} />{errors.end_date && <small className="text-rose-600">{errors.end_date.message}</small>}</label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-700"><input type="checkbox" {...register("currently_working", { onChange: (event) => { if (event.target.checked) setValue("end_date", ""); } })} className="h-4 w-4 accent-indigo-600" />Currently working here</label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea rows={3} maxLength={1000} {...register("description")} className={inputClass} />{errors.description && <small className="text-rose-600">{errors.description.message}</small>}</label>
      </div>
      <footer className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancel</button><button disabled={isSubmitting} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-60">{isSubmitting ? "Saving..." : "Save Experience"}</button></footer>
    </form>
  );
}
