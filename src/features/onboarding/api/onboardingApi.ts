
import type {
  primarydetails,
  ContactDetails,
  EducationFormInput,
  EducationEntry,
  AddressDetails,
  ExperienceEntry,
  ExperienceFormInput,
  IdentityDetails,
  RelationEntry,
} from "../types/onboarding.types";

let experienceEntries: ExperienceEntry[] = [];
let educationEntries: EducationEntry[] = [];

export interface DocumentItem {
  id: string;
  file_name: string;
  category: string;
  document_number?: string;
  verification_status: "PENDING" | "VERIFIED" | "REJECTED";
}

let mockDocuments: DocumentItem[] = [];

// Mock completion tracking for all 8 sections
let completedData = {
  primary: false,
  contact: false,
  education: false,
  experience: false,
  relations: false,
  identity: false,
  address: false,
  documents: false,
};

// Identity APIs
export const getIdentity = async (): Promise<IdentityDetails | null> => null;

export const updateIdentity = async (data: {
  doc_type: IdentityDetails["doc_type"];
  doc_number?: string;
}) => {
  console.log("PUT /onboarding/identity", data);

  completedData.identity = true;

  return { success: true };
};

// Address APIs
export const updateAddresses = async (data: AddressDetails) => {
  console.log("PUT /onboarding/addresses", data);

  completedData.address = true;

  return { success: true };
};

// Relations API
export const updateRelations = async (data: RelationEntry[]) => {
  console.log("PUT /onboarding/relations", data);

  completedData.relations = true;

  return { success: true };
};

// Experience APIs
export const getExperiences = async (): Promise<ExperienceEntry[]> => {
  return [...experienceEntries];
};

export const addExperience = async (
  data: ExperienceFormInput
): Promise<ExperienceEntry> => {
  const entry: ExperienceEntry = {
    ...data,
    id: `experience-${Date.now()}`,
  };

  experienceEntries = [...experienceEntries, entry];

  completedData.experience = experienceEntries.length > 0;

  console.log("POST /onboarding/experiences", data);

  return entry;
};

export const updateExperience = async (
  id: string,
  data: ExperienceFormInput
) => {
  experienceEntries = experienceEntries.map((entry) =>
    entry.id === id ? { ...data, id } : entry
  );

  completedData.experience = experienceEntries.length > 0;

  console.log(`PUT /onboarding/experiences/${id}`, data);

  return { success: true };
};

export const deleteExperience = async (id: string) => {
  experienceEntries = experienceEntries.filter(
    (entry) => entry.id !== id
  );

  completedData.experience = experienceEntries.length > 0;

  console.log(`DELETE /onboarding/experiences/${id}`);

  return { success: true };
};

// Profile API
export const getProfile = async () => {
  return {
    primary: {
      firstName: "",
      lastName: "",
      dob: "",
      gender: "",
      bloodGroup: "",
    },
    education: [...educationEntries],
  };
};

// Completion API
export const getCompletion = async () => {
  const completedSteps = Object.entries(completedData)
    .filter(([, isCompleted]) => isCompleted)
    .map(([step]) => step);

  const totalSteps = 8;

  const percentage = Math.round(
    (completedSteps.length / totalSteps) * 100
  );

  return {
    percentage,
    completedSteps,
  };
};

// Primary details API
export const updatePrimaryDetails = async (data: primarydetails) => {
  console.log("Primary details:", data);

  completedData.primary = true;

  return { success: true };
};

// Contact API
export const updateContact = async (data: ContactDetails) => {
  console.log("Contact details:", data);

  completedData.contact = true;

  return { success: true };
};

// Education APIs
export const deleteEducation = async (id: string) => {
  educationEntries = educationEntries.filter(
    (entry) => entry.id !== id
  );

  completedData.education = educationEntries.length > 0;

  console.log("Delete education id:", id);

  return { success: true };
};

export const addEducation = async (data: EducationFormInput) => {
  const entry = {
    ...data,
    id: `education-${Date.now()}`,
  } as EducationEntry;

  educationEntries = [...educationEntries, entry];

  completedData.education = educationEntries.length > 0;

  console.log("Add education:", data);

  return { success: true };
};

export const updateEducation = async (
  id: string,
  data: EducationFormInput
) => {
  educationEntries = educationEntries.map((entry) =>
    entry.id === id ? ({ ...data, id } as EducationEntry) : entry
  );

  completedData.education = educationEntries.length > 0;

  console.log("Update education:", id, data);

  return { success: true };
};

// Document upload API
export const uploadDocument = async (
  file: File,
  category: string,
  onUploadProgress?: (progress: number) => void,
  replaceDocumentId?: string
) => {
  for (let progress = 0; progress <= 100; progress += 10) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    onUploadProgress?.(progress);
  }

  const newDocument: DocumentItem = {
    id: replaceDocumentId || `doc-${Date.now()}`,
    file_name: file.name,
    category,
    verification_status: "PENDING",
  };

  if (replaceDocumentId) {
    mockDocuments = mockDocuments.map((doc) =>
      doc.id === replaceDocumentId ? newDocument : doc
    );
  } else {
    mockDocuments = [...mockDocuments, newDocument];
  }

  completedData.documents = mockDocuments.length > 0;

  window.dispatchEvent(new Event("documents-updated"));

  return {
    data: {
      success: true,
      message: "Document uploaded successfully",
    },
  };
};

// Get documents API
export const getDocuments = async (): Promise<DocumentItem[]> => {
  return [...mockDocuments];
};

// Delete document API
export const deleteDocument = async (documentId: string) => {
  mockDocuments = mockDocuments.filter(
    (doc) => doc.id !== documentId
  );

  completedData.documents = mockDocuments.length > 0;

  window.dispatchEvent(new Event("documents-updated"));

  return { success: true };
};
