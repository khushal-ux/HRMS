import { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, Pencil, Plus, Trash2 } from "lucide-react";
import { addExperience, deleteExperience, getExperiences, updateExperience } from "../api/onboardingApi";
import type { ExperienceEntry, ExperienceFormInput } from "../types/onboarding.types";
import { ExperienceForm } from "./ExperienceForm";

export function ExperienceSection({ onSuccess }: { onSuccess?: () => void }) {
  const [entries, setEntries] = useState<ExperienceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ExperienceEntry | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try { setEntries(await getExperiences()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load experience."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    getExperiences().then((items) => { if (active) setEntries(items); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load experience."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const save = async (data: ExperienceFormInput) => {
    setError("");
    try {
      if (editing) await updateExperience(editing.id, data);
      else await addExperience(data);
      setModalOpen(false);
      setEditing(null);
      await reload();
      onSuccess?.();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save experience."); }
  };

  const remove = async (id: string) => {
    setDeleting(id);
    try { await deleteExperience(id); await reload(); onSuccess?.(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete experience."); }
    finally { setDeleting(null); }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8"><div className="flex items-center gap-3"><span className="rounded-xl bg-indigo-50 p-3 text-indigo-600"><BriefcaseBusiness size={22} /></span><div><h2 className="text-lg font-semibold text-slate-900">Work Experience</h2><p className="mt-1 text-sm text-slate-500">Add and manage your employment history.</p></div></div><button type="button" onClick={() => { setEditing(null); setModalOpen(true); }} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white"><Plus size={16} />Add Experience</button></header>
      <div className="space-y-3 p-6 sm:px-8">
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {loading ? <p className="py-6 text-center text-sm text-slate-500">Loading experience...</p> : entries.length === 0 ? <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">No work experience added yet.</p> : entries.map((entry) => (
          <article key={entry.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"><div><h3 className="font-semibold text-slate-900">{entry.job_title} · {entry.company_name}</h3><p className="mt-1 text-sm text-slate-600">{entry.employment_type} · {entry.start_date} – {entry.currently_working ? "Present" : entry.end_date || "End date not provided"}</p>{entry.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{entry.description}</p>}</div><div className="flex gap-2"><button type="button" onClick={() => { setEditing(entry); setModalOpen(true); }} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs"><Pencil size={14} />Edit</button><button type="button" disabled={deleting === entry.id} onClick={() => void remove(entry.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs text-rose-600 disabled:opacity-50"><Trash2 size={14} />{deleting === entry.id ? "Deleting..." : "Delete"}</button></div></article>
        ))}
      </div>
      {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4"><div className="my-8 w-full max-w-2xl"><ExperienceForm initialData={editing} onSubmitEntry={save} onCancel={() => { setModalOpen(false); setEditing(null); }} /></div></div>}
    </section>
  );
}
