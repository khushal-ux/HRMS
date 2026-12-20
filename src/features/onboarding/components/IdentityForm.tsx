
import React, { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { IdCard, ShieldCheck, ArrowRight } from "lucide-react";
import { getIdentity, getOnboardingDraft, saveOnboardingDraft, updateIdentity } from "../api/onboardingApi";
import { maskAadhaar } from "../../../utils/maskAadhaar";
import { useOnboardingAutosave } from "../hooks/useOnboardingAutosave";
import { AutosaveFeedback } from "./AutosaveFeedback";
import { getErrorMessage } from "../../../utils/apiError";

type DocType = "AADHAAR" | "PAN" | "PASSPORT" | "";

interface IdentityFormProps {
  onSuccess?: () => void;
}

interface IdentityFormValues {
  docType: DocType;
  docNumber: string;
}

const maskDocumentNumber = (type: DocType, value: string): string => {
  if (type === "AADHAAR") return maskAadhaar(value);

  return `****${value.slice(-4)}`;
};

const identitySchema: yup.ObjectSchema<IdentityFormValues> = yup.object({
  docType: yup
    .mixed<DocType>()
    .oneOf(["AADHAAR", "PAN", "PASSPORT"], "Select a document type")
    .required("Document type is required"),

  docNumber: yup
    .string()
    .defined()
    .when("docType", {
      is: "AADHAAR",
      then: (schema) =>
        schema.matches(/^[0-9]{12}$/, {
          message: "Aadhaar must contain exactly 12 digits",
          excludeEmptyString: true,
        }),
      otherwise: (schema) => schema,
    })
    .when("docType", {
      is: "PAN",
      then: (schema) =>
        schema.matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/, {
          message: "Enter a valid PAN (e.g. ABCDE1234F)",
          excludeEmptyString: true,
        }),
      otherwise: (schema) => schema,
    })
    .when("docType", {
      is: "PASSPORT",
      then: (schema) =>
        schema.matches(/^[A-Z][0-9]{7}$/, {
          message: "Enter a valid passport number (1 letter followed by 7 digits)",
          excludeEmptyString: true,
        }),
      otherwise: (schema) => schema,
    }),
});

