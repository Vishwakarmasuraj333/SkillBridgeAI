"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  UserCheck,
  Plus,
  Trash2,
  Save,
  Loader2,
  FileText,
  FileSearch,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

interface SkillItem {
  name: string;
  selfProficiency: number;
}

interface ProjectItem {
  title: string;
  summary: string;
  url?: string;
  skills: string[];
}

interface CertItem {
  name: string;
  issuer?: string;
  year?: string;
}

interface ResumeOption {
  id: string;
  title: string;
  fileName: string | null;
  createdAt: string;
}

interface ExtractedDocField {
  id: string;
  fieldKey: string;
  extractedValue: unknown;
  editedValue: unknown;
  reviewStatus: string;
  pageNumber: number | null;
  evidenceSnippet: string | null;
}

interface DocOption {
  id: string;
  originalFileName: string;
  detectedFileType: string;
  status: string;
  extraction: {
    id: string;
    documentType: string | null;
    summary: string | null;
    fields: ExtractedDocField[];
  } | null;
}

const SUGGESTED_ROLES = [
  "Frontend Developer",
  "React Developer",
  "Full Stack Developer",
  "Backend Developer",
  "Data Analyst",
  "Data Scientist",
  "AI/ML Engineer",
  "Cybersecurity Analyst",
  "DevOps Engineer",
];

function extractValueStr(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (Array.isArray(val)) return val.map(String).join(", ");
  return String(val);
}

