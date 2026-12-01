export type FormFieldInputType =
  | "text"
  | "email"
  | "phone"
  | "url"
  | "date"
  | "number"
  | "textarea"
  | "list";

export interface FormFieldSchemaItem {
  key: string;
  label: string;
  type: FormFieldInputType;
  required: boolean;
  compatibleKeys: string[];
  placeholder?: string;
  helpText?: string;
}

export interface SystemFormTemplateSeed {
  slug: string;
  version: string;
  name: string;
  description: string;
  category:
    | "RESUME_PROFILE"
    | "JOB_APPLICATION"
    | "EDUCATION"
    | "EMPLOYMENT_HISTORY"
    | "CUSTOM";
  fieldsSchema: FormFieldSchemaItem[];
}

export const SYSTEM_FORM_TEMPLATES: readonly SystemFormTemplateSeed[] = [
  {
    slug: "resume-profile",
    version: "1.0.0",
    name: "Resume Profile Form",
    description:
      "Maps candidate identity, contact, summary, core skills, and education details into a reusable career profile draft.",
    category: "RESUME_PROFILE",
    fieldsSchema: [
      { key: "fullName", label: "Full Name", type: "text", required: true, compatibleKeys: ["fullName"] },
      { key: "email", label: "Email Address", type: "email", required: true, compatibleKeys: ["email"] },
      { key: "phone", label: "Phone Number", type: "phone", required: false, compatibleKeys: ["phone"] },
      { key: "address", label: "Location / Address", type: "text", required: false, compatibleKeys: ["address"] },
      { key: "portfolioLinks", label: "Professional Links", type: "list", required: false, compatibleKeys: ["links"] },
      { key: "headlineRole", label: "Current / Target Title", type: "text", required: false, compatibleKeys: ["jobTitle"] },
      { key: "summary", label: "Professional Summary", type: "textarea", required: false, compatibleKeys: ["summary"] },
      { key: "skills", label: "Technical Skills", type: "list", required: true, compatibleKeys: ["skills"] },
      { key: "highestDegree", label: "Degree / Qualification", type: "text", required: false, compatibleKeys: ["degree"] },
      { key: "institution", label: "Institution", type: "text", required: false, compatibleKeys: ["institution"] },
    ],
  },
  {
    slug: "job-application-draft",
    version: "1.0.0",
    name: "Job Application Draft Form",
    description:
      "Prepares structured candidate and experience details for review prior to manual job submission.",
    category: "JOB_APPLICATION",
    fieldsSchema: [
      { key: "candidateName", label: "Applicant Full Name", type: "text", required: true, compatibleKeys: ["fullName"] },
      { key: "contactEmail", label: "Applicant Email", type: "email", required: true, compatibleKeys: ["email"] },
      { key: "contactPhone", label: "Phone Number", type: "phone", required: true, compatibleKeys: ["phone"] },
      { key: "profileUrl", label: "LinkedIn / GitHub URL", type: "url", required: false, compatibleKeys: ["links"] },
      { key: "targetCompany", label: "Target Company (User Supplied)", type: "text", required: true, compatibleKeys: [] },
      { key: "targetRole", label: "Target Role (User Supplied)", type: "text", required: true, compatibleKeys: ["jobTitle"] },
      { key: "currentEmployer", label: "Most Recent Employer", type: "text", required: false, compatibleKeys: ["employer"] },
      { key: "relevantSkills", label: "Relevant Skills", type: "list", required: true, compatibleKeys: ["skills"] },
      { key: "coverSummary", label: "Applicant Pitch / Summary", type: "textarea", required: false, compatibleKeys: ["summary"] },
    ],
  },
  {
    slug: "education-record",
    version: "1.0.0",
    name: "Education & Academic Record Form",
    description:
      "Extracts university degree, institution, graduation year, and CGPA/percentage from transcripts or resumes.",
    category: "EDUCATION",
    fieldsSchema: [
      { key: "studentName", label: "Student Name", type: "text", required: true, compatibleKeys: ["fullName"] },
      { key: "institution", label: "University / Institution", type: "text", required: true, compatibleKeys: ["institution"] },
      { key: "degree", label: "Degree / Program", type: "text", required: true, compatibleKeys: ["degree"] },
      { key: "graduationYear", label: "Graduation Year", type: "text", required: true, compatibleKeys: ["graduationYear"] },
      { key: "gpa", label: "CGPA / Percentage", type: "text", required: false, compatibleKeys: ["gpa"] },
      { key: "referenceNumber", label: "Transcript / Roll Number", type: "text", required: false, compatibleKeys: ["referenceNumber"] },
      { key: "documentDate", label: "Issue Date", type: "date", required: false, compatibleKeys: ["documentDate"] },
    ],
  },
  {
    slug: "employment-history",
    version: "1.0.0",
    name: "Employment History Verification Form",
    description:
      "Captures employer, job title, employment dates, responsibilities, and offer/reference numbers.",
    category: "EMPLOYMENT_HISTORY",
    fieldsSchema: [
      { key: "employeeName", label: "Employee Name", type: "text", required: true, compatibleKeys: ["fullName"] },
      { key: "employer", label: "Employer / Organization", type: "text", required: true, compatibleKeys: ["employer"] },
      { key: "jobTitle", label: "Job Title", type: "text", required: true, compatibleKeys: ["jobTitle"] },
      { key: "startDate", label: "Start Date", type: "date", required: true, compatibleKeys: ["startDate"] },
      { key: "endDate", label: "End Date", type: "date", required: false, compatibleKeys: ["endDate"] },
      { key: "responsibilities", label: "Key Responsibilities", type: "list", required: false, compatibleKeys: ["responsibilities"] },
      { key: "referenceNumber", label: "Offer / Reference ID", type: "text", required: false, compatibleKeys: ["referenceNumber"] },
    ],
  },
  {
    slug: "general-onboarding-intake",
    version: "1.0.0",
    name: "General Configurable Intake Form",
    description:
      "Flexible onboarding/credential intake schema supporting certificates, languages, dates, and identity verification drafts.",
    category: "CUSTOM",
    fieldsSchema: [
      { key: "fullName", label: "Full Name", type: "text", required: true, compatibleKeys: ["fullName"] },
      { key: "email", label: "Email", type: "email", required: true, compatibleKeys: ["email"] },
      { key: "phone", label: "Phone", type: "phone", required: false, compatibleKeys: ["phone"] },
      { key: "documentType", label: "Document Type", type: "text", required: true, compatibleKeys: ["documentType"] },
      { key: "referenceNumber", label: "Document / Credential ID", type: "text", required: false, compatibleKeys: ["referenceNumber"] },
      { key: "documentDate", label: "Document Date", type: "date", required: false, compatibleKeys: ["documentDate"] },
      { key: "expiryDate", label: "Expiry Date", type: "date", required: false, compatibleKeys: ["expiryDate"] },
      { key: "certifications", label: "Certifications", type: "list", required: false, compatibleKeys: ["certifications"] },
      { key: "languages", label: "Languages", type: "list", required: false, compatibleKeys: ["languages"] },
    ],
  },
];
