import { z } from "zod";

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

export const resumeDataZodSchema = z.object({
  personalInfo: z.object({
    fullName: z.string(),
    jobTitle: z.string(),
    email: z.string(),
    phone: z.string(),
    location: z.string(),
    linkedin: z.string(),
    github: z.string(),
    portfolio: z.string(),
  }),
  summary: z.string(),
  skills: z.object({
    frontend: z.array(z.string()),
    backend: z.array(z.string()),
    database: z.array(z.string()),
    tools: z.array(z.string()),
    other: z.array(z.string()),
  }),
  experience: z.array(
    z.object({
      role: z.string(),
      company: z.string(),
      location: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      bullets: z.array(z.string()),
    })
  ),
  projects: z.array(
    z.object({
      name: z.string(),
      techStack: z.array(z.string()),
      description: z.string(),
      bullets: z.array(z.string()),
    })
  ),
  education: z.array(
    z.object({
      degree: z.string(),
      institution: z.string(),
      year: z.string(),
      score: z.string().optional(),
    })
  ),
  certifications: z.array(
    z.object({
      name: z.string(),
      issuer: z.string(),
      year: z.string(),
    })
  ),
  achievements: z.array(z.string()),
  languages: z.array(z.string()),
  keywords: z.array(z.string()),
});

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
    return value.map((item) => renderText(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.includes(",")) {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const single = renderText(value).trim();
  return single ? [single] : [];
}

type RawRecord = Record<string, unknown>;

export function normalizeCertification(value: unknown): {
  name: string;
  issuer: string;
  year: string;
} {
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
      : raw;

  const personalInfo = {
    fullName: renderText(rawPersonalInfo.fullName || rawPersonalInfo.name || ""),
    jobTitle: renderText(rawPersonalInfo.jobTitle || rawPersonalInfo.title || rawPersonalInfo.headline || ""),
    email: renderText(rawPersonalInfo.email || ""),
    phone: renderText(rawPersonalInfo.phone || ""),
    location: renderText(rawPersonalInfo.location || rawPersonalInfo.city || ""),
    linkedin: renderText(rawPersonalInfo.linkedin || ""),
    github: renderText(rawPersonalInfo.github || ""),
    portfolio: renderText(rawPersonalInfo.portfolio || rawPersonalInfo.website || ""),
  };

  const summary = renderText(raw.summary || raw.profile || raw.about || "");

  let skills: NormalizedResumeData["skills"];
  if (Array.isArray(raw.skills)) {
    skills = {
      frontend: [],
      backend: [],
      database: [],
      tools: [],
      other: safeArray(raw.skills),
    };
  } else {
    const rawSkills =
      raw.skills && typeof raw.skills === "object" ? (raw.skills as RawRecord) : {};
    skills = {
      frontend: safeArray(rawSkills.frontend || []),
      backend: safeArray(rawSkills.backend || []),
      database: safeArray(rawSkills.database || []),
      tools: safeArray(rawSkills.tools || []),
      other: safeArray(rawSkills.other || rawSkills.core || rawSkills.technical || []),
    };
  }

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

export function parseAndNormalizeResumeJson(rawJsonText: string):
  | { ok: true; data: NormalizedResumeData }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJsonText) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Resume JSON must be a top-level JSON object." };
    }
    const normalized = normalizeResumeData(parsed);
    const validated = resumeDataZodSchema.safeParse(normalized);
    if (!validated.success) {
      return {
        ok: false,
        error: validated.error.issues[0]?.message || "Invalid resume JSON structure.",
      };
    }
    return { ok: true, data: validated.data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON syntax: ${err.message}` : "Invalid JSON syntax.",
    };
  }
}

export function createStarterResumeData(name = "Alex Morgan", email = "alex.morgan@example.com"): NormalizedResumeData {
  return {
    personalInfo: {
      fullName: name,
      jobTitle: "Full-Stack Software Engineer",
      email,
      phone: "+1 (555) 234-5678",
      location: "San Francisco, CA",
      linkedin: "linkedin.com/in/alexmorgan",
      github: "github.com/alexmorgan",
      portfolio: "alexmorgan.dev",
    },
    summary:
      "Full-stack engineer with 3+ years of experience designing TypeScript, Next.js, and relational database applications. Focused on reliable API architecture, clean UI performance, and automated testing.",
    skills: {
      frontend: ["React", "Next.js", "TypeScript", "Tailwind CSS"],
      backend: ["Node.js", "REST APIs", "Zod", "Python"],
      database: ["MySQL", "PostgreSQL", "Prisma"],
      tools: ["Git", "Docker", "GitHub Actions"],
      other: ["System Design", "Agile Delivery"],
    },
    experience: [
      {
        role: "Software Engineer",
        company: "Vertex Cloud Systems",
        location: "San Francisco, CA",
        startDate: "Jan 2024",
        endDate: "Present",
        bullets: [
          "Built Next.js + TypeScript customer analytics dashboards reducing page load time by 34%.",
          "Implemented parameterized Prisma MySQL queries and automated integration tests across 25+ endpoints.",
        ],
      },
      {
        role: "Junior Web Developer",
        company: "Northstar Digital",
        location: "Remote",
        startDate: "Jun 2022",
        endDate: "Dec 2023",
        bullets: [
          "Delivered responsive React component libraries and WCAG-accessible form workflows.",
          "Cut CI build duration by 22% through modular caching and linting gates.",
        ],
      },
    ],
    projects: [
      {
        name: "Distributed Task Queue & Metrics Portal",
        techStack: ["TypeScript", "Node.js", "MySQL", "Docker"],
        description: "Fault-tolerant background worker orchestrator with live latency histograms.",
        bullets: [
          "Handled 10k+ queued jobs/day with exponential backoff and idempotency keys.",
        ],
      },
    ],
    education: [
      {
        degree: "B.S. in Computer Science",
        institution: "State University of Technology",
        year: "2022",
        score: "3.8 GPA",
      },
    ],
    certifications: [
      { name: "AWS Certified Developer – Associate", issuer: "Amazon Web Services", year: "2024" },
    ],
    achievements: [
      "Winner, Regional FinTech API Hackathon (2023)",
    ],
    languages: ["English (Fluent)", "Spanish (Conversational)"],
    keywords: ["TypeScript", "Next.js", "MySQL", "API Security", "Testing"],
  };
}

export function normalizeStringArray(value: unknown): string[] {
  return safeArray(value);
}
