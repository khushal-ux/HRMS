import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RelationsForm } from "../../features/onboarding/components/RelationsForm";

const { mockGetProfile, mockApiEnabled } = vi.hoisted(() => ({
  mockGetProfile: vi.fn(),
  mockApiEnabled: { value: true },
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getProfile: mockGetProfile,
  updateRelations: vi.fn(),
  saveOnboardingDraft: vi.fn(),
  getOnboardingDraft: (_section: string, fallback: unknown) => fallback,
}));

vi.mock("../../features/auth/auth", () => ({
  isOnboardingApiEnabled: () => mockApiEnabled.value,
}));

vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

describe("RelationsForm", () => {
  beforeEach(() => {
    mockApiEnabled.value = true;
    mockGetProfile.mockReset().mockResolvedValue({
      relations: [
        { relation_type: "Mother", name: "Meera", phone: "9876543210" },
        { relation_type: "Father", name: "Ravi", phone: "9876543211" },
        { relation_type: "Spouse", name: "", phone: "" },
        { relation_type: "Child", name: "Aarav", phone: "9876543213" },
      ],
    });
  });

  it("loads saved family relation entries from the profile", async () => {
    render(<RelationsForm />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Mother's name")).toHaveValue("Meera");
      expect(screen.getByPlaceholderText("Father's name")).toHaveValue("Ravi");
      expect(screen.getByPlaceholderText("Child's name")).toHaveValue("Aarav");
      expect(screen.getAllByPlaceholderText("Phone number")[3]).toHaveValue("9876543213");
    });
  });
});
