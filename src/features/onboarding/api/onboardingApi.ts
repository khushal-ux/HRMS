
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
import { getCurrentUser, isOnboardingApiEnabled } from '../../auth/auth';
import { readJSON, storageKey, writeJSON } from '../../../utils/storage';
import assetAssignmentsSeed from '../data/assets.json';
import type { AssetAssignment, AssetAcknowledgementStatus } from '../types/onboarding.types';
import { apiClient } from '../../../api/client';

const employeeId = () => getCurrentUser()?.employeeId ?? 'anonymous';
const onboardingKey = (section: string) => storageKey(`onboarding-${section}`, employeeId());
const readEmployeeData = <T,>(section: string, fallback: T): T => readJSON(onboardingKey(section), fallback);
const writeEmployeeData = <T,>(section: string, value: T) => writeJSON(onboardingKey(section), value);
const readExperiences = () => readEmployeeData<ExperienceEntry[]>('experiences', []);
const saveExperiences = (items: ExperienceEntry[]) => writeEmployeeData('experiences', items);
const getEducation = () => readEmployeeData<EducationEntry[]>('education', []);
const saveEducation = (items: EducationEntry[]) => writeEmployeeData('education', items);
type CompletionState = { primary: boolean; contact: boolean; education: boolean; experience: boolean; relations: boolean; identity: boolean; address: boolean; documents: boolean; assets: boolean };
const blankCompletion: CompletionState = { primary: false, contact: false, education: false, experience: false, relations: false, identity: false, address: false, documents: false, assets: false };
const completion = () => readEmployeeData<CompletionState>('completion', blankCompletion);
const saveCompletion = (value: CompletionState) => writeEmployeeData('completion', value);
export type OnboardingDraftSection = 'primary' | 'contact' | 'education' | 'experience' | 'identity' | 'address' | 'relations';
const volatileIdentityDrafts = new Map<string, unknown>();

export function getOnboardingDraft<T>(section: OnboardingDraftSection, fallback: T, scope = 'default'): T {
  if (section === 'identity') {
    return (volatileIdentityDrafts.get(`${employeeId()}:${scope}`) as T | undefined) ?? fallback;
  }
  return readEmployeeData<T>(`draft-${section}-${scope}`, fallback);
}

export async function saveOnboardingDraft<T>(section: OnboardingDraftSection, value: T, scope = 'default'): Promise<void> {
  if (section === 'identity') {
    volatileIdentityDrafts.set(`${employeeId()}:${scope}`, value);
    return;
  }
  writeEmployeeData(`draft-${section}-${scope}`, value);
}

export interface DocumentItem {
  id: string;
  file_name: string;
  category: string;
  document_number?: string;
  verification_status: "PENDING" | "VERIFIED" | "REJECTED";
  employeeId?: string;
  uploadedAt?: string;
  fileUrl?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
}

interface BackendDocument {
  id: number | string;
  document_type: string;
  file_name: string;
  verification_status: DocumentItem["verification_status"];
  created_at: string;
  rejection_note?: string | null;
}

interface BackendAssetAssignment {
  assignment_id: string;
  asset_code: string;
  asset_type: string;
  asset_name: string;
  assigned_on: string;
  acknowledgement_status: AssetAcknowledgementStatus;
}

const DOCUMENTS_KEY = 'hrms:v2:onboarding:documents';
let mockDocuments: DocumentItem[] = readJSON<DocumentItem[]>(DOCUMENTS_KEY, []);
const persistDocuments = () => writeJSON(DOCUMENTS_KEY, mockDocuments);
const notifyDocumentsUpdated = () => window.dispatchEvent(new Event('documents-updated'));

// Identity APIs
export const getIdentity = async (): Promise<IdentityDetails | null> => {
  if (!isOnboardingApiEnabled()) return null;
  return (await getProfile()).identity[0] ?? null;
};

export const updateIdentity = async (data: {
  doc_type: IdentityDetails["doc_type"];
  doc_number?: string;
}) => {
  if (isOnboardingApiEnabled()) {
    if (!data.doc_number) throw new Error('Enter the complete document number to save identity details.');
    await apiClient.put('/onboarding/identity', data);
    return { success: true };
  }

  console.log("PUT /onboarding/identity", data);

  saveCompletion({ ...completion(), identity: true });

  return { success: true };
};

