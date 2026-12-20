import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityForm } from "../../features/onboarding/components/IdentityForm";

const { mockGetIdentity, mockUpdateIdentity } = vi.hoisted(() => ({
  mockGetIdentity: vi.fn(),
  mockUpdateIdentity: vi.fn(),
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getIdentity: mockGetIdentity,
  updateIdentity: mockUpdateIdentity,
  saveOnboardingDraft: vi.fn(),
  getOnboardingDraft: (_section: string, fallback: unknown) => fallback,
}));

vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

describe("IdentityForm", () => {
  beforeEach(() => {
    mockGetIdentity.mockReset().mockResolvedValue({
      doc_type: "AADHAAR",
      doc_number: "XXXX-XXXX-1234",
    });
    mockUpdateIdentity.mockReset().mockResolvedValue({ success: true });
  });

  it("shows a saved identity mask without putting it into the editable field", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<IdentityForm onSuccess={onSuccess} />);

    expect(await screen.findAllByText("XXXX-XXXX-1234")).toHaveLength(2);
    expect(screen.getByLabelText(/document number/i)).toHaveValue("");
    await user.click(screen.getByRole("button", { name: /save & next/i }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(mockUpdateIdentity).not.toHaveBeenCalled();
  });
});
