
import { useEffect, useState } from "react";
import {
  uploadDocument,
  type DocumentItem,
} from "../api/onboardingApi";

interface DocumentUploadCardProps {
  replaceDocument: DocumentItem | null;
  onReuploadComplete: () => void;
  onCancelReupload: () => void;
  onUploadSuccess: () => void;
}

function DocumentUploadCard({
  replaceDocument,
  onReuploadComplete,
  onCancelReupload,
  onUploadSuccess,
}: DocumentUploadCardProps) {
  const [category, setCategory] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setSelectedFile(null);
    setError("");
    setSuccess("");
    setProgress(0);
    setCategory(replaceDocument?.category || "");
  }, [replaceDocument]);

  const handleFile = (file: File | null) => {
    setError("");
    setSuccess("");
    setProgress(0);

    if (file && file.size > 5 * 1024 * 1024) {
      setError("File size should not exceed 5 MB.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || (!category && !replaceDocument)) {
      setError("Please select a category and file.");
      return;
    }

    try {
      setError("");
      setSuccess("");
      setIsUploading(true);
      setProgress(0);

      await uploadDocument(
        selectedFile,
        replaceDocument ? replaceDocument.category : category,
        (value) => setProgress(value),
        replaceDocument?.id
      );

      setSuccess(
        replaceDocument
          ? "Document re-uploaded successfully!"
          : "Document uploaded successfully!"
      );

      setSelectedFile(null);
      setCategory("");
      setProgress(100);

      if (replaceDocument) {
        onReuploadComplete();
      } else {
        onUploadSuccess();
      }
    } catch (err) {
      console.error("Upload failed:", err);
      setError("Document upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancel = () => {
    setSelectedFile(null);
    setCategory("");
    setError("");
    setSuccess("");
    setProgress(0);
    onCancelReupload();
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">
        {replaceDocument ? "Re-upload Document" : "Upload Documents"}
      </h2>

      <p className="text-sm text-gray-500 mt-2">
        {replaceDocument
          ? `Select a new file to replace ${replaceDocument.file_name}.`
          : "Upload your required onboarding documents."}
      </p>

      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Document Category
        </label>

        <select
          className="w-full border border-gray-300 rounded-lg p-3 text-sm"
          value={replaceDocument ? replaceDocument.category : category}
          disabled={isUploading || !!replaceDocument}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Select document category</option>
          <option value="aadhaar">Aadhaar Card</option>
          <option value="pan">PAN Card</option>
          <option value="education">Educational Certificate</option>
          <option value="experience">Experience Letter</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Choose Document
        </label>

        <div
          className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();

            if (!isUploading) {
              handleFile(e.dataTransfer.files[0] || null);
            }
          }}
        >
          <p className="text-sm text-gray-600">
            Drag and drop your file here
          </p>

          <p className="text-xs text-gray-400 mt-2">
            or choose a file from your computer
          </p>

          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            disabled={isUploading}
            className="mt-4 w-full text-sm"
            onChange={(e) => {
              handleFile(e.target.files?.[0] || null);
              e.target.value = "";
            }}
          />

          {selectedFile && (
            <p className="text-sm text-gray-600 mt-2">
              Selected file: {selectedFile.name}
            </p>
          )}

          {error && (
            <p className="text-sm text-red-600 mt-2">{error}</p>
          )}

          {success && (
            <p className="text-sm text-green-600 mt-2">{success}</p>
          )}
        </div>
      </div>

      {isUploading && (
        <div className="mt-5">
          <div className="flex justify-between text-sm mb-2">
            <span>Uploading...</span>
            <span>{progress}%</span>
          </div>

          <div className="w-full h-2 bg-gray-200 rounded-full">
            <div
              className="h-2 bg-blue-600 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleUpload}
          disabled={
            isUploading ||
            !selectedFile ||
            (!category && !replaceDocument)
          }
          className="mt-5 bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium disabled:bg-gray-400"
        >
          {isUploading
            ? "Uploading..."
            : replaceDocument
              ? "Re-upload Document"
              : "Upload Document"}
        </button>

        {replaceDocument && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={isUploading}
            className="mt-5 border border-gray-300 px-5 py-2.5 rounded-lg text-sm"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

export default DocumentUploadCard;