export const IdentityForm: React.FC<IdentityFormProps> = ({ onSuccess }) => {
  const [savedMaskedNumber, setSavedMaskedNumber] = useState("");
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    reset,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<IdentityFormValues>({
    resolver: yupResolver(identitySchema),
    mode: "onBlur",
    defaultValues: {
      docType: "",
      docNumber: "",
    },
  });
  const autosave = useOnboardingAutosave({ isDirty, getValues, reset, saveDraft: (values) => saveOnboardingDraft("identity", values) });

  useEffect(() => {
    let active = true;

    getIdentity().then((identity) => {
      if (!active) return;

      const draft = getOnboardingDraft<IdentityFormValues | null>("identity", null);
      if (identity) {
        setSavedMaskedNumber(identity.doc_number);
        const matchingDraft = draft?.docType === identity.doc_type ? draft : null;
        reset({ docType: identity.doc_type, docNumber: matchingDraft?.docNumber ?? "" });
        return;
      }
      if (draft) reset(draft);
    }).catch((error: unknown) => {
      if (active) setFormError(getErrorMessage(error, "Unable to load your identity details."));
    });

    return () => {
      active = false;
    };
  }, [reset]);

  const selectedDocType = (useWatch({
    control,
    name: "docType",
  }) ?? "") as DocType;

  const docNumber = useWatch({ control, name: "docNumber" }) ?? "";

  const getMaskedPreview = (value: string, type: DocType): string => {
  if (!value) return "";

  if (type === "AADHAAR") {
    return maskAadhaar(value);
  }

  const lastFour = value.slice(-4);

  if (type === "PAN") {
    return `****${lastFour}`;
  }

  if (type === "PASSPORT") {
    return `****${lastFour}`;
  }

  return "";
};

  const maskedPreview = docNumber
    ? getMaskedPreview(docNumber, selectedDocType)
    : savedMaskedNumber;

  const inputClass = (hasError = false): string =>
    `w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100"
        : "border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
    }`;

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  const onSubmit = async (data: IdentityFormValues): Promise<void> => {
    setFormError("");
    if (!data.docNumber && !savedMaskedNumber) {
      setError("docNumber", {
        type: "required",
        message: "Document number is required",
      });
      return;
    }

    if (!data.docNumber && savedMaskedNumber) {
      onSuccess?.();
      return;
    }

    try {
      await updateIdentity({
        doc_type: data.docType as Exclude<DocType, "">,
        ...(data.docNumber ? { doc_number: data.docNumber } : {}),
      });

      if (data.docNumber) {
        setSavedMaskedNumber(
          maskDocumentNumber(data.docType, data.docNumber)
        );
      }

      onSuccess?.();
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to save your identity details."));
    }
  };

  const handleDocTypeChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const type = e.target.value as DocType;

    setSavedMaskedNumber("");
    setValue("docType", type, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("docNumber", "", {
      shouldValidate: false,
      shouldDirty: false,
    });
  };

  const handleDocumentInput = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const raw = e.target.value;
    let formattedValue = raw.toUpperCase();

    if (selectedDocType === "AADHAAR") {
      formattedValue = raw.replace(/\D/g, "").slice(0, 12);
    } else if (selectedDocType === "PAN") {
      formattedValue = raw
        .replace(/[^A-Z0-9]/gi, "")
        .slice(0, 10)
        .toUpperCase();
    } else if (selectedDocType === "PASSPORT") {
      formattedValue = raw
        .replace(/[^A-Z0-9]/gi, "")
        .slice(0, 8)
        .toUpperCase();
    }

    setValue("docNumber", formattedValue, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const docTypeField = register("docType");
  const docNumberField = register("docNumber");

  return (
    <form onSubmit={handleSubmit(onSubmit)} onBlurCapture={autosave.onBlurCapture} className="w-full">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><IdCard size={22} /></div>
            <div><h2 className="text-lg font-semibold text-slate-900">Identity Information</h2><p className="mt-0.5 text-sm text-slate-500">Provide your identity document details.</p></div>
            </div>
          <AutosaveFeedback isDirty={isDirty} status={autosave.status} />
        </div>

        <div className="space-y-5 px-6 py-6 sm:px-8">
          {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <div>
            <label htmlFor="docType" className={labelClass}>
              Document Type <span className="text-red-500">*</span>
            </label>

            <select
              id="docType"
              {...docTypeField}
              value={selectedDocType}
              onChange={(e) => {
                docTypeField.onChange(e);
                handleDocTypeChange(e);
              }}
              className={inputClass(!!errors.docType)}
            >
              <option value="">Select document type</option>
              <option value="AADHAAR">Aadhaar</option>
              <option value="PAN">PAN Card</option>
              <option value="PASSPORT">Passport</option>
            </select>

            {errors.docType && (
              <p className="mt-1.5 text-xs text-red-500">
                {errors.docType.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="docNumber" className={labelClass}>
              Document Number <span className="text-red-500">*</span>
            </label>

            <input
              id="docNumber"
              type={selectedDocType === "AADHAAR" ? "password" : "text"}
              autoComplete="off"
              placeholder={
                selectedDocType === "AADHAAR"
                  ? "Enter 12-digit Aadhaar number"
                  : selectedDocType === "PAN"
                  ? "Enter PAN number"
                  : selectedDocType === "PASSPORT"
                  ? "Enter passport number"
                  : "Select document type first"
              }
              disabled={!selectedDocType}
              maxLength={
                selectedDocType === "AADHAAR"
                  ? 12
                  : selectedDocType === "PAN"
                  ? 10
                  : selectedDocType === "PASSPORT"
                  ? 8
                  : undefined
              }
              {...docNumberField}
              onChange={(e) => {
                docNumberField.onChange(e);
                handleDocumentInput(e);
              }}
              className={`${inputClass(
                !!errors.docNumber
              )} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
            />

            {savedMaskedNumber && !docNumber && (
              <p className="mt-1.5 text-xs text-slate-500">
                Saved document:{" "}
                <span className="font-mono">{savedMaskedNumber}</span>.
                Enter a new number only to replace it.
              </p>
            )}

            {errors.docNumber && (
              <p className="mt-1.5 text-xs text-red-500">
                {errors.docNumber.message}
              </p>
            )}

            {selectedDocType && (
              <p className="mt-1.5 text-xs text-slate-400">
                {selectedDocType === "AADHAAR"
                  ? "Enter exactly 12 digits."
                  : selectedDocType === "PAN"
                  ? "Format: 5 letters, 4 digits, 1 letter."
                  : "Format: 1 letter followed by 7 digits."}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-indigo-600" />
              <p className="text-sm font-medium text-slate-700">
                Document Preview
              </p>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
              <p className="font-mono text-lg font-semibold tracking-widest text-slate-700">
                {maskedPreview || "XXXX-XXXX-XXXX"}
              </p>
            </div>

            <p className="mt-2 text-xs leading-5 text-slate-500">
              Only the last 4 characters are visible in this preview.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-slate-500">
            <span className="text-red-500">*</span> Required fields
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Save & Next"}
            {!isSubmitting && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </form>
  );
};