// Address APIs
export const updateAddresses = async (data: AddressDetails) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.put('/onboarding/addresses', {
      current: data.currentAddress,
      permanent: data.permanentAddress,
      copyFromCurrent: false,
    });
    return { success: true };
  }

  console.log("PUT /onboarding/addresses", data);

  saveCompletion({ ...completion(), address: true });

  return { success: true };
};

// Relations API
export const updateRelations = async (data: RelationEntry[]) => {
  if (isOnboardingApiEnabled()) {
    const relation = (type: RelationEntry['relation_type']) => {
      const entry = data.find((item) => item.relation_type === type);
      return { name: entry?.name ?? '', phone: entry?.phone ?? '' };
    };
    await apiClient.put('/onboarding/relations', {
      mother: relation('Mother'),
      father: relation('Father'),
      spouse: relation('Spouse'),
      children: data
        .filter((item) => item.relation_type === 'Child')
        .map(({ name, phone }) => ({ name, phone })),
    });
    return { success: true };
  }

  console.log("PUT /onboarding/relations", data);

  saveCompletion({ ...completion(), relations: true });

  return { success: true };
};

const readAssetAssignments = (): AssetAssignment[] => {
  const stored = readEmployeeData<AssetAssignment[] | null>('assets', null);
  if (stored) return stored;
  const seeded = (assetAssignmentsSeed as (AssetAssignment & { employeeId: string })[])
    .filter((assignment) => assignment.employeeId === employeeId())
    .map((assignment) => ({
      assignmentId: assignment.assignmentId,
      asset_code: assignment.asset_code,
      asset_type: assignment.asset_type,
      asset_name: assignment.asset_name,
      assigned_on: assignment.assigned_on,
      acknowledgement_status: assignment.acknowledgement_status,
    }));
  writeEmployeeData('assets', seeded);
  return seeded;
};

/** GET /onboarding/assets */
export const getOnboardingAssets = async (): Promise<AssetAssignment[]> => {
  if (isOnboardingApiEnabled()) {
    const { data: response } = await apiClient.get<{ data?: BackendAssetAssignment[] }>('/onboarding/assets');
    if (!Array.isArray(response?.data)) {
      throw new Error('The server returned an invalid assigned-assets response.');
    }
    return response.data.map((assignment) => ({
      assignmentId: assignment.assignment_id,
      asset_code: assignment.asset_code,
      asset_type: assignment.asset_type,
      asset_name: assignment.asset_name,
      assigned_on: assignment.assigned_on.slice(0, 10),
      acknowledgement_status: assignment.acknowledgement_status,
    }));
  }

  console.info('GET /onboarding/assets');
  return readAssetAssignments();
};

/** PATCH /onboarding/assets/:assignmentId/acknowledge */
export const acknowledgeAsset = async (assignmentId: string): Promise<void> => {
  if (isOnboardingApiEnabled()) {
    await apiClient.patch(`/onboarding/assets/${encodeURIComponent(assignmentId)}/acknowledge`);
    return;
  }

  const assignments = readAssetAssignments();
  const target = assignments.find((assignment) => assignment.assignmentId === assignmentId);
  if (!target) throw new Error('Asset assignment not found for this employee.');
  if (target.acknowledgement_status === 'ACKNOWLEDGED') return;

  console.info(`PATCH /onboarding/assets/${assignmentId}/acknowledge`);
  const updated = assignments.map((assignment) => assignment.assignmentId === assignmentId
    ? { ...assignment, acknowledgement_status: 'ACKNOWLEDGED' as AssetAcknowledgementStatus }
    : assignment);
  writeEmployeeData('assets', updated);
  const allAcknowledged = updated.length > 0 && updated.every((assignment) => assignment.acknowledgement_status === 'ACKNOWLEDGED');
  saveCompletion({ ...completion(), assets: allAcknowledged });
};

// Experience APIs
export const getExperiences = async (): Promise<ExperienceEntry[]> => {
  if (isOnboardingApiEnabled()) {
    return (await getProfile()).experience;
  }
  return readExperiences();
};

