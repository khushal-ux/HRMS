import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExperienceForm } from "../../features/onboarding/components/ExperienceForm";

const { mockSubmit } = vi.hoisted(() => ({ mockSubmit: vi.fn() }));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  saveOnboardingDraft: vi.fn(),
  getOnboardingDraft: (_section: string, fallback: unknown) => fallback,
}));

vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

describe("ExperienceForm", () => {
  it("requires an end date when the employee is no longer working there", async () => {
    const user = userEvent.setup();
    mockSubmit.mockReset().mockResolvedValue(undefined);
    render(<ExperienceForm onSubmitEntry={mockSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText("Company name"), "Acme");
    await user.type(screen.getByLabelText("Job title"), "Engineer");
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2020-01-15" },
    });
    await user.click(screen.getByRole("button", { name: "Save Experience" }));

    expect(await screen.findByText("End date is required when you are not currently working")).toBeInTheDocument();
    expect(mockSubmit).not.toHaveBeenCalled();
  });
});
