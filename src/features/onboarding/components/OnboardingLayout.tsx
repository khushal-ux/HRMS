import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import confetti from "canvas-confetti";
import { getCompletion } from "../api/onboardingApi";

export interface OnboardingLayoutProps {
  activeStep: string;
  onSelectStep?: (step: string) => void;
  children: React.ReactNode;
}

type StepStatus = "complete" | "in-progress" | "incomplete";

const ONBOARDING_STEPS = [
  { id: "primary", label: "Primary Info" },
  { id: "education", label: "Education" },
  { id: "experience", label: "Experience" },
  { id: "relations", label: "Family Relations" },
  { id: "address", label: "Address" },
  { id: "identity", label: "Identity" },
  { id: "documents", label: "Documents" },
  { id: "assets", label: "Assets" },
  { id: "completion", label: "Completion" },
];


// Every key getCompletion() can report (same list CompletionTracker uses).
const ALL_COMPLETION_KEYS = [
  "primary",
  "contact",
  "education",
  "experience",
  "relations",
  "identity",
  "address",
  "documents",
  "assets",
];

const STATUS_LABEL: Record<StepStatus, string> = {
  complete: "Completed",
  "in-progress": "In progress",
  incomplete: "Not started",
};

// Each section in the page must have id="onboarding-section-<step id>"
// e.g. <section id="onboarding-section-education" className="scroll-mt-20">
const sectionDomId = (stepId: string) => `onboarding-section-${stepId}`;

function getStepStatus(
  stepId: string,
  completedSteps: string[],
  isActive: boolean,
  hasRejectedDocument: boolean
): StepStatus {
  const done = (key: string) => completedSteps.includes(key);

  // A rejected document needs attention, so Documents is not "complete" yet.
  if (stepId === "documents" && hasRejectedDocument) return "in-progress";

  let isComplete: boolean;
  let isPartial = false;

  if (stepId === "primary") {
    // Primary Info covers both the primary and contact forms.
    isComplete = done("primary") && done("contact");
    isPartial = done("primary") !== done("contact");
  } else if (stepId === "completion") {
    isComplete = ALL_COMPLETION_KEYS.every(done);
  } else {
    isComplete = done(stepId);
  }

  if (isComplete) return "complete";
  if (isActive || isPartial) return "in-progress";
  return "incomplete";
}

function StatusIcon({ status }: { status: StepStatus }) {
  if (status === "complete") {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-500 text-white"
      >
        <svg
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 10.5l4 4 8-9" />
        </svg>
      </span>
    );
  }

  if (status === "in-progress") {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-amber-400"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="h-6 w-6 shrink-0 rounded-full border-2 border-slate-300"
    />
  );
}

export const OnboardingLayout: React.FC<OnboardingLayoutProps> = ({
  activeStep,
  onSelectStep,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  // Same query key as CompletionTracker, so React Query shares one request/cache entry.
  const { data } = useQuery({
    queryKey: ["onboarding-completion"],
    queryFn: getCompletion,
  });

  const completedSteps = data?.completedSteps ?? [];
  const hasRejectedDocument = data?.hasRejectedDocument ?? false;
  const actualPercentage = data?.percentage ?? 0;
  const [animatedPercentage, setAnimatedPercentage] = useState(0);
  const animatedValue = useRef(0);
  const didCelebrate = useRef(false);

  useEffect(() => {
    if (data === undefined) return;
    const from = animatedValue.current;
    const startedAt = performance.now();
    const duration = 850;
    let frame = 0;

    const animate = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (actualPercentage - from) * eased);
      animatedValue.current = next;
      setAnimatedPercentage(next);

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      } else if (actualPercentage === 100 && !didCelebrate.current) {
        didCelebrate.current = true;
        void confetti({ particleCount: 120, spread: 72, startVelocity: 38, origin: { y: 0.68 }, disableForReducedMotion: true });
        window.setTimeout(() => {
          void confetti({ particleCount: 70, spread: 105, startVelocity: 28, origin: { y: 0.7 }, colors: ["#4f46e5", "#7c3aed", "#10b981", "#f59e0b"], disableForReducedMotion: true });
        }, 180);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [actualPercentage, data]);

  const handleSelect = (stepId: string) => {
    onSelectStep?.(stepId);
    setMenuOpen(false);

    // Wait one frame so the section exists if the page swaps sections on step change.
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionDomId(stepId));
      if (!el) return;

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      el.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  return (
    <div className="flex min-h-[calc(100vh-64px)] bg-slate-50">
      {/* Onboarding Sidebar (sticky: stays in view while the page scrolls) */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto p-5">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-slate-800">
            Employee Onboarding
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Complete employee profile
          </p>
        </div>

        <nav aria-label="Onboarding progress">
          <ul className="space-y-1">
            {ONBOARDING_STEPS.map((step) => {
              // "contact" has no sidebar item of its own; it belongs to Primary Info.
              const isActive =
                activeStep === step.id ||
                (step.id === "primary" && activeStep === "contact");
              const status = getStepStatus(
                step.id,
                completedSteps,
                isActive,
                hasRejectedDocument
              );

              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(step.id)}
                    aria-current={isActive ? "step" : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition-all
                    ${
                      isActive
                        ? "bg-indigo-50 font-medium text-indigo-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <StatusIcon status={status} />

                    <span>{step.label}</span>
                    <span className="sr-only">{STATUS_LABEL[status]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-8 rounded-xl bg-indigo-50 p-4">
          <p className="text-sm font-medium text-indigo-800">
            Onboarding Progress
          </p>
          <p className="mt-1 text-xs leading-5 text-indigo-600">
            Complete each section to finish your employee profile.
          </p>
        </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-4xl">
          <button
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={menuOpen}
                aria-controls="mobile-steps-menu"
                onClick={() => setMenuOpen((o) => !o)}
                className="mb-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 md:hidden"
              >
                ☰ Menu
              </button>

              {menuOpen && (
                <nav
                  id="mobile-steps-menu"
                  aria-label="Mobile onboarding steps"
                  className="mb-4 rounded-xl border border-slate-200 bg-white p-2 md:hidden"
                >
                  <ul className="space-y-1">
                    {ONBOARDING_STEPS.map((step) => (
                      <li key={step.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(step.id)}
                          className="w-full rounded-lg px-3 py-3 text-left text-sm text-slate-600 hover:bg-slate-50"
                        >
                          {step.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
          <section aria-label="Overall onboarding completion" className="mb-6 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div>
                <h1 className="text-sm font-semibold text-slate-900">Onboarding progress</h1>
                <p className="text-xs text-slate-500">Progress updates as each section is completed and assets are acknowledged.</p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-indigo-700" aria-live="polite">{animatedPercentage}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Onboarding completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={animatedPercentage}
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            >
              <div className="h-full rounded-full bg-indigo-600 transition-[width] duration-150" style={{ width: `${animatedPercentage}%` }} />
            </div>
            <p className="mt-2 text-right text-xs text-slate-500">{completedSteps.length} of {ALL_COMPLETION_KEYS.length} sections completed</p>
          </section>
          {children}
        </div>
      </main>
    </div>
  );
};