export const addExperience = async (
  data: ExperienceFormInput
): Promise<ExperienceEntry> => {
  if (isOnboardingApiEnabled()) {
    const { data: response } = await apiClient.post<{ data?: { id?: number | string } }>(
      '/onboarding/experience',
      mapExperienceRequest(data),
    );
    const id = response?.data?.id;
    if (id === undefined || id === null) {
      throw new Error('The server did not return the new experience ID.');
    }
    return { ...data, id: String(id) };
  }

  const entry: ExperienceEntry = {
    ...data,
    id: `experience-${Date.now()}`,
  };

  const next = [...readExperiences(), entry];
  saveExperiences(next);

  saveCompletion({ ...completion(), experience: next.length > 0 });

  console.log("POST /onboarding/experiences", data);

  return entry;
};

export const updateExperience = async (
  id: string,
  data: ExperienceFormInput
) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.put(`/onboarding/experience/${encodeURIComponent(id)}`, mapExperienceRequest(data));
    return { success: true };
  }

  const next = readExperiences().map((entry) =>
    entry.id === id ? { ...data, id } : entry
  );
  saveExperiences(next);

  saveCompletion({ ...completion(), experience: next.length > 0 });

  console.log(`PUT /onboarding/experiences/${id}`, data);

  return { success: true };
};

export const deleteExperience = async (id: string) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.delete(`/onboarding/experience/${encodeURIComponent(id)}`);
    return { success: true };
  }

  const next = readExperiences().filter(
    (entry) => entry.id !== id
  );
  saveExperiences(next);

  saveCompletion({ ...completion(), experience: next.length > 0 });

  console.log(`DELETE /onboarding/experiences/${id}`);

  return { success: true };
};

// Profile API
interface BackendProfileResponse {
  data?: {
    primary?: {
      first_name?: string;
      last_name?: string;
      dob?: string;
      gender?: string;
      blood_group?: string;
    };
    contact?: {
      personal_email?: string;
      mobile_no?: string;
    };
    identity?: IdentityDetails[];
    addresses?: Array<{
      address_type?: string;
      addressLine?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    }>;
    relations?: {
      mother?: { name?: string; phone?: string };
      father?: { name?: string; phone?: string };
      spouse?: { name?: string; phone?: string };
      children?: Array<{ name?: string; phone?: string }>;
    } | null;
    education?: Array<{
      id: string;
      education_level?: string;
      degree?: string;
      branch?: string;
      university?: string;
      cgpa_or_pct?: string;
      year_of_joining?: number;
      year_of_completion?: number;
    }>;
    experience?: Array<{
      id: string;
      company_name?: string;
      job_title?: string;
      employment_type?: string;
      start_date?: string;
      end_date?: string | null;
      currently_working?: boolean;
      description?: string;
    }>;
  };
}

const mapBackendGender = (gender = ''): string => {
  const normalized = gender.toUpperCase();
  if (normalized === 'MALE') return 'Male';
  if (normalized === 'FEMALE') return 'Female';
  if (normalized === 'OTHER') return 'Other';
  return gender;
};

const mapBackendPhone = (phone = ''): string => {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('91') && digits.length === 12
    ? digits.slice(2)
    : digits.slice(-10);
};

const emptyAddress = (): AddressDetails['currentAddress'] => ({
  addressLine: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
});

const mapBackendAddress = (profile: NonNullable<BackendProfileResponse['data']>): AddressDetails => {
  const current = profile.addresses?.find((address) => address.address_type?.toUpperCase() === 'CURRENT');
  const permanent = profile.addresses?.find((address) => address.address_type?.toUpperCase() === 'PERMANENT');
  const mapAddress = (address: typeof current) => ({
    addressLine: address?.addressLine ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    postalCode: address?.postalCode ?? '',
    country: address?.country ?? 'India',
  });
  return {
    currentAddress: mapAddress(current),
    permanentAddress: mapAddress(permanent),
  };
};

const mapBackendRelations = (profile: NonNullable<BackendProfileResponse['data']>): RelationEntry[] => {
  const relations = profile.relations;
  const toEntry = (relation_type: RelationEntry['relation_type'], relation?: { name?: string; phone?: string }): RelationEntry => ({
    relation_type,
    name: relation?.name ?? '',
    phone: relation?.phone ?? '',
  });
  return [
    toEntry('Mother', relations?.mother),
    toEntry('Father', relations?.father),
    toEntry('Spouse', relations?.spouse),
    ...(relations?.children ?? []).map((child) => toEntry('Child', child)),
  ];
};