export default function CareerProfileWorkspace() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [targetRole, setTargetRole] = useState("Full Stack Developer");
  const [currentRole, setCurrentRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<"ENTRY" | "JUNIOR" | "MID" | "SENIOR" | "LEAD">("JUNIOR");
  const [educationSummary, setEducationSummary] = useState("");
  const [weeklyHoursAvailable, setWeeklyHoursAvailable] = useState(8);
  const [targetTimelineWeeks, setTargetTimelineWeeks] = useState<number>(12);
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [explanationLevel, setExplanationLevel] = useState<"BEGINNER" | "INTERMEDIATE" | "ADVANCED">("INTERMEDIATE");
  const [learningStyle, setLearningStyle] = useState<"HANDS_ON" | "READING_DOCS" | "BALANCED" | "VIDEO_AND_PROJECTS">("BALANCED");
  const [careerGoals, setCareerGoals] = useState("");
  const [constraints, setConstraints] = useState("");
  const [preferredDomainsText, setPreferredDomainsText] = useState("");

  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillLevel, setNewSkillLevel] = useState(2);

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectSkills, setNewProjectSkills] = useState("");
  const [newProjectUrl, setNewProjectUrl] = useState("");

  const [certs, setCerts] = useState<CertItem[]>([]);
  const [newCertName, setNewCertName] = useState("");

  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [documents, setDocuments] = useState<DocOption[]>([]);
  const [approvedResumeIds, setApprovedResumeIds] = useState<string[]>([]);
  const [approvedDocumentIds, setApprovedDocumentIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    async function fetchProfile() {
      try {
        const res = await fetch("/api/career-profile");
        const data = await res.json();
        if (!active || !res.ok) return;

        const p = data.profile;
        if (p) {
          setTargetRole(p.targetRole || "");
          setCurrentRole(p.currentRole || "");
          if (p.experienceLevel) setExperienceLevel(p.experienceLevel);
          setEducationSummary(p.educationSummary || "");
          setWeeklyHoursAvailable(p.weeklyHoursAvailable || 8);
          setTargetTimelineWeeks(p.targetTimelineWeeks || 12);
          setPreferredLanguage(p.preferredLanguage || "en");
          if (p.explanationLevel) setExplanationLevel(p.explanationLevel);
          if (p.learningPreferences?.style) setLearningStyle(p.learningPreferences.style);
          setCareerGoals(p.careerGoals || "");
          setConstraints(p.constraints || "");
          setPreferredDomainsText(
            Array.isArray(p.preferredDomains) ? p.preferredDomains.join(", ") : ""
          );
          setSkills(Array.isArray(p.technicalSkills) ? p.technicalSkills : []);
          setProjects(Array.isArray(p.projectsEvidence) ? p.projectsEvidence : []);
          setCerts(Array.isArray(p.certifications) ? p.certifications : []);
          setApprovedResumeIds(Array.isArray(p.approvedResumeIds) ? p.approvedResumeIds : []);
          setApprovedDocumentIds(
            Array.isArray(p.approvedDocumentIds) ? p.approvedDocumentIds : []
          );
        }
        setResumes(data.availableResumes || []);
        setDocuments(data.availableDocuments || []);
      } catch {
        if (active) setError("Unable to load career profile.");
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchProfile();
    return () => {
      active = false;
    };
  }, []);

  function addSkill() {
    const clean = newSkillName.trim();
    if (!clean) return;
    if (!skills.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, { name: clean, selfProficiency: newSkillLevel }]);
    }
    setNewSkillName("");
  }

  function addProject() {
    const title = newProjectTitle.trim();
    if (!title) return;
    const parsedSkills = newProjectSkills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setProjects((prev) => [
      ...prev,
      {
        title,
        summary: "",
        url: newProjectUrl.trim() || undefined,
        skills: parsedSkills,
      },
    ]);
    setNewProjectTitle("");
    setNewProjectSkills("");
    setNewProjectUrl("");
  }

  function addCert() {
    const name = newCertName.trim();
    if (!name) return;
    setCerts((prev) => [...prev, { name }]);
    setNewCertName("");
  }

  function importDocumentField(doc: DocOption, fieldKey: string) {
    const field = doc.extraction?.fields.find((f) => f.fieldKey === fieldKey);
    if (!field) return;
    const raw = field.editedValue ?? field.extractedValue;

    if (fieldKey === "skills") {
      const list = Array.isArray(raw)
        ? raw.map(String)
        : String(raw || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      setSkills((prev) => {
        const next = [...prev];
        for (const item of list) {
          if (!next.some((s) => s.name.toLowerCase() === item.toLowerCase())) {
            next.push({ name: item, selfProficiency: 2 });
          }
        }
        return next;
      });
      setMessage(`Imported ${list.length} skill(s) from ${doc.originalFileName}. Review and click Save Profile.`);
    } else if (fieldKey === "degree" || fieldKey === "institution") {
      const val = extractValueStr(raw);
      if (val) {
        setEducationSummary((prev) => (prev ? `${prev}; ${val}` : val));
        setMessage(`Appended "${val}" to Education from ${doc.originalFileName}.`);
      }
    } else if (fieldKey === "jobTitle") {
      const val = extractValueStr(raw);
      if (val) {
        setCurrentRole(val);
        setMessage(`Updated Current Role to "${val}" from ${doc.originalFileName}.`);
      }
    }
  }

  async function saveProfile(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const preferredDomains = preferredDomainsText
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);

      const res = await fetch("/api/career-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim() || null,
          currentRole: currentRole.trim() || null,
          educationSummary: educationSummary.trim() || null,
          experienceLevel,
          technicalSkills: skills,
          projectsEvidence: projects,
          certifications: certs,
          preferredDomains,
          weeklyHoursAvailable: Number(weeklyHoursAvailable) || 8,
          targetTimelineWeeks: Number(targetTimelineWeeks) || null,
          learningPreferences: { style: learningStyle, pacing: "STEADY" },
          preferredLanguage,
          explanationLevel,
          careerGoals: careerGoals.trim() || null,
          constraints: constraints.trim() || null,
          approvedResumeIds,
          approvedDocumentIds,
          onboardingCompleted: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save career profile.");
        return;
      }

      setMessage("Career profile saved. Self-reported and opted-in evidence sources synced.");
    } catch {
      setError("Network error saving career profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-sm text-muted-foreground flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        Loading your Career Profile...
      </div>
    );
  }

  return (
    <form onSubmit={saveProfile} className="space-y-6 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <UserCheck className="h-6 w-6 text-emerald-600" />
            <span>Career Profile & Explicit Source Controls</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Progressive onboarding: save partial details anytime. Uploaded documents and resumes only inform career planning when explicitly approved below.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/skill-gap"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            Analyze Skill Gaps
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Career Profile
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Core Identity & Learning Parameters */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-semibold">Target Role & Availability</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Target Job Role (or enter custom)</label>
                <input
                  list="career-role-suggestions"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Full Stack Developer or Robotics Engineer"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
                <datalist id="career-role-suggestions">
                  {SUGGESTED_ROLES.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Current Job Title (optional)</label>
                <input
                  value={currentRole}
                  onChange={(e) => setCurrentRole(e.target.value)}
                  placeholder="e.g. Junior Support Engineer / Student"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Experience Level</label>
                <select
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(
                      e.target.value as "ENTRY" | "JUNIOR" | "MID" | "SENIOR" | "LEAD"
                    )
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="ENTRY">Entry / Student</option>
                  <option value="JUNIOR">Junior (0-2 yrs)</option>
                  <option value="MID">Mid-Level (2-5 yrs)</option>
                  <option value="SENIOR">Senior (5+ yrs)</option>
                  <option value="LEAD">Staff / Lead</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Weekly Learning Hours Available</label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={weeklyHoursAvailable}
                  onChange={(e) => setWeeklyHoursAvailable(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Target Completion Horizon (weeks)</label>
                <input
                  type="number"
                  min={1}
                  max={156}
                  value={targetTimelineWeeks}
                  onChange={(e) => setTargetTimelineWeeks(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Explanation Depth & Style</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={explanationLevel}
                    onChange={(e) =>
                      setExplanationLevel(
                        e.target.value as "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
                      )
                    }
                    className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs"
                  >
                    <option value="BEGINNER">Beginner</option>
                    <option value="INTERMEDIATE">Intermediate</option>
                    <option value="ADVANCED">Advanced</option>
                  </select>
                  <select
                    value={learningStyle}
                    onChange={(e) =>
                      setLearningStyle(
                        e.target.value as
                          | "HANDS_ON"
                          | "READING_DOCS"
                          | "BALANCED"
                          | "VIDEO_AND_PROJECTS"
                      )
                    }
                    className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs"
                  >
                    <option value="BALANCED">Balanced</option>
                    <option value="HANDS_ON">Hands-on</option>
                    <option value="READING_DOCS">Docs First</option>
                    <option value="VIDEO_AND_PROJECTS">Projects</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Education & Qualifications</label>
              <input
                value={educationSummary}
                onChange={(e) => setEducationSummary(e.target.value)}
                placeholder="e.g. B.Sc. Computer Science (2025), Self-taught systems track"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Preferred Domains (comma-separated)</label>
                <input
                  value={preferredDomainsText}
                  onChange={(e) => setPreferredDomainsText(e.target.value)}
                  placeholder="Backend Systems, Healthcare Tech, FinTech"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Preferred Language Code</label>
                <input
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  placeholder="en"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Career Goals & Constraints</label>
              <textarea
                rows={2}
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
                placeholder="Goals (e.g. strengthen TypeScript & SQL testing before applying to backend roles)"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                placeholder="Constraints (e.g. evenings/weekends only, free official documentation resources preferred)"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Self-Reported Technical Skills (1-5 Scale) */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold">Technical Skills & Self-Reported Proficiency</h2>
              <p className="text-[11px] text-muted-foreground">
                1 = Beginner, 2 = Developing, 3 = Intermediate, 4 = Advanced, 5 = Expert. Verified via Assessments or GitHub Scans separately.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Add skill (e.g. TypeScript, SQL, Docker)"
                className="flex-1 min-w-[180px] rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
              />
              <select
                value={newSkillLevel}
                onChange={(e) => setNewSkillLevel(Number(e.target.value))}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                <option value={1}>L1 Beginner</option>
                <option value={2}>L2 Developing</option>
                <option value={3}>L3 Intermediate</option>
                <option value={4}>L4 Advanced</option>
                <option value={5}>L5 Expert</option>
              </select>
              <button
                type="button"
                onClick={addSkill}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            <div className="space-y-2">
              {skills.length === 0 ? (
                <p className="text-xs text-muted-foreground">No skills declared yet.</p>
              ) : (
                skills.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={item.selfProficiency}
                        onChange={(e) => {
                          const lvl = Number(e.target.value);
                          setSkills((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, selfProficiency: lvl } : s
                            )
                          );
                        }}
                        className="rounded border border-border bg-background px-2 py-1 text-[11px]"
                      >
                        <option value={1}>L1 Beginner</option>
                        <option value={2}>L2 Developing</option>
                        <option value={3}>L3 Intermediate</option>
                        <option value={4}>L4 Advanced</option>
                        <option value={5}>L5 Expert</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setSkills((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${item.name}`}
                        className="text-rose-600 hover:bg-rose-500/10 p-1 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Projects & Certifications */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-semibold">Projects & Certifications</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Project title"
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
              />
              <input
                value={newProjectSkills}
                onChange={(e) => setNewProjectSkills(e.target.value)}
                placeholder="Skills (React, SQL...)"
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
              />
              <div className="flex gap-2">
                <input
                  value={newProjectUrl}
                  onChange={(e) => setNewProjectUrl(e.target.value)}
                  placeholder="GitHub URL"
                  className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addProject}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-muted"
                >
                  Add
                </button>
              </div>
            </div>

            {projects.map((p, idx) => (
              <div
                key={`${p.title}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Skills: {p.skills.join(", ") || "None listed"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setProjects((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-rose-600 p-1 rounded hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="flex gap-2 pt-2 border-t border-border">
              <input
                value={newCertName}
                onChange={(e) => setNewCertName(e.target.value)}
                placeholder="Add certification or verified credential..."
                className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={addCert}
                className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
              >
                Add Cert
              </button>
            </div>
            {certs.map((c, idx) => (
              <div
                key={`${c.name}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5 text-xs"
              >
                <span>{c.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setCerts((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-rose-600 p-1 rounded hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Document Assistant & Resume Explicit Opt-In Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-600">
              <ShieldCheck className="h-4 w-4" />
              <h2 className="text-sm font-semibold text-foreground">
                Explicit Career-Planning Data Sources
              </h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Resumes and processed Document Assistant extractions are <strong>only</strong> included in skill-gap calculations when you explicitly enable them here. Your profile is never overwritten silently.
            </p>

            {/* Resumes */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-cyan-600" />
                Uploaded Resumes ({resumes.length})
              </h3>
              {resumes.length === 0 ? (
                <p className="text-xs text-muted-foreground">No uploaded resumes found.</p>
              ) : (
                resumes.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-xs cursor-pointer hover:bg-muted/40"
                  >
                    <input
                      type="checkbox"
                      checked={approvedResumeIds.includes(r.id)}
                      onChange={() =>
                        setApprovedResumeIds((prev) =>
                          prev.includes(r.id)
                            ? prev.filter((id) => id !== r.id)
                            : [...prev, r.id]
                        )
                      }
                      className="rounded border-border text-emerald-600"
                    />
                    <span className="truncate">{r.fileName || r.title}</span>
                  </label>
                ))
              )}
            </div>

            {/* Processed Documents */}
            <div className="space-y-2 pt-3 border-t border-border">
              <h3 className="text-xs font-semibold flex items-center gap-1.5">
                <FileSearch className="h-3.5 w-3.5 text-teal-600" />
                Processed Document Extractions ({documents.length})
              </h3>
              {documents.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No processed documents yet. Upload & process documents in Document Assistant first.
                </p>
              ) : (
                documents.map((doc) => {
                  const skillsField = doc.extraction?.fields.find((f) => f.fieldKey === "skills");
                  const degreeField = doc.extraction?.fields.find((f) => f.fieldKey === "degree");
                  const jobField = doc.extraction?.fields.find((f) => f.fieldKey === "jobTitle");

                  return (
                    <div
                      key={doc.id}
                      className="rounded-lg border border-border p-3 space-y-2 text-xs bg-background/40"
                    >
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={approvedDocumentIds.includes(doc.id)}
                            onChange={() =>
                              setApprovedDocumentIds((prev) =>
                                prev.includes(doc.id)
                                  ? prev.filter((id) => id !== doc.id)
                                  : [...prev, doc.id]
                              )
                            }
                            className="rounded border-border text-emerald-600"
                          />
                          <span className="truncate font-semibold">{doc.originalFileName}</span>
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                          {doc.status}
                        </span>
                      </label>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {skillsField && (
                          <button
                            type="button"
                            onClick={() => importDocumentField(doc, "skills")}
                            className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                          >
                            + Import Extracted Skills
                          </button>
                        )}
                        {degreeField && (
                          <button
                            type="button"
                            onClick={() => importDocumentField(doc, "degree")}
                            className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20"
                          >
                            + Import Education
                          </button>
                        )}
                        {jobField && (
                          <button
                            type="button"
                            onClick={() => importDocumentField(doc, "jobTitle")}
                            className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-500/20"
                          >
                            + Import Role Title
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
