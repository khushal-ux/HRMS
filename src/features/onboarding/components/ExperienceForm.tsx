import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BriefcaseBusiness, X } from "lucide-react";
import type { ExperienceEntry, ExperienceFormInput } from "../types/onboarding.types";

type ExperienceFormValues = Omit<ExperienceFormInput, "end_date"> & { end_date: string };
interface Props { initialData?: ExperienceEntry | null; onSubmitEntry: (data: ExperienceFormInput) => Promise<void>; onCancel: () => void; }
const blank: ExperienceFormValues = { company_name: "", job_title: "", employment_type: "Full-time", start_date: "", end_date: "", currently_working: false, description: "" };
const inputClass = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export function ExperienceForm({ initialData, onSubmitEntry, onCancel }: Props) {
  const { register, handleSubmit, reset, setValue, control, formState: { errors, isSubmitting } } = useForm<ExperienceFormValues>({ defaultValues: blank });
  const currentlyWorking = useWatch({ control, name: "currently_working" });
  useEffect(() => {
    reset(initialData ? { ...initialData, end_date: initialData.end_date ?? "" } : blank);
  }, [initialData, reset]);

  const submit = async (values: ExperienceFormValues) => {
    await onSubmitEntry({ ...values, end_date: values.currently_working ? null : values.end_date || null });
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      <header className="flex items-center justify-between border-b border-slate-100 px-6 py-5"><div className="flex items-center gap-3"><span className="rounded-xl bg-indigo-50 p-3 text-indigo-600"><BriefcaseBusiness size={21} /></span><div><h2 className="font-semibold text-slate-900">{initialData ? "Edit Experience" : "Add Experience"}</h2><p className="mt-1 text-sm text-slate-500">Enter your employment details.</p></div></div><button type="button" onClick={onCancel} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={20} /></button></header>
      <div className="grid gap-4 px-6 py-6 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Company name<input {...register("company_name", { required: "Company name is required" })} className={inputClass} />{errors.company_name && <small className="text-rose-600">{errors.company_name.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">Job title<input {...register("job_title", { required: "Job title is required" })} className={inputClass} />{errors.job_title && <small className="text-rose-600">{errors.job_title.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">Employment type<select {...register("employment_type", { required: true })} className={inputClass}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option><option>Freelance</option></select></label>
        <label className="text-sm font-medium text-slate-700">Start date<input type="date" {...register("start_date", { required: "Start date is required" })} className={inputClass} />{errors.start_date && <small className="text-rose-600">{errors.start_date.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700">End date<input type="date" {...register("end_date")} disabled={currentlyWorking} className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`} /></label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-700"><input type="checkbox" {...register("currently_working", { onChange: (event) => { if (event.target.checked) setValue("end_date", ""); } })} className="h-4 w-4 accent-indigo-600" />Currently working here</label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea rows={3} {...register("description")} className={inputClass} /></label>
      </div>
      <footer className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancel</button><button disabled={isSubmitting} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-60">{isSubmitting ? "Saving..." : "Save Experience"}</button></footer>
    </form>
  );
}