const emptyRelationEntries = (): RelationEntry[] => [
  { relation_type: 'Mother', name: '', phone: '' },
  { relation_type: 'Father', name: '', phone: '' },
  { relation_type: 'Spouse', name: '', phone: '' },
];

const mapBackendEducation = (items: NonNullable<BackendProfileResponse['data']>['education'] = []): EducationEntry[] => (
  items.map((item) => ({
    id: item.id,
    educationLevel: item.education_level ?? 'other',
    degree: item.degree ?? '',
    institution: item.university ?? '',
    specialization: item.branch ?? '',
    startYear: item.year_of_joining ?? 0,
    passingYear: item.year_of_completion ?? 0,
    grade: item.cgpa_or_pct ?? '',
  }))
);

const mapBackendExperience = (items: NonNullable<BackendProfileResponse['data']>['experience'] = []): ExperienceEntry[] => (
  items.map((item) => ({
    id: item.id,
    company_name: item.company_name ?? '',
    job_title: item.job_title ?? '',
    employment_type: item.employment_type ?? '',
    start_date: item.start_date ?? '',
    end_date: item.end_date ?? null,
    currently_working: item.currently_working ?? false,
    description: item.description ?? '',
  }))
);

const mapEducationRequest = (data: EducationFormInput) => ({
  education_level: data.educationLevel,
  degree: data.degree,
  branch: data.specialization,
  university: data.institution,
  cgpa_or_pct: data.grade,
  year_of_joining: data.startYear,
  year_of_completion: data.passingYear,
});

const mapExperienceRequest = (data: ExperienceFormInput) => {
  if (!data.currently_working && !data.end_date) {
    throw new Error('End date is required unless you are currently working there.');
  }
  return {
    company_name: data.company_name,
    job_title: data.job_title,
    employment_type: data.employment_type,
    start_date: data.start_date,
    end_date: data.currently_working ? '' : data.end_date,
    currently_working: data.currently_working,
    description: data.description,
  };
};

export const getProfile = async () => {
  if (isOnboardingApiEnabled()) {
    const { data: response } = await apiClient.get<BackendProfileResponse>('/onboarding/profile');
    const profile = response?.data;
    if (!profile) throw new Error('The server returned an incomplete onboarding profile.');

    return {
      primary: {
        firstName: profile.primary?.first_name ?? '',
        lastName: profile.primary?.last_name ?? '',
        dateOfBirth: profile.primary?.dob ?? '',
        gender: mapBackendGender(profile.primary?.gender),
        bloodGroup: profile.primary?.blood_group ?? '',
      },
      contact: {
        email: profile.contact?.personal_email ?? '',
        phone: mapBackendPhone(profile.contact?.mobile_no),
      },
      identity: profile.identity ?? [],
      addresses: mapBackendAddress(profile),
      relations: mapBackendRelations(profile),
      education: mapBackendEducation(profile.education),
      experience: mapBackendExperience(profile.experience),
    };
  }

  return {
    primary: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      gender: "",
      bloodGroup: "",
    },
    contact: { email: "", phone: "" },
    identity: [],
    addresses: { currentAddress: emptyAddress(), permanentAddress: emptyAddress() },
    relations: emptyRelationEntries(),
    education: getEducation(),
    experience: readExperiences(),
  };
};

// Completion API
export const getCompletion = async () => {
  if (isOnboardingApiEnabled()) {
    const { data: response } = await apiClient.get<{
      steps?: Record<string, boolean>;
      percentage?: number;
      has_rejected_document?: boolean;
    }>('/onboarding/completion');
    if (!response?.steps || typeof response.percentage !== 'number') {
      throw new Error('The server returned an invalid onboarding completion response.');
    }
    const stepNames: Record<string, string> = { addresses: 'address' };
    const completedSteps = Object.entries(response.steps)
      .filter(([, isCompleted]) => isCompleted)
      .map(([step]) => stepNames[step] ?? step);
    return {
      percentage: response.percentage,
      completedSteps,
      hasRejectedDocument: response.has_rejected_document ?? false,
    };
  }

  const completedSteps = Object.entries(completion())
    .filter(([, isCompleted]) => isCompleted)
    .map(([step]) => step);

  const totalSteps = 9;

  const currentEmployeeId = getCurrentUser()?.employeeId;
  const hasRejectedDocument = mockDocuments.some(
    (doc) =>
      doc.employeeId === currentEmployeeId &&
      doc.verification_status === "REJECTED"
  );

  const visibleCompletedSteps = hasRejectedDocument
    ? completedSteps.filter((step) => step !== 'documents')
    : completedSteps;
  const percentage = Math.round((visibleCompletedSteps.length / totalSteps) * 100);

  return {
    percentage,
    completedSteps: visibleCompletedSteps,
    hasRejectedDocument,
  };
};

