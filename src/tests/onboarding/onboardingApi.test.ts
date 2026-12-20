import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, mockApiEnabled, mockGet, mockPost, mockPut, mockPatch, mockDelete } = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  mockApiEnabled: { value: false },
  mockGet: vi.fn(),
  mockPost: vi.fn(),
  mockPut: vi.fn(),
  mockPatch: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("../../utils/storage", () => ({
  storageKey: (name: string, id: string) => `${name}:${id}`,
  readJSON: (key: string, fallback: unknown) => (store.has(key) ? store.get(key) : fallback),
  writeJSON: (key: string, value: unknown) => void store.set(key, value),
}));

vi.mock("../../features/auth/auth", () => ({
  getCurrentUser: () => ({ id: "u1", employeeId: "E1" }),
  isAdminUser: () => false,
  isOnboardingApiEnabled: () => mockApiEnabled.value,
}));

vi.mock("../../api/client", () => ({
  apiClient: { get: mockGet, post: mockPost, put: mockPut, patch: mockPatch, delete: mockDelete },
}));

import {
  addEducation,
  addExperience,
  acknowledgeAsset,
  deleteEducation,
  deleteDocument,
  deleteExperience,
  getCompletion,
  getDocuments,
  getExperiences,
  getIdentity,
  getOnboardingAssets,
  getProfile,
  reuploadDocument,
  uploadDocument,
  updateAddresses,
  updateEducation,
  updateExperience,
  updateIdentity,
  updatePrimaryDetails,
  updateContact,
  updateRelations,
} from "../../features/onboarding/api/onboardingApi";

const primary = {
  firstName: "Asha",
  lastName: "Verma",
  dateOfBirth: "2000-05-15",
  gender: "Female",
  bloodGroup: "O+",
};

const education = {
  educationLevel: "undergraduate",
  degree: "B.Tech",
  institution: "IIT Delhi",
  specialization: "CSE",
  startYear: 2014,
  passingYear: 2018,
  grade: "9.0",
};

