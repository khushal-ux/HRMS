
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  getDocuments,
  deleteDocument,
  type DocumentItem,
} from "../api/onboardingApi";

interface DocumentListTableProps {
  onReupload: (document: DocumentItem) => void;
}

function DocumentListTable({ onReupload }: DocumentListTableProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const queryClient = useQueryClient();

  const loadDocuments = async () => {
    try {
      const data = await getDocuments();
      setDocuments(data);
      setError("");
    } catch (err) {
      console.error("Error loading documents:", err);
      setError("Unable to load documents.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();

    const handleUpdate = () => {
      loadDocuments();
    };

    window.addEventListener("documents-updated", handleUpdate);

    return () => {
      window.removeEventListener("documents-updated", handleUpdate);
    };
  }, []);

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      await deleteDocument(id);
      await loadDocuments();

      // Refresh CompletionTracker after successful deletion
      await queryClient.invalidateQueries({
        queryKey: ["onboarding-completion"],
      });
    } catch (err) {
      console.error("Delete failed:", err);
      setError("Unable to delete document.");
    }
  };

  const maskAadhaar = (number?: string) => {
    if (!number) return "Not provided";

    const digits = number.replace(/\D/g, "");

    if (digits.length < 4) return "Invalid number";

    return `XXXX XXXX ${digits.slice(-4)}`;
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "VERIFIED":
        return "bg-green-100 text-green-700";
      case "REJECTED":
        return "bg-red-100 text-red-700";
      default:
        return "bg-yellow-100 text-yellow-700";
    }
  };

  if (loading) {
    return <p className="p-5 text-gray-500">Loading documents...</p>;
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900 mb-5">
        Uploaded Documents
      </h2>

      {error && (
        <p className="text-sm text-red-600 mb-4">{error}</p>
      )}

      {documents.length === 0 ? (
        <p className="text-sm text-gray-500">
          No documents uploaded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-3 pr-4">Document</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Aadhaar Number</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {documents.map((document) => (
                <tr
                  key={document.id}
                  className="border-b last:border-0"
                >
                  <td className="py-4 pr-4 font-medium text-gray-800">
                    {document.file_name}
                  </td>

                  <td className="py-4 pr-4 capitalize">
                    {document.category}
                  </td>

                  <td className="py-4 pr-4">
                    {document.category === "aadhaar"
                      ? maskAadhaar(document.document_number)
                      : "—"}
                  </td>

                  <td className="py-4 pr-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusStyle(
                        document.verification_status
                      )}`}
                    >
                      {document.verification_status}
                    </span>
                  </td>

                  <td className="py-4">
                    <div className="flex items-center gap-3">
                      {document.verification_status === "REJECTED" && (
                        <button
                          type="button"
                          onClick={() => onReupload(document)}
                          className="text-blue-600 hover:underline"
                        >
                          Re-upload
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(document.id)}
                        className="text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default DocumentListTable;
