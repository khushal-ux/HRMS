
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DocumentUploadCard from "../../features/onboarding/components/DocumentUploadCard";

const { mockUploadDocument } = vi.hoisted(() => ({
  mockUploadDocument: vi.fn(),
}));

vi.mock("../../features/onboarding/api/onboardingApi", () => ({
  uploadDocument: mockUploadDocument,
}));

const renderUploadCard = () =>
  render(
    <DocumentUploadCard
      replaceDocument={null}
      onReuploadComplete={vi.fn()}
      onCancelReupload={vi.fn()}
      onUploadSuccess={vi.fn()}
    />
  );

const selectCategory = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.selectOptions(
    screen.getAllByRole("combobox")[0],
    "aadhaar"
  );
};

const createFile = (size: number, name = "document.pdf") =>
  new File(
    [new Uint8Array(size)],
    name,
    { type: "application/pdf" }
  );

beforeEach(() => {
  mockUploadDocument.mockReset();
});

describe("DocumentUploadCard", () => {
  it("renders a visible label connected to the file input", () => {
    renderUploadCard();

    const fileInput = screen.getByLabelText("Choose Document");

    expect(fileInput).toBeInTheDocument();
    expect(fileInput).toHaveAttribute("type", "file");
  });

  it("accepts only PDF, JPG, JPEG and PNG files", () => {
    renderUploadCard();

    const fileInput = screen.getByLabelText("Choose Document");

    expect(fileInput).toHaveAttribute(
      "accept",
      ".pdf,.jpg,.jpeg,.png"
    );
  });

  it("keeps the upload button disabled when no file is selected", () => {
    renderUploadCard();

    expect(
      screen.getByRole("button", { name: "Upload Document" })
    ).toBeDisabled();
  });

  it("enables the upload button after selecting a category and valid file", async () => {
    const user = userEvent.setup();
    renderUploadCard();

    await selectCategory(user);

    const fileInput = screen.getByLabelText("Choose Document");

    await user.upload(fileInput, createFile(1024));

    expect(
      screen.getByRole("button", { name: "Upload Document" })
    ).toBeEnabled();
  });

  it("shows an error when the selected file exceeds 5 MB", async () => {
    const user = userEvent.setup();
    renderUploadCard();

    await selectCategory(user);

    const fileInput = screen.getByLabelText("Choose Document");

    await user.upload(
      fileInput,
      createFile(6 * 1024 * 1024, "large-document.pdf")
    );

    expect(
      screen.getByText("File size should not exceed 5 MB.")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Upload Document" })
    ).toBeDisabled();

    expect(mockUploadDocument).not.toHaveBeenCalled();
  });

  it("does not call the upload API for an oversized file", async () => {
    const user = userEvent.setup();
    renderUploadCard();

    await selectCategory(user);

    await user.upload(
      screen.getByLabelText("Choose Document"),
      createFile(5 * 1024 * 1024 + 1, "large.pdf")
    );

    expect(mockUploadDocument).not.toHaveBeenCalled();
  });

  it("shows upload progress while a valid file upload is pending", async () => {
    const user = userEvent.setup();
    renderUploadCard();

    let finishUpload: (() => void) | undefined;

    mockUploadDocument.mockImplementation(
      (
        _file: File,
        _category: string,
        reportProgress?: (value: number) => void
      ) => {
        reportProgress?.(40);

        return new Promise<void>((resolve) => {
          finishUpload = resolve;
        });
      }
    );

    await selectCategory(user);

    await user.upload(
      screen.getByLabelText("Choose Document"),
      createFile(1024, "valid.pdf")
    );

    await user.click(
      screen.getByRole("button", { name: "Upload Document" })
    );

    const progressBar = await screen.findByRole("progressbar", {
      name: "Document upload progress",
    });

    expect(progressBar).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Uploading..." })).toBeDisabled();

    expect(mockUploadDocument).toHaveBeenCalledTimes(1);

    finishUpload?.();

    await waitFor(() => {
      expect(
        screen.getByText("Document uploaded successfully!")
      ).toBeInTheDocument();
    });
  });

  it("calls onUploadSuccess after a successful upload", async () => {
    const user = userEvent.setup();
    const onUploadSuccess = vi.fn();

    render(
      <DocumentUploadCard
        replaceDocument={null}
        onReuploadComplete={vi.fn()}
        onCancelReupload={vi.fn()}
        onUploadSuccess={onUploadSuccess}
      />
    );

    mockUploadDocument.mockResolvedValue(undefined);

    await selectCategory(user);

    await user.upload(
      screen.getByLabelText("Choose Document"),
      createFile(1024)
    );

    await user.click(
      screen.getByRole("button", { name: "Upload Document" })
    );

    await waitFor(() => {
      expect(onUploadSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mockUploadDocument).toHaveBeenCalledWith(
      expect.any(File),
      "aadhaar",
      expect.any(Function),
      undefined
    );
  });
});
