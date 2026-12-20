
import React, { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import confetti from "canvas-confetti";
import { getCompletion } from "../api/onboardingApi";

const SECTION_CONFIG = [
  { id: "primary", key: "primary", title: "Primary Info" },
  { id: "contact", key: "contact", title: "Contact Info" },
  { id: "education", key: "education", title: "Education" },
  { id: "experience", key: "experience", title: "Experience" },
  { id: "relations", key: "relations", title: "Family Relations" },
  { id: "identity", key: "identity", title: "Identity" },
  { id: "address", key: "address", title: "Address" },
  { id: "documents", key: "documents", title: "Documents" },
  { id: "assets", key: "assets", title: "Assets" },
];

const CompletionTracker: React.FC = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["onboarding-completion"],
    queryFn: getCompletion,
  });

  const completedSteps = data?.completedSteps ?? [];
  const percentage = data?.percentage ?? 0;

  const sections = SECTION_CONFIG.map((section) => ({
    ...section,
    completed: completedSteps.includes(section.key),
  }));

  const completedCount = sections.filter((section) => section.completed).length;

  const hasCelebrated = useRef(false);

  useEffect(() => {
    if (percentage === 100 && !hasCelebrated.current) {
      confetti();
      hasCelebrated.current = true;
    }

    if (percentage < 100) {
      hasCelebrated.current = false;
    }
  }, [percentage]);

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-600">
        Unable to load onboarding progress.
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-6">
        <div className="h-6 w-48 rounded bg-gray-200" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        Onboarding Progress
      </h2>

      <div className="mb-4">
        {sections.map((section) => (
          <div key={section.id} className="flex items-center gap-3 py-2.5">
            <span
              className={
                section.completed ? "font-bold text-green-600" : "text-gray-400"
              }
            >
              {section.completed ? "✓" : "○"}
            </span>

            <span
              className={section.completed ? "text-gray-900" : "text-gray-400"}
            >
              {section.title}
            </span>
          </div>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm text-gray-500">Overall Progress</span>
        <span className="text-sm font-semibold text-blue-600" aria-live="polite">
          {percentage}%
        </span>
      </div>

      <div className="mb-3 h-2 w-full rounded-full bg-gray-200">
        <div
          className="h-2 rounded-full bg-blue-600 transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="text-sm text-gray-500">
        {completedCount} of {sections.length} sections completed
      </p>
    </div>
  );
};

export default CompletionTracker;
