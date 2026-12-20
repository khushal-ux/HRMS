import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "../../features/onboarding/components/ContactForm";

const { mockGetProfile, mockUpdateContact, mockApiEnabled } = vi.hoisted(() => ({
  mockGetProfile: vi.fn(),
  mockUpdateContact: vi.fn(),
  mockApiEnabled: { value: true },
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getProfile: mockGetProfile,
  updateContact: mockUpdateContact,
  saveOnboardingDraft: vi.fn(),
  getOnboardingDraft: (_key: string, defaults: unknown) => defaults,
}));

vi.mock("../../features/auth/auth", () => ({
  isOnboardingApiEnabled: () => mockApiEnabled.value,
}));

vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

describe("ContactForm", () => {
  beforeEach(() => {
    mockApiEnabled.value = true;
    mockGetProfile.mockReset().mockResolvedValue({
      contact: { email: "asha@example.com", phone: "9876543210" },
    });
    mockUpdateContact.mockReset().mockResolvedValue({ success: true });
  });

  it("loads saved contact details from the profile", async () => {
    const { container } = render(<ContactForm onSuccess={vi.fn()} />);

    await waitFor(() => {
      expect(container.querySelector<HTMLInputElement>('input[name="email"]')).toHaveValue("asha@example.com");
      expect(container.querySelector<HTMLInputElement>('input[name="phone"]')).toHaveValue("9876543210");
    });
  });

  it("submits contact details and advances only after a successful save", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const { container } = render(<ContactForm onSuccess={onSuccess} />);

    await waitFor(() => expect(container.querySelector<HTMLInputElement>('input[name="email"]')).toHaveValue("asha@example.com"));
    fireEvent.change(container.querySelector<HTMLInputElement>('input[name="email"]')!, {
      target: { value: "new@example.com" },
    });
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(mockUpdateContact).toHaveBeenCalledWith({
      email: "new@example.com",
      phone: "9876543210",
    }));
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
