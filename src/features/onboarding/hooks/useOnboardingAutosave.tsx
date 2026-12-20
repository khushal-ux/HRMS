import { useCallback, useEffect, useRef, useState } from "react";
import type { FieldValues, UseFormGetValues, UseFormReset } from "react-hook-form";
import { useBeforeUnload } from "./useBeforeUnload";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

interface AutosaveOptions<T extends FieldValues> {
  isDirty: boolean;
  getValues: UseFormGetValues<T>;
  reset: UseFormReset<T>;
  saveDraft: (values: T) => Promise<void>;
  debounceMs?: number;
}

export function useOnboardingAutosave<T extends FieldValues>({
  isDirty,
  getValues,
  reset,
  saveDraft,
  debounceMs = 2000,
}: AutosaveOptions<T>) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  const saving = useRef(false);
  const queued = useRef(false);
  const latest = useRef({ isDirty, getValues, reset, saveDraft, debounceMs });
  const persistDraftRef = useRef<() => Promise<void>>(async () => undefined);
  useEffect(() => {
    latest.current = { isDirty, getValues, reset, saveDraft, debounceMs };
  }, [isDirty, getValues, reset, saveDraft, debounceMs]);
  useBeforeUnload(isDirty);

  const persistDraft = useCallback(async () => {
    if (!latest.current.isDirty) return;
    if (saving.current) {
      queued.current = true;
      return;
    }

    saving.current = true;
    const snapshot = latest.current.getValues();
    if (mounted.current) setStatus("saving");
    try {
      await latest.current.saveDraft(snapshot);
      if (mounted.current) {
        const valuesChangedDuringSave = JSON.stringify(latest.current.getValues()) !== JSON.stringify(snapshot);
        latest.current.reset(snapshot, { keepValues: true });
        setStatus(valuesChangedDuringSave ? "idle" : "saved");
      }
    } catch {
      if (mounted.current) setStatus("error");
    } finally {
      saving.current = false;
      if (queued.current) {
        queued.current = false;
        if (latest.current.isDirty) void persistDraftRef.current();
      }
    }
  }, []);
  useEffect(() => {
    persistDraftRef.current = persistDraft;
  }, [persistDraft]);

  const onBlurCapture = useCallback(() => {
    if (!latest.current.isDirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void persistDraft();
    }, latest.current.debounceMs);
  }, [persistDraft]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (latest.current.isDirty) {
        void latest.current.saveDraft(latest.current.getValues());
      }
    };
  }, []);

  return { status, onBlurCapture };
}

