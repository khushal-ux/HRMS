import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfilePrimaryForm } from "../../features/onboarding/components/ProfilePrimaryForm";

const { mockUpdatePrimaryDetails, mockGetProfile, mockApiEnabled } = vi.hoisted(() => ({
  mockUpdatePrimaryDetails: vi.fn(),
  mockGetProfile: vi.fn(),
  mockApiEnabled: { value: false },
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getProfile: mockGetProfile,
  updatePrimaryDetails: mockUpdatePrimaryDetails,
  saveOnboardingDraft: vi.fn(),
  getOnboardingDraft: (_key: string, defaults: unknown) => defaults,
}));

vi.mock("../../features/auth/auth", () => ({
  isOnboardingApiEnabled: () => mockApiEnabled.value,
}));

// Isolate the form from autosave timers
vi.mock("../../features/onboarding/hooks/useOnboardingAutosave", () => ({
  useOnboardingAutosave: () => ({ status: "idle", onBlurCapture: vi.fn() }),
}));

type User = ReturnType<typeof userEvent.setup>;

const getDob = (c: HTMLElement) =>
  c.querySelector<HTMLInputElement>('input[name="dateOfBirth"]')!;
const getSelect = (c: HTMLElement, name: string) =>
  c.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;

async function fillForm(user: User, container: HTMLElement, dob = "2000-05-15") {
  await user.type(screen.getByPlaceholderText("Enter first name"), "Asha");
  await user.type(screen.getByPlaceholderText("Enter last name"), "Verma");
  fireEvent.change(getDob(container), { target: { value: dob } });
  await user.selectOptions(getSelect(container, "gender"), "Female");
  await user.selectOptions(getSelect(container, "bloodGroup"), "O+");
}

describe("ProfilePrimaryForm", () => {
  beforeEach(() => {
    mockApiEnabled.value = false;
    mockGetProfile.mockReset();
    mockUpdatePrimaryDetails.mockReset();
    mockUpdatePrimaryDetails.mockResolvedValue(undefined);
  });

  it("shows required-field errors on blur", async () => {
    const user = userEvent.setup();
    render(<ProfilePrimaryForm />);

    await user.click(screen.getByPlaceholderText("Enter first name"));
    await user.tab();
    expect(await screen.findByText("First name is required")).toBeInTheDocument();

    await user.click(screen.getByPlaceholderText("Enter last name"));
    await user.tab();
    expect(await screen.findByText("Last name is required")).toBeInTheDocument();
  });

  it("rejects a future date of birth and does not submit", async () => {
    const user = userEvent.setup();
    const { container } = render(<ProfilePrimaryForm />);
    const futureDob = `${new Date().getFullYear() + 1}-01-01`;

    await fillForm(user, container, futureDob);
    await user.click(screen.getByRole("button", { name: /save & next/i }));

    expect(await screen.findByText("Enter a valid past date of birth")).toBeInTheDocument();
    expect(mockUpdatePrimaryDetails).not.toHaveBeenCalled();
  });

  it("submits the correct payload for valid data", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const { container } = render(<ProfilePrimaryForm onSuccess={onSuccess} />);

    await fillForm(user, container);
    await user.click(screen.getByRole("button", { name: /save & next/i }));

    await waitFor(() => expect(mockUpdatePrimaryDetails).toHaveBeenCalledTimes(1));
    expect(mockUpdatePrimaryDetails).toHaveBeenCalledWith({
      firstName: "Asha",
      lastName: "Verma",
      dateOfBirth: "2000-05-15",
      gender: "Female",
      bloodGroup: "O+",
    });
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("populates saved primary details when backend onboarding is enabled", async () => {
    mockApiEnabled.value = true;
    mockGetProfile.mockResolvedValue({
      primary: {
        firstName: "Asha",
        lastName: "Verma",
        dateOfBirth: "2000-05-15",
        gender: "Female",
        bloodGroup: "O+",
      },
    });

    const { container } = render(<ProfilePrimaryForm />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Enter first name")).toHaveValue("Asha");
      expect(screen.getByPlaceholderText("Enter last name")).toHaveValue("Verma");
      expect(getDob(container)).toHaveValue("2000-05-15");
      expect(getSelect(container, "gender")).toHaveValue("Female");
      expect(getSelect(container, "bloodGroup")).toHaveValue("O+");
    });
  });
});