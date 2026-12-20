
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingLayout } from "../../features/onboarding/components/OnboardingLayout";

const { mockGetCompletion } = vi.hoisted(() => ({
  mockGetCompletion: vi.fn(),
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getCompletion: mockGetCompletion,
}));

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

const STEP_LABELS = [
  "Primary Info",
  "Education",
  "Experience",
  "Family Relations",
  "Address",
  "Identity",
  "Documents",
  "Assets",
  "Completion",
];

const renderLayout = (
  props: Partial<React.ComponentProps<typeof OnboardingLayout>> = {}
) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <OnboardingLayout activeStep="primary" {...props}>
        <div>page content</div>
      </OnboardingLayout>
    </QueryClientProvider>
  );
};

// Updated accessible navigation name
const sidebar = () =>
  screen.getByRole("navigation", {
    name: "Onboarding progress",
  });

beforeEach(() => {
  mockGetCompletion.mockReset().mockResolvedValue({
    completedSteps: ["primary", "contact", "education"],
    hasRejectedDocument: false,
    percentage: 33,
  });
});

describe("OnboardingLayout – sidebar", () => {
  it("lists all onboarding steps and marks the active one", () => {
    renderLayout({ activeStep: "education" });

    STEP_LABELS.forEach((label) => {
      expect(
        within(sidebar()).getByRole("button", {
          name: new RegExp(label, "i"),
        })
      ).toBeInTheDocument();
    });

    expect(
      within(sidebar()).getByRole("button", {
        name: /education/i,
      })
    ).toHaveAttribute("aria-current", "step");

    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("does not mark inactive steps as current", () => {
    renderLayout({ activeStep: "education" });

    expect(
      within(sidebar()).getByRole("button", {
        name: /primary info/i,
      })
    ).not.toHaveAttribute("aria-current");
  });

  it("calls onSelectStep with the step id when a step is clicked", async () => {
    const user = userEvent.setup();
    const onSelectStep = vi.fn();

    renderLayout({ onSelectStep });

    await user.click(
      within(sidebar()).getByRole("button", {
        name: /documents/i,
      })
    );

    expect(onSelectStep).toHaveBeenCalledWith("documents");
  });

  it("shows step status and progress from getCompletion", async () => {
    renderLayout({ activeStep: "experience" });

    const primary = within(sidebar()).getByRole("button", {
      name: /primary info/i,
    });

    await waitFor(() => {
      expect(primary).toHaveTextContent("Completed");
    });

    expect(
      within(sidebar()).getByRole("button", {
        name: /experience/i,
      })
    ).toHaveTextContent("In progress");

    expect(
      within(sidebar()).getByRole("button", {
        name: /address/i,
      })
    ).toHaveTextContent("Not started");

    expect(
      screen.getByText("3 of 9 sections completed")
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(
          screen.getByRole("progressbar", {
            name: "Onboarding completion",
          })
        ).toHaveAttribute("aria-valuenow", "33");
      },
      { timeout: 3000 }
    );
  });

  it("renders the overall onboarding progress bar", () => {
    renderLayout();

    expect(
      screen.getByRole("progressbar", {
        name: "Onboarding completion",
      })
    ).toBeInTheDocument();
  });
});

describe("OnboardingLayout – responsive menu", () => {
  it("applies responsive classes to desktop sidebar and mobile menu button", () => {
    renderLayout();

    expect(sidebar().closest("aside")).toHaveClass(
      "hidden",
      "md:block"
    );

    expect(
      screen.getByRole("button", {
        name: /open navigation menu/i,
      })
    ).toHaveClass("md:hidden");
  });

  it("opens the hamburger menu and keeps every step navigable", async () => {
    const user = userEvent.setup();
    const onSelectStep = vi.fn();

    renderLayout({ onSelectStep });

    const toggle = screen.getByRole("button", {
      name: /open navigation menu/i,
    });

    expect(toggle).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.queryByRole("navigation", {
        name: "Mobile onboarding steps",
      })
    ).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const menu = screen.getByRole("navigation", {
      name: "Mobile onboarding steps",
    });

    STEP_LABELS.forEach((label) => {
      expect(
        within(menu).getByRole("button", {
          name: new RegExp(label, "i"),
        })
      ).toBeInTheDocument();
    });

    await user.click(
      within(menu).getByRole("button", {
        name: /address/i,
      })
    );

    expect(onSelectStep).toHaveBeenCalledWith("address");

    expect(
      screen.queryByRole("navigation", {
        name: "Mobile onboarding steps",
      })
    ).not.toBeInTheDocument();
  });
});
