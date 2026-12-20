
export interface primarydetails {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
}

export interface ContactDetails {
  email: string;
  phone: string;
  
}



export interface EducationEntry {
  id: string;
  educationLevel: string;
  degree: string;
  institution: string;
  specialization: string;
  startYear: number;
  passingYear: number;
  grade: string;
}

export type EducationFormInput = Omit<EducationEntry, "id">;

export interface IdentityDetails {
  doc_type: "AADHAAR" | "PAN" | "PASSPORT";
  /** Masked value returned by GET; never contains the complete document number. */
  doc_number: string;
}

export interface AddressDetails {
  currentAddress: AddressValue;
  permanentAddress: AddressValue;
}

export interface AddressValue {
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type RelationType = "Mother" | "Father" | "Spouse" | "Child";
export interface RelationEntry {
  relation_type: RelationType;
  name: string;
  phone: string;
}

export interface ExperienceEntry {
  id: string;
  company_name: string;
  job_title: string;
  employment_type: string;
  start_date: string;
  end_date: string | null;
  currently_working: boolean;
  description: string;
}

export type ExperienceFormInput = Omit<ExperienceEntry, "id">;

export type AssetAcknowledgementStatus = "PENDING" | "ACKNOWLEDGED";

export interface AssetAssignment {
  assignmentId: string;
  asset_code: string;
  asset_type: string;
  asset_name: string;
  assigned_on: string;
  acknowledgement_status: AssetAcknowledgementStatus;
}
