export interface NormalizedResumeData {
  personalInfo: {
    fullName: string;
    jobTitle: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    github: string;
    portfolio: string;
  };
  summary: string;
  skills: {
    frontend: string[];
    backend: string[];
    database: string[];
    tools: string[];
    other: string[];
  };
  experience: Array<{
    role: string;
    company: string;
    location: string;
    startDate: string;
    endDate: string;
    bullets: string[];
  }>;
  projects: Array<{
    name: string;
    techStack: string[];
    description: string;
    bullets: string[];
  }>;
  education: Array<{
    degree: string;
    institution: string;
    year: string;
    score?: string;
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    year: string;
  }>;
  achievements: string[];
  languages: string[];
  keywords: string[];
}

export function renderText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(renderText).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return [
      obj.name,
      obj.title,
      obj.role,
      obj.company,
      obj.issuer,
      obj.year,
      obj.description,
    ]
      .map(renderText)
      .filter(Boolean)
      .join(" - ");
  }
  return "";
}

export function safeArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map(item => renderText(item).trim()).filter(Boolean);
  }
  const single = renderText(value).trim();
  return single ? [single] : [];
}

type RawRecord = Record<string, unknown>;

export function normalizeCertification(value: unknown): { name: string; issuer: string; year: string } {
  if (!value) {
    return { name: "", issuer: "", year: "" };
  }
  if (typeof value === "string") {
    return { name: value, issuer: "", year: "" };
  }
  if (typeof value === "object") {
    if (Array.isArray(value)) {
      return { name: renderText(value), issuer: "", year: "" };
    }
    const obj = value as RawRecord;
    return {
      name: renderText(obj.name || obj.title || obj.certName || ""),
      issuer: renderText(obj.issuer || obj.organization || obj.authority || ""),
      year: renderText(obj.year || obj.date || obj.issueDate || ""),
    };
  }
  return { name: String(value), issuer: "", year: "" };
}

export function normalizeExperience(
  value: unknown
): NormalizedResumeData["experience"][number] {
  if (!value || typeof value !== "object") {
    return {
      role: "",
      company: "",
      location: "",
      startDate: "",
      endDate: "",
      bullets: [],
    };
  }
  const obj = value as RawRecord;
  return {
    role: renderText(obj.role || obj.jobTitle || obj.title || ""),
    company: renderText(obj.company || obj.employer || ""),
    location: renderText(obj.location || obj.city || ""),
    startDate: renderText(obj.startDate || obj.start || ""),
    endDate: renderText(obj.endDate || obj.end || ""),
    bullets: safeArray(obj.bullets || obj.description || obj.highlights || []),
  };
}

export function normalizeProject(
  value: unknown
): NormalizedResumeData["projects"][number] {
  if (!value || typeof value !== "object") {
    return {
      name: "",
      techStack: [],
      description: "",
      bullets: [],
    };
  }
  const obj = value as RawRecord;
  return {
    name: renderText(obj.name || obj.title || ""),
    techStack: safeArray(obj.techStack || obj.technologies || obj.skills || []),
    description: renderText(obj.description || obj.summary || ""),
    bullets: safeArray(obj.bullets || obj.highlights || []),
  };
}

export function normalizeEducation(
  value: unknown
): NormalizedResumeData["education"][number] {
  if (!value || typeof value !== "object") {
    return {
      degree: "",
      institution: "",
      year: "",
      score: "",
    };
  }
  const obj = value as RawRecord;
  return {
    degree: renderText(obj.degree || obj.major || obj.fieldOfStudy || ""),
    institution: renderText(obj.institution || obj.school || obj.university || ""),
    year: renderText(obj.year || obj.date || obj.graduationYear || ""),
    score: renderText(obj.score || obj.gpa || obj.grade || ""),
  };
}

export function normalizeResumeData(data: unknown): NormalizedResumeData {
  if (!data || typeof data !== "object") {
    return {
      personalInfo: {
        fullName: "",
        jobTitle: "",
        email: "",
        phone: "",
        location: "",
        linkedin: "",
        github: "",
        portfolio: "",
      },
      summary: "",
      skills: {
        frontend: [],
        backend: [],
        database: [],
        tools: [],
        other: [],
      },
      experience: [],
      projects: [],
      education: [],
      certifications: [],
      achievements: [],
      languages: [],
      keywords: [],
    };
  }

  const raw = data as RawRecord;

  const rawPersonalInfo =
    raw.personalInfo && typeof raw.personalInfo === "object"
      ? (raw.personalInfo as RawRecord)
      : {};
  const personalInfo = {
    fullName: renderText(rawPersonalInfo.fullName || ""),
    jobTitle: renderText(rawPersonalInfo.jobTitle || ""),
    email: renderText(rawPersonalInfo.email || ""),
    phone: renderText(rawPersonalInfo.phone || ""),
    location: renderText(rawPersonalInfo.location || ""),
    linkedin: renderText(rawPersonalInfo.linkedin || ""),
    github: renderText(rawPersonalInfo.github || ""),
    portfolio: renderText(rawPersonalInfo.portfolio || ""),
  };

  const summary = renderText(raw.summary || "");

  const rawSkills =
    raw.skills && typeof raw.skills === "object" ? (raw.skills as RawRecord) : {};
  const skills = {
    frontend: safeArray(rawSkills.frontend || []),
    backend: safeArray(rawSkills.backend || []),
    database: safeArray(rawSkills.database || []),
    tools: safeArray(rawSkills.tools || []),
    other: safeArray(rawSkills.other || []),
  };

  const experience = Array.isArray(raw.experience)
    ? raw.experience.map(normalizeExperience)
    : [];
  const projects = Array.isArray(raw.projects)
    ? raw.projects.map(normalizeProject)
    : [];
  const education = Array.isArray(raw.education)
    ? raw.education.map(normalizeEducation)
    : [];
  const certifications = Array.isArray(raw.certifications)
    ? raw.certifications.map(normalizeCertification)
    : [];

  return {
    personalInfo,
    summary,
    skills,
    experience,
    projects,
    education,
    certifications,
    achievements: safeArray(raw.achievements || []),
    languages: safeArray(raw.languages || []),
    keywords: safeArray(raw.keywords || []),
  };
}

export function normalizeStringArray(value: unknown): string[] {
  return safeArray(value);
}
