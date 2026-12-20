
import { Fragment, useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Trash2 } from "lucide-react";

import {
  getDocuments,
  deleteDocument,
  type DocumentItem,
} from "../api/onboardingApi";

import RejectionNote from "./RejectionNote";
import { maskAadhaar } from "../../../utils/maskAadhaar";

function DocumentListTable() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Show Aadhaar column only if an Aadhaar document exists
  const hasAadhaarDocuments = documents.some(
    (document) => document.category.toLowerCase() === "aadhaar"
  );

  const columnCount = hasAadhaarDocuments ? 5 : 4;

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getDocuments();
      setDocuments(data);
    } catch (err) {
      console.error("Error loading documents:", err);
      setError("Unable to load documents. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      setError("");

      try {
        const data = await getDocuments();

        if (active) {
          setDocuments(data);
        }
      } catch (err) {
        console.error("Error loading documents:", err);

        if (active) {
          setError("Unable to load documents. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    refresh();

    const handleUpdate = () => {
      refresh();
    };

    window.addEventListener("documents-updated", handleUpdate);

    return () => {
      active = false;
      window.removeEventListener("documents-updated", handleUpdate);
    };
  }, []);

  const handleDelete = async (id: string) => {
  try {
    setDeleting(id);

    await deleteDocument(id);
    await loadDocuments();

    await queryClient.invalidateQueries({
      queryKey: ["onboarding-completion"],
    });
  } catch (err) {
    console.error("Delete failed:", err);
    setError("Unable to delete document.");
  } finally {
    setDeleting(null);
  }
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

  return (
    <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-lg font-semibold text-gray-900">
        Uploaded Documents
      </h2>

      {loading ? (
        <div
          className="animate-pulse space-y-4"
          aria-label="Loading documents"
        >
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 p-4"
            >
              <div className="flex-1 space-y-3">
                <div className="h-4 w-40 rounded bg-gray-200" />
                <div className="h-3 w-28 rounded bg-gray-200" />
              </div>

              <div className="h-6 w-20 rounded-full bg-gray-200" />
              <div className="h-4 w-12 rounded bg-gray-200" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={loadDocuments}
            className="mt-2 font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center">
          <FileText size={32} className="mx-auto text-gray-400" />

          <p className="mt-3 text-sm font-medium text-gray-700">
            No documents uploaded yet
          </p>

          <p className="mt-1 text-xs text-gray-500">
            Your uploaded documents will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-3 pr-4">Document</th>
                <th className="py-3 pr-4">Category</th>

                {hasAadhaarDocuments && (
                  <th className="py-3 pr-4">Aadhaar Number</th>
                )}

                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {documents.map((document) => {
                const isRejected =
                  document.verification_status === "REJECTED";

                const isAadhaar =
                  document.category.toLowerCase() === "aadhaar";

                return (
                  <Fragment key={document.id}>
                    <tr
                      className={
                        isRejected ? "" : "border-b last:border-0"
                      }
                    >
                      <td className="py-4 pr-4 font-medium text-gray-800">
                        {document.file_name}
                      </td>

                      <td className="py-4 pr-4 capitalize">
                        {document.category}
                      </td>

                      {hasAadhaarDocuments && (
                        <td className="py-4 pr-4">
                          {isAadhaar
                            ? maskAadhaar(document.document_number ?? "")
                            : "—"}
                        </td>
                      )}

                      <td className="py-4 pr-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(
                            document.verification_status
                          )}`}
                        >
                          {document.verification_status}
                        </span>
                      </td>

                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={deleting === document.id}
                            onClick={() => void handleDelete(document.id)}
                            className="inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"
                          >
                            <Trash2 size={14} />

                            {deleting === document.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isRejected && (
                      <tr className="border-b last:border-0">
                        <td colSpan={columnCount} className="pb-4">
                          <RejectionNote doc={document} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default DocumentListTable;
