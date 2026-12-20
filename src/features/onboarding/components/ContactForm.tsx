import { useEffect, useState, type FC } from "react";
import { useForm } from "react-hook-form";
import { Mail, Phone } from "lucide-react";
import { getOnboardingDraft, getProfile, saveOnboardingDraft, updateContact } from "../api/onboardingApi";
import type { ContactDetails } from "../types/onboarding.types";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";
import { isOnboardingApiEnabled } from "../../auth/auth";
import { getErrorMessage } from "../../../utils/apiError";

const defaults: ContactDetails = { email: "", phone: "" };
const inputClass = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export const ContactForm: FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [formError, setFormError] = useState("");
  const { register, handleSubmit, reset, getValues, formState: { errors, isSubmitting, isDirty } } = useForm<ContactDetails>({ defaultValues: defaults, mode: "onBlur" });
  const phoneField = register("phone", { required: "Phone number is required", pattern: { value: /^[6-9]\d{9}$/, message: "Enter a valid 10-digit mobile number" } });
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("contact", values) });

  useEffect(() => {
    reset(getOnboardingDraft("contact", defaults));
    if (!isOnboardingApiEnabled()) return;

    let active = true;
    void getProfile()
      .then((profile) => {
        if (active) reset(profile.contact, { keepDirtyValues: true });
      })
      .catch((error: unknown) => {
        if (active) setFormError(getErrorMessage(error, "Unable to load your contact details."));
      });
    return () => {
      active = false;
    };
  }, [reset]);

  const submit = async (values: ContactDetails) => {
    setFormError("");
    try {
      await updateContact(values);
      onSuccess();
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to save your contact details."));
    }
  };

  return (
    <form noValidate className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" onSubmit={handleSubmit(submit)} onBlurCapture={autosave.onBlurCapture}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
        <div><h2 className="text-lg font-semibold text-slate-900">Contact Information</h2><p className="mt-1 text-sm text-slate-500">Add your work email and phone number.</p></div>
        <AutosaveFeedback isDirty={isDirty} status={autosave.status} />
      </header>
      <div className="grid gap-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
        {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{formError}</p>}
        <label className="text-sm font-medium text-slate-700"><span className="inline-flex items-center gap-2"><Mail size={16} />Email</span><input className={inputClass} type="email" autoComplete="email" maxLength={254} {...register("email", { required: "Email is required", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address" } })} />{errors.email && <small className="text-rose-600">{errors.email.message}</small>}</label>
        <label className="text-sm font-medium text-slate-700"><span className="inline-flex items-center gap-2"><Phone size={16} />Phone</span><input className={inputClass} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10-digit mobile number" {...phoneField} onChange={(event) => { event.target.value = event.target.value.replace(/\D/g, "").slice(0, 10); void phoneField.onChange(event); }} />{errors.phone && <small className="text-rose-600">{errors.phone.message}</small>}</label>
      </div>
      <footer className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8"><button className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60" type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Continue"}</button></footer>
    </form>
  );
};
