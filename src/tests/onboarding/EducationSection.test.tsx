import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EducationSection } from "../../features/onboarding/components/EducationSection";

const { mockGetProfile, mockAddEducation, mockDeleteEducation, mockUpdateEducation } =
  vi.hoisted(() => ({
    mockGetProfile: vi.fn(),
    mockAddEducation: vi.fn(),
    mockDeleteEducation: vi.fn(),
    mockUpdateEducation: vi.fn(),
  }));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  getProfile: mockGetProfile,
  addEducation: mockAddEducation,
  deleteEducation: mockDeleteEducation,
  updateEducation: mockUpdateEducation,
}));

// Stub the form: one button submits sample data, one cancels
vi.mock("../../features/onboarding/components/EducationForm", async () => {
  const React = await import("react");
  return {
    EducationForm: (props: {
      onSubmitEntry: (d: unknown) => Promise<void>;
      onCancel: () => void;
    }) =>
      React.createElement(
        "div",
        { role: "dialog", "aria-label": "Education form" },
        React.createElement(
          "button",
          {
            type: "button",
            onClick: () =>
              props.onSubmitEntry({
                educationLevel: "Graduation",
                degree: "M.Sc",
                institution: "Panjab University",
                specialization: "Physics",
                startYear: 2018,
                passingYear: 2020,
                grade: "8.5",
              }),
          },
          "Submit Entry"
        ),
        React.createElement(
          "button",
          { type: "button", onClick: props.onCancel },
          "Cancel Form"
        )
      ),
  };
});

const seed = [
  {
    id: "1",
    educationLevel: "Graduation",
    degree: "B.Tech",
    institution: "IIT Delhi",
    specialization: "CSE",
    startYear: 2014,
    passingYear: 2018,
    grade: "9.0",
  },
  {
    id: "2",
    educationLevel: "Post Graduation",
    degree: "MBA",
    institution: "IIM Bangalore",
    specialization: "Finance",
    startYear: 2018,
    passingYear: 2020,
    grade: "8.0",
  },
];

let store: Array<Record<string, unknown>>;

const deleteButtons = () => screen.queryAllByRole("button", { name: /^delete$/i });

describe("EducationSection", () => {
  beforeEach(() => {
    store = seed.map((e) => ({ ...e }));
    mockGetProfile.mockReset().mockImplementation(async () => ({ education: [...store] }));
    mockAddEducation.mockReset().mockImplementation(async (data) => {
      store.push({ id: String(store.length + 10), ...data });
    });
    mockDeleteEducation.mockReset().mockImplementation(async (id: string) => {
      store = store.filter((e) => e.id !== id);
    });
    mockUpdateEducation.mockReset().mockResolvedValue(undefined);
  });

  it("opens the modal when Add Education is clicked", async () => {
    const user = userEvent.setup();
    render(<EducationSection />);
    await screen.findByText(/IIT Delhi/);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add Education" }));
    expect(screen.getByRole("dialog", { name: "Education form" })).toBeInTheDocument();
  });

  it("adds an entry on submit: list grows by one and modal closes", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<EducationSection onSuccess={onSuccess} />);
    await screen.findByText(/IIT Delhi/);
    expect(deleteButtons()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Add Education" }));
    await user.click(screen.getByRole("button", { name: "Submit Entry" }));

    expect(await screen.findByText(/Panjab University/)).toBeInTheDocument();
    expect(deleteButtons()).toHaveLength(3);
    expect(mockAddEducation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("deletes an entry after confirmation: list shrinks by one", async () => {
    const user = userEvent.setup();
    render(<EducationSection />);
    await screen.findByText(/IIT Delhi/);
    expect(deleteButtons()).toHaveLength(2);

    await user.click(deleteButtons()[0]);
    expect(screen.getByText("Delete Education Entry?")).toBeInTheDocument();
    expect(mockDeleteEducation).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Confirm Delete" }));

    await vi.waitFor(() => expect(deleteButtons()).toHaveLength(1));
    expect(mockDeleteEducation).toHaveBeenCalledWith("1");
    expect(screen.queryByText(/IIT Delhi/)).not.toBeInTheDocument();
    expect(screen.queryByText("Delete Education Entry?")).not.toBeInTheDocument();
  });

  it("keeps the entry when delete is cancelled", async () => {
    const user = userEvent.setup();
    render(<EducationSection />);
    await screen.findByText(/IIT Delhi/);

    await user.click(deleteButtons()[0]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteEducation).not.toHaveBeenCalled();
    expect(deleteButtons()).toHaveLength(2);
  });
});