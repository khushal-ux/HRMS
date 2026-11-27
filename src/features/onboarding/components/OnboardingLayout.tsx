
import React from "react";

export interface OnboardingLayoutProps {
  activeStep: string;
  onSelectStep?: (step: string) => void;
  children: React.ReactNode;
}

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

export const OnboardingLayout: React.FC<OnboardingLayoutProps> = ({
  activeStep,
  onSelectStep,
  children,
}) => {
  return (
    <div className="flex min-h-[calc(100vh-64px)] bg-slate-50">

      {/* Onboarding Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-5 md:block">

        <div className="mb-6">
          <h2 className="text-lg font-semibold text-slate-800">
            Employee Onboarding
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Complete employee profile
          </p>
        </div>

        <nav>
          <ul className="space-y-1">
            {ONBOARDING_STEPS.map((step, index) => {
              const isActive = activeStep === step.id;

              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStep?.(step.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition-all
                    ${
                      isActive
                        ? "bg-indigo-50 font-medium text-indigo-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium
                      ${
                        isActive
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {index + 1}
                    </span>

                    <span>{step.label}</span>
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
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-4xl">
          {children}
        </div>
      </main>
    </div>
  );
};
