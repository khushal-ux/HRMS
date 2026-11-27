
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { getCompletion } from "../api/onboardingApi";

const SECTION_CONFIG = [
  { id: 1, key: "primary", title: "Primary Info" },
  { id: 2, key: "contact", title: "Contact Info" },
  { id: 3, key: "education", title: "Education" },
  { id: 4, key: "experience", title: "Experience" },
  { id: 5, key: "relations", title: "Family Relations" },
  { id: 6, key: "identity", title: "Identity" },
  { id: 7, key: "address", title: "Address" },
  { id: 8, key: "documents", title: "Documents" },
];

const CompletionTracker: React.FC = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["onboarding-completion"],
    queryFn: getCompletion,
  });

  const completedSteps = data?.completedSteps ?? [];

  const sections = SECTION_CONFIG.map((section) => ({
    ...section,
    completed: completedSteps.includes(section.key),
  }));

  const completedCount = sections.filter(
    (section) => section.completed
  ).length;

  const percentage = Math.round(
    (completedCount / sections.length) * 100
  );

  if (isLoading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm animate-pulse">
        <div className="mb-4 h-6 w-48 rounded bg-gray-200" />

        {SECTION_CONFIG.map((section) => (
          <div key={section.id} className="flex items-center gap-3 py-3">
            <div className="h-5 w-5 rounded-full bg-gray-200" />
            <div className="h-4 w-40 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-600">
        Unable to load onboarding progress.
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
                section.completed
                  ? "font-bold text-green-600"
                  : "text-gray-400"
              }
            >
              {section.completed ? "✓" : "○"}
            </span>

            <span
              className={
                section.completed ? "text-gray-900" : "text-gray-400"
              }
            >
              {section.title}
            </span>
          </div>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm text-gray-500">Overall Progress</span>
        <span className="text-sm font-semibold text-blue-600">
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