// Primary details API
export const updatePrimaryDetails = async (data: primarydetails) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.put('/onboarding/profile/primary', {
      first_name: data.firstName,
      last_name: data.lastName,
      dob: data.dateOfBirth,
      gender: data.gender.toUpperCase(),
      blood_group: data.bloodGroup,
    });
    return { success: true };
  }

  console.log("Primary details:", data);

  saveCompletion({ ...completion(), primary: true });

  return { success: true };
};

// Contact API
export const updateContact = async (data: ContactDetails) => {
  if (isOnboardingApiEnabled()) {
    const digits = data.phone.replace(/\D/g, '');
    const mobileNo = data.phone.trim().startsWith('+') ? `+${digits}` : `+91${digits}`;
    await apiClient.put('/onboarding/profile/contact', {
      personal_email: data.email,
      mobile_no: mobileNo,
      work_no: '',
    });
    return { success: true };
  }

  console.log("Contact details:", data);

  saveCompletion({ ...completion(), contact: true });

  return { success: true };
};

// Education APIs
export const deleteEducation = async (id: string) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.delete(`/onboarding/education/${encodeURIComponent(id)}`);
    return { success: true };
  }

  const next = getEducation().filter(
    (entry) => entry.id !== id
  );
  saveEducation(next);

  saveCompletion({ ...completion(), education: next.length > 0 });

  console.log("Delete education id:", id);

  return { success: true };
};

export const addEducation = async (data: EducationFormInput) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.post('/onboarding/education', mapEducationRequest(data));
    return { success: true };
  }

  const entry = {
    ...data,
    id: `education-${Date.now()}`,
  } as EducationEntry;

  const next = [...getEducation(), entry];
  saveEducation(next);

  saveCompletion({ ...completion(), education: next.length > 0 });

  console.log("Add education:", data);

  return { success: true };
};

export const updateEducation = async (
  id: string,
  data: EducationFormInput
) => {
  if (isOnboardingApiEnabled()) {
    await apiClient.put(`/onboarding/education/${encodeURIComponent(id)}`, mapEducationRequest(data));
    return { success: true };
  }

  const next = getEducation().map((entry) =>
    entry.id === id ? ({ ...data, id } as EducationEntry) : entry
  );
  saveEducation(next);

  saveCompletion({ ...completion(), education: next.length > 0 });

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
  const actor = getCurrentUser();
  if (!actor) throw new Error('Sign in before uploading a document.');

  if (isOnboardingApiEnabled()) {
    const formData = new FormData();
    formData.append('file', file);
    const onProgress = onUploadProgress
      ? (event: { loaded: number; total?: number; progress?: number }) => {
          const progress = event.progress ?? (event.total ? event.loaded / event.total : 0);
          onUploadProgress(Math.min(100, Math.round(progress * 100)));
        }
      : undefined;

    if (replaceDocumentId) {
      const previous = (await getDocuments()).find((doc) => doc.id === replaceDocumentId);
      if (!previous || previous.verification_status !== 'REJECTED') {
        throw new Error('Only rejected documents can be re-uploaded.');
      }
      formData.append('doc_category', category);
      await apiClient.put(
        `/onboarding/documents/${encodeURIComponent(replaceDocumentId)}/re-upload`,
        formData,
        { onUploadProgress: onProgress },
      );
    } else {
      formData.append('document_type', category);
      await apiClient.post('/onboarding/documents/upload', formData, {
        onUploadProgress: onProgress,
      });
    }
    notifyDocumentsUpdated();
    return { data: { success: true, message: 'Document uploaded successfully' } };
  }

  if (replaceDocumentId) {
    const previous = mockDocuments.find((doc) => doc.id === replaceDocumentId);
    if (!previous || previous.employeeId !== actor.employeeId) throw new Error('You can only replace your own document.');
  }
  for (let progress = 0; progress <= 100; progress += 10) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    onUploadProgress?.(progress);
  }

  const newDocument: DocumentItem = {
    id: replaceDocumentId || `doc-${Date.now()}`,
    file_name: file.name,
    category,
    verification_status: "PENDING",
    employeeId: actor.employeeId,
    uploadedAt: new Date().toISOString(),
  };

  if (replaceDocumentId) {
    mockDocuments = mockDocuments.map((doc) =>
      doc.id === replaceDocumentId ? newDocument : doc
    );
  } else {
    mockDocuments = [...mockDocuments, newDocument];
  }
  persistDocuments();

  saveCompletion({ ...completion(), documents: mockDocuments.some((doc) => doc.employeeId === employeeId()) });

  notifyDocumentsUpdated();

  return {
    data: {
      success: true,
      message: "Document uploaded successfully",
    },
  };
};

