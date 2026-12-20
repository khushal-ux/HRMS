
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import DocumentVerificationPage from "./DocumentVerificationPage";
import { getPendingDocuments, verifyDocument } from "../api/documentsApi";

// Mock API functions
vi.mock("../api/documentsApi", () => ({
  getPendingDocuments: vi.fn(),
  verifyDocument: vi.fn(),
}));

// Sample document
const mockDocument = {
  id: "1",
  employee_name: "John Doe",
  doc_category: "Aadhaar",
  verification_status: "PENDING" as const,
  uploaded_at: "2026-11-25T10:00:00Z",
  file_url: "https://example.com/document.pdf",
};

// Helper to render component
const renderComponent = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <DocumentVerificationPage />
    </QueryClientProvider>
  );
};

describe("DocumentVerificationPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(getPendingDocuments).mockResolvedValue([
      mockDocument,
    ]);

    vi.mocked(verifyDocument).mockResolvedValue({});
  });

  it("calls verifyDocument when Verify is clicked", async () => {
  renderComponent();

  const verifyButton = await screen.findByRole("button", {
    name: "Verify",
  });

  fireEvent.click(verifyButton);

  await waitFor(() => {
    expect(verifyDocument).toHaveBeenCalled();
  });

  console.log(
    "Actual verifyDocument calls:",
    vi.mocked(verifyDocument).mock.calls
  );
});
  

  it("opens rejection modal and requires a rejection note", async () => {
    renderComponent();

    const rejectButton = await screen.findByRole("button", {
      name: "Reject",
    });

    fireEvent.click(rejectButton);

    const noteInput = screen.getByLabelText("Reason for rejection");

    expect(noteInput).toBeInTheDocument();

    fireEvent.blur(noteInput);

    expect(
      screen.getByText("A rejection note is required.")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Reject document",
      })
    ).toBeDisabled();
  });

  it("does not call verifyDocument when rejection note is empty", async () => {
    renderComponent();

    const rejectButton = await screen.findByRole("button", {
      name: "Reject",
    });

    fireEvent.click(rejectButton);

    const noteInput = screen.getByLabelText("Reason for rejection");

    fireEvent.change(noteInput, {
      target: { value: "   " },
    });

    fireEvent.blur(noteInput);

    const confirmButton = screen.getByRole("button", {
      name: "Reject document",
    });

    expect(confirmButton).toBeDisabled();
    expect(verifyDocument).not.toHaveBeenCalled();
  });

  it("sends rejection note when a valid note is submitted", async () => {
    renderComponent();

    const rejectButton = await screen.findByRole("button", {
      name: "Reject",
    });

    fireEvent.click(rejectButton);

    const noteInput = screen.getByLabelText("Reason for rejection");

    fireEvent.change(noteInput, {
      target: { value: "Document is unclear" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Reject document",
      })
    );

  await waitFor(() => {
  expect(verifyDocument).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "1",
      action: "REJECT",
      rejection_note: "Document is unclear",
    }),
    expect.anything()
  );
});
});
});
