import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddressForm } from "../../features/onboarding/components/AddressForm";

const { mockGetProfile, mockApiEnabled } = vi.hoisted(() => ({
  mockGetProfile: vi.fn(),
  mockApiEnabled: { value: false },
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getProfile: mockGetProfile,
  getOnboardingDraft: vi.fn((_section, fallback) => fallback),
  saveOnboardingDraft: vi.fn(),
  updateAddresses: vi.fn(),
}));

vi.mock("../../features/auth/auth", () => ({
  isOnboardingApiEnabled: () => mockApiEnabled.value,
}));

vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

describe("AddressForm copy-current behavior", () => {
  beforeEach(() => {
    mockApiEnabled.value = false;
    mockGetProfile.mockReset();
  });

  it("copies all current fields and leaves permanent values intact when unchecked", async () => {
    const user = userEvent.setup();
    render(<AddressForm />);

    const addressLines = screen.getAllByPlaceholderText("House no., street, locality");
    const cities = screen.getAllByPlaceholderText("Enter city");
    const states = screen.getAllByPlaceholderText("Enter state");
    const postalCodes = screen.getAllByPlaceholderText("6-digit PIN code");
    const countries = screen.getAllByPlaceholderText("Enter country");

    await user.type(addressLines[0], "42 Green Street");
    await user.type(cities[0], "Bengaluru");
    await user.type(states[0], "Karnataka");
    await user.type(postalCodes[0], "560001");
    await user.clear(countries[0]);
    await user.type(countries[0], "India");

    const copyCheckbox = screen.getByRole("checkbox", {
      name: "Permanent address is the same as current address",
    });
    await user.click(copyCheckbox);

    await waitFor(() => {
      expect(addressLines[1]).toHaveValue("42 Green Street");
      expect(cities[1]).toHaveValue("Bengaluru");
      expect(states[1]).toHaveValue("Karnataka");
      expect(postalCodes[1]).toHaveValue("560001");
      expect(countries[1]).toHaveValue("India");
    });

    await user.click(copyCheckbox);

    expect(addressLines[1]).toHaveValue("42 Green Street");
    expect(cities[1]).toHaveValue("Bengaluru");
    expect(states[1]).toHaveValue("Karnataka");
    expect(postalCodes[1]).toHaveValue("560001");
    expect(countries[1]).toHaveValue("India");
  });

  it("loads saved current and permanent addresses from the profile", async () => {
    mockApiEnabled.value = true;
    mockGetProfile.mockResolvedValue({
      addresses: {
        currentAddress: {
          addressLine: "42 Green Street",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "India",
        },
        permanentAddress: {
          addressLine: "7 Lake Road",
          city: "Mysuru",
          state: "Karnataka",
          postalCode: "570001",
          country: "India",
        },
      },
    });

    render(<AddressForm />);

    await waitFor(() => {
      expect(screen.getAllByPlaceholderText("House no., street, locality")[0]).toHaveValue("42 Green Street");
      expect(screen.getAllByPlaceholderText("Enter city")[1]).toHaveValue("Mysuru");
      expect(screen.getAllByPlaceholderText("6-digit PIN code")[1]).toHaveValue("570001");
    });
  });
});