// Get documents API
export const getDocuments = async (): Promise<DocumentItem[]> => {
  if (isOnboardingApiEnabled()) {
    const { data: response } = await apiClient.get<{ documents?: BackendDocument[] }>('/onboarding/documents');
    if (!Array.isArray(response?.documents)) {
      throw new Error('The server returned an invalid documents response.');
    }
    return response.documents.map((document) => ({
      id: String(document.id),
      file_name: document.file_name,
      category: document.document_type,
      verification_status: document.verification_status,
      uploadedAt: document.created_at,
      rejectionReason: document.rejection_note ?? null,
    }));
  }

  const currentEmployeeId = getCurrentUser()?.employeeId;
  return mockDocuments.filter((doc) => doc.employeeId === currentEmployeeId);
};

// Delete document API
export const deleteDocument = async (documentId: string) => {
  const actor = getCurrentUser();
  if (isOnboardingApiEnabled()) {
    if (!actor) throw new Error('Sign in before deleting a document.');
    await apiClient.delete(`/onboarding/documents/${encodeURIComponent(documentId)}`);
    notifyDocumentsUpdated();
    return { success: true };
  }

  const target = mockDocuments.find((doc) => doc.id === documentId);
  if (!actor || !target || target.employeeId !== actor.employeeId) throw new Error('You can only delete your own document.');
  mockDocuments = mockDocuments.filter((doc) => doc.id !== documentId);
  persistDocuments();
  saveCompletion({ ...completion(), documents: mockDocuments.some((doc) => doc.employeeId === actor.employeeId) });
  notifyDocumentsUpdated();

  return { success: true };
};

// PUT /onboarding/documents/:id/re-upload
export const reuploadDocument = async (
  id: string,
  file: File,
  onUploadProgress?: (progress: number) => void
) => {
  if (isOnboardingApiEnabled()) {
    const previous = (await getDocuments()).find((doc) => doc.id === id);
    if (!previous) throw new Error('Document not found.');
    if (previous.verification_status !== 'REJECTED') {
      throw new Error('Only rejected documents can be re-uploaded.');
    }
    const formData = new FormData();
    formData.append('doc_category', previous.category);
    formData.append('file', file);
    await apiClient.put(`/onboarding/documents/${encodeURIComponent(id)}/re-upload`, formData, {
      onUploadProgress: onUploadProgress
        ? (event: { loaded: number; total?: number; progress?: number }) => {
            const progress = event.progress ?? (event.total ? event.loaded / event.total : 0);
            onUploadProgress(Math.min(100, Math.round(progress * 100)));
          }
        : undefined,
    });
    notifyDocumentsUpdated();
    return { success: true };
  }

  const previous = mockDocuments.find((doc) => doc.id === id);
  if (!previous) throw new Error('Document not found.');
  if (previous.verification_status !== 'REJECTED') {
    throw new Error('Only rejected documents can be re-uploaded.');
  }
  console.info(`PUT /onboarding/documents/${id}/re-upload`);
  return uploadDocument(file, previous.category, onUploadProgress, id);
};
