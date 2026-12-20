
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CompletionTracker from "./CompletionTracker";
import { getCompletion } from "../api/onboardingApi";
import confetti from "canvas-confetti";

// Mock the API function
vi.mock("../api/onboardingApi", () => ({
  getCompletion: vi.fn(),
}));

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

// Helper to render component with React Query
const renderComponent = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CompletionTracker />
    </QueryClientProvider>
  );
};

// Test cases
describe("CompletionTracker", () => {

  // Test 1: Check 0% progress
  it("shows 0% when no sections are complete", async () => {
    vi.mocked(getCompletion).mockResolvedValue({
      percentage: 0,
      completedSteps: [],
      hasRejectedDocument: false,
    });

    renderComponent();

    expect(await screen.findByText("0%")).toBeInTheDocument();
  });

  // Test 2: Check all sections are incomplete
  it("shows all sections as incomplete when progress is 0%", async () => {
    vi.mocked(getCompletion).mockResolvedValue({
      percentage: 0,
      completedSteps: [],
      hasRejectedDocument: false,
    });

    renderComponent();

    const sectionNames = [
      "Primary Info",
      "Contact Info",
      "Education",
      "Experience",
      "Family Relations",
      "Identity",
      "Address",
      "Documents",
      "Assets",
    ];

    for (const name of sectionNames) {
      const section = await screen.findByText(name);
      expect(section).toHaveClass("text-gray-400");
    }
  });

});


it("shows 100% when all sections are complete", async () => {
  vi.mocked(getCompletion).mockResolvedValue({
    percentage: 100,
    completedSteps: [
      "primary",
      "contact",
      "education",
      "experience",
      "relations",
      "identity",
      "address",
      "documents",
      "assets",
    ],
    hasRejectedDocument: false,
  });

  renderComponent();

  expect(await screen.findByText("100%")).toBeInTheDocument();

  const sectionNames = [
    "Primary Info",
    "Contact Info",
    "Education",
    "Experience",
    "Family Relations",
    "Identity",
    "Address",
    "Documents",
    "Assets",
  ];

  for (const name of sectionNames) {
    const section = await screen.findByText(name);
    expect(section).toHaveClass("text-gray-900");
  }
});

it("triggers confetti when all sections are complete", async () => {
  vi.mocked(getCompletion).mockResolvedValue({
    percentage: 100,
    completedSteps: [
      "primary",
      "contact",
      "education",
      "experience",
      "relations",
      "identity",
      "address",
      "documents",
      "assets",
    ],
    hasRejectedDocument: false,
  });

  renderComponent();

  await screen.findByText("100%");

  expect(confetti).toHaveBeenCalledTimes(1);
});

it("announces progress changes to screen readers", async () => {
  vi.mocked(getCompletion).mockResolvedValue({
    percentage: 0,
    completedSteps: [],
    hasRejectedDocument: false,
  });

  renderComponent();

  const progress = await screen.findByText("0%");

  expect(progress).toHaveAttribute("aria-live", "polite");
});