describe("onboardingApi", () => {
  beforeEach(() => {
    store.clear();
    mockApiEnabled.value = false;
    mockGet.mockReset();
    mockPost.mockReset().mockResolvedValue({});
    mockPut.mockReset().mockResolvedValue({});
    mockPatch.mockReset().mockResolvedValue({});
    mockDelete.mockReset().mockResolvedValue({});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  it("updatePrimaryDetails accepts the payload and returns success", async () => {
    await expect(updatePrimaryDetails(primary as never)).resolves.toEqual({ success: true });
    expect(console.log).toHaveBeenCalledWith("Primary details:", primary);
  });

  it("updatePrimaryDetails marks the primary step as completed", async () => {
    expect((await getCompletion()).completedSteps).not.toContain("primary");

    await updatePrimaryDetails(primary as never);

    const result = await getCompletion();
    expect(result.completedSteps).toContain("primary");
    expect(result.percentage).toBe(11); // 1 of 9 steps
  });

  it("addEducation then deleteEducation changes the stored list", async () => {
    expect((await getProfile()).education).toHaveLength(0);

    await addEducation(education as never);
    const afterAdd = (await getProfile()).education;
    expect(afterAdd).toHaveLength(1);
    expect((await getCompletion()).completedSteps).toContain("education");

    await deleteEducation(afterAdd[0].id);
    expect((await getProfile()).education).toHaveLength(0);
    expect((await getCompletion()).completedSteps).not.toContain("education");
  });

  it("loads and maps primary and contact fields from the backend profile", async () => {
    mockApiEnabled.value = true;
    mockGet.mockResolvedValue({
      data: {
        data: {
          primary: {
            first_name: "Asha",
            last_name: "Verma",
            dob: "2000-05-15",
            gender: "FEMALE",
            blood_group: "O+",
          },
          contact: {
            personal_email: "asha@example.com",
            mobile_no: "+919876543210",
          },
          identity: [{ doc_type: "AADHAAR", doc_number: "XXXX-XXXX-1234" }],
          addresses: [
            {
              address_type: "CURRENT",
              addressLine: "42 Green Street",
              city: "Bengaluru",
              state: "Karnataka",
              postalCode: "560001",
              country: "India",
            },
            {
              address_type: "PERMANENT",
              addressLine: "7 Lake Road",
              city: "Mysuru",
              state: "Karnataka",
              postalCode: "570001",
              country: "India",
            },
          ],
          relations: {
            mother: { name: "Meera", phone: "9876543210" },
            father: { name: "Ravi", phone: "9876543211" },
            spouse: { name: "Dev", phone: "9876543212" },
            children: [{ name: "Aarav", phone: "9876543213" }],
          },
          education: [{
            id: "17",
            education_level: "undergraduate",
            degree: "B.Tech",
            branch: "CSE",
            university: "IIT Delhi",
            cgpa_or_pct: "9.0",
            year_of_joining: 2014,
            year_of_completion: 2018,
          }],
          experience: [{
            id: "23",
            company_name: "Acme",
            job_title: "Engineer",
            employment_type: "Full-time",
            start_date: "2020-01-15",
            end_date: null,
            currently_working: true,
            description: "Platform work",
          }],
        },
      },
    });

    const profile = await getProfile();
    expect(profile).toMatchObject({
      primary: {
        firstName: "Asha",
        lastName: "Verma",
        dateOfBirth: "2000-05-15",
        gender: "Female",
        bloodGroup: "O+",
      },
      contact: { email: "asha@example.com", phone: "9876543210" },
      identity: [{ doc_type: "AADHAAR", doc_number: "XXXX-XXXX-1234" }],
      addresses: {
        currentAddress: {
          addressLine: "42 Green Street",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560001",
          country: "India",
        },
        permanentAddress: {
          addressLine: "7 Lake Road",
          city: "Mysuru",
          state: "Karnataka",
          postalCode: "570001",
          country: "India",
        },
      },
      relations: [
        { relation_type: "Mother", name: "Meera", phone: "9876543210" },
        { relation_type: "Father", name: "Ravi", phone: "9876543211" },
        { relation_type: "Spouse", name: "Dev", phone: "9876543212" },
        { relation_type: "Child", name: "Aarav", phone: "9876543213" },
      ],
      education: [{
        id: "17",
        educationLevel: "undergraduate",
        degree: "B.Tech",
        institution: "IIT Delhi",
        specialization: "CSE",
        startYear: 2014,
        passingYear: 2018,
        grade: "9.0",
      }],
      experience: [{
        id: "23",
        company_name: "Acme",
        job_title: "Engineer",
        employment_type: "Full-time",
        start_date: "2020-01-15",
        end_date: null,
        currently_working: true,
        description: "Platform work",
      }],
    });
    await expect(getExperiences()).resolves.toMatchObject([
      { id: "23", company_name: "Acme", currently_working: true },
    ]);
    expect((await getIdentity())?.doc_number).toBe("XXXX-XXXX-1234");
    expect(mockGet).toHaveBeenCalledWith("/onboarding/profile");
  });

  it("saves primary details using the backend field names and values", async () => {
    mockApiEnabled.value = true;

    await updatePrimaryDetails(primary);

    expect(mockPut).toHaveBeenCalledWith("/onboarding/profile/primary", {
      first_name: "Asha",
      last_name: "Verma",
      dob: "2000-05-15",
      gender: "FEMALE",
      blood_group: "O+",
    });
  });

  it("saves contact details with an India E.164 mobile number", async () => {
    mockApiEnabled.value = true;

    await updateContact({ email: "asha@example.com", phone: "9876543210" });

    expect(mockPut).toHaveBeenCalledWith("/onboarding/profile/contact", {
      personal_email: "asha@example.com",
      mobile_no: "+919876543210",
      work_no: "",
    });
  });

  it("saves identity, addresses, and relations in backend request formats", async () => {
    mockApiEnabled.value = true;
    await updateIdentity({ doc_type: "PAN", doc_number: "ABCDE1234F" });
    await updateAddresses({
      currentAddress: {
        addressLine: "42 Green Street",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
        country: "India",
      },
      permanentAddress: {
        addressLine: "7 Lake Road",
        city: "Mysuru",
        state: "Karnataka",
        postalCode: "570001",
        country: "India",
      },
    });
    await updateRelations([
      { relation_type: "Mother", name: "Meera", phone: "9876543210" },
      { relation_type: "Father", name: "Ravi", phone: "9876543211" },
      { relation_type: "Spouse", name: "", phone: "" },
      { relation_type: "Child", name: "Aarav", phone: "9876543213" },
    ]);

    expect(mockPut).toHaveBeenNthCalledWith(1, "/onboarding/identity", {
      doc_type: "PAN",
      doc_number: "ABCDE1234F",
    });
    expect(mockPut).toHaveBeenNthCalledWith(2, "/onboarding/addresses", {
      current: {
        addressLine: "42 Green Street",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
        country: "India",
      },
      permanent: {
        addressLine: "7 Lake Road",
        city: "Mysuru",
        state: "Karnataka",
        postalCode: "570001",
        country: "India",
      },
      copyFromCurrent: false,
    });
    expect(mockPut).toHaveBeenNthCalledWith(3, "/onboarding/relations", {
      mother: { name: "Meera", phone: "9876543210" },
      father: { name: "Ravi", phone: "9876543211" },
      spouse: { name: "", phone: "" },
      children: [{ name: "Aarav", phone: "9876543213" }],
    });
  });

  it("does not submit masked identity text as a document number", async () => {
    mockApiEnabled.value = true;

    await expect(updateIdentity({ doc_type: "AADHAAR" })).rejects.toThrow("complete document number");
    expect(mockPut).not.toHaveBeenCalled();
  });

  it("creates, updates, and deletes education using backend field names", async () => {
    mockApiEnabled.value = true;
    await addEducation(education);
    await updateEducation("17", education);
    await deleteEducation("17");

    const payload = {
      education_level: "undergraduate",
      degree: "B.Tech",
      branch: "CSE",
      university: "IIT Delhi",
      cgpa_or_pct: "9.0",
      year_of_joining: 2014,
      year_of_completion: 2018,
    };
    expect(mockPost).toHaveBeenCalledWith("/onboarding/education", payload);
    expect(mockPut).toHaveBeenCalledWith("/onboarding/education/17", payload);
    expect(mockDelete).toHaveBeenCalledWith("/onboarding/education/17");
  });

  it("creates, updates, and deletes experience using backend field names", async () => {
    mockApiEnabled.value = true;
    const experienceInput = {
      company_name: "Acme",
      job_title: "Engineer",
      employment_type: "Full-time",
      start_date: "2020-01-15",
      end_date: null,
      currently_working: true,
      description: "Platform work",
    };
    mockPost.mockResolvedValue({ data: { data: { id: 23 } } });

    await expect(addExperience(experienceInput)).resolves.toMatchObject({ id: "23" });
    await updateExperience("23", experienceInput);
    await deleteExperience("23");

    const payload = { ...experienceInput, end_date: "" };
    expect(mockPost).toHaveBeenCalledWith("/onboarding/experience", payload);
    expect(mockPut).toHaveBeenCalledWith("/onboarding/experience/23", payload);
    expect(mockDelete).toHaveBeenCalledWith("/onboarding/experience/23");
  });

  it("rejects experience updates without an end date when no longer working there", async () => {
    mockApiEnabled.value = true;

    await expect(updateExperience("23", {
      company_name: "Acme",
      job_title: "Engineer",
      employment_type: "Full-time",
      start_date: "2020-01-15",
      end_date: null,
      currently_working: false,
      description: "",
    })).rejects.toThrow("End date is required");
    expect(mockPut).not.toHaveBeenCalled();
  });

  it("loads completion from the backend and maps backend step names", async () => {
    mockApiEnabled.value = true;
    mockGet.mockResolvedValue({
      data: {
        steps: {
          primary: true,
          contact: true,
          addresses: true,
          documents: false,
          assets: true,
        },
        percentage: 44,
        has_rejected_document: true,
      },
    });

    await expect(getCompletion()).resolves.toEqual({
      percentage: 44,
      completedSteps: ["primary", "contact", "address", "assets"],
      hasRejectedDocument: true,
    });
    expect(mockGet).toHaveBeenCalledWith("/onboarding/completion");
  });

  it("loads assigned assets and acknowledges them through the backend", async () => {
    mockApiEnabled.value = true;
    mockGet.mockResolvedValue({
      data: {
        data: [{
          assignment_id: "assignment-1",
          asset_code: "LAP-1",
          asset_type: "LAPTOP",
          asset_name: "Laptop",
          assigned_on: "2026-12-01T00:00:00Z",
          acknowledgement_status: "PENDING",
        }],
      },
    });

    await expect(getOnboardingAssets()).resolves.toEqual([{
      assignmentId: "assignment-1",
      asset_code: "LAP-1",
      asset_type: "LAPTOP",
      asset_name: "Laptop",
      assigned_on: "2026-12-01",
      acknowledgement_status: "PENDING",
    }]);
    await acknowledgeAsset("assignment-1");

    expect(mockPatch).toHaveBeenCalledWith(
      "/onboarding/assets/assignment-1/acknowledge"
    );
  });

  it("uploads documents as multipart data and reports backend upload progress", async () => {
    mockApiEnabled.value = true;
    const reportProgress = vi.fn();
    const file = new File(["pdf"], "id.pdf", { type: "application/pdf" });

    await uploadDocument(file, "aadhaar", reportProgress);

    const [url, formData, config] = mockPost.mock.calls[0];
    expect(url).toBe("/onboarding/documents/upload");
    expect(formData.get("document_type")).toBe("aadhaar");
    expect(formData.get("file")).toBe(file);
    config.onUploadProgress({ loaded: 40, total: 100, progress: 0.4 });
    expect(reportProgress).toHaveBeenCalledWith(40);
  });

  it("maps document lists, reuploads rejected files, and deletes through the backend", async () => {
    mockApiEnabled.value = true;
    const serverDocument = {
      id: 8,
      document_type: "pan",
      file_name: "pan.pdf",
      verification_status: "REJECTED",
      created_at: "2026-12-01T12:00:00Z",
      rejection_note: "Image is unreadable",
    };
    mockGet.mockResolvedValue({ data: { documents: [serverDocument] } });

    await expect(getDocuments()).resolves.toEqual([{
      id: "8",
      file_name: "pan.pdf",
      category: "pan",
      verification_status: "REJECTED",
      uploadedAt: "2026-12-01T12:00:00Z",
      rejectionReason: "Image is unreadable",
    }]);

    await reuploadDocument("8", new File(["updated"], "pan-new.pdf"));
    const [url, formData] = mockPut.mock.calls[0];
    expect(url).toBe("/onboarding/documents/8/re-upload");
    expect(formData.get("doc_category")).toBe("pan");

    await deleteDocument("8");
    expect(mockDelete).toHaveBeenCalledWith("/onboarding/documents/8");
  });
});