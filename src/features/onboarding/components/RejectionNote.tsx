import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { reuploadDocument, type DocumentItem } from "../api/onboardingApi";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

interface RejectionNoteProps {
  doc: DocumentItem;
}

function RejectionNote({ doc }: RejectionNoteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Only PDF, JPG or PNG files are allowed.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("File size should not exceed 5 MB.");
      return;
    }

    try {
      setError("");
      setProgress(0);
      setIsUploading(true);
      await reuploadDocument(doc.id, file, setProgress);
      await queryClient.invalidateQueries({
        queryKey: ["onboarding-completion"],
      });
    } catch (err) {
      console.error("Re-upload failed:", err);
      setError("Re-upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm"
    >
      <p className="font-medium text-red-800">{doc.file_name} was rejected</p>
      <p className="mt-1 text-red-700">
        Reason: {doc.rejectionReason || "No reason was provided."}
      </p>

      {error && <p className="mt-2 text-red-700">{error}</p>}

      {isUploading && (
        <div className="mt-3">
          <div className="h-2 w-full rounded-full bg-red-100">
            <div
              className="h-2 rounded-full bg-red-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-red-700">Uploading... {progress}%</p>
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
        className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:bg-gray-400"
      >
        {isUploading ? "Uploading..." : "Re-upload"}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        hidden
        onChange={handleFileChange}
      />
    </div>
  );
}

export default RejectionNote;