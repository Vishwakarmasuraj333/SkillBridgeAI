"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GitCompare,
  Loader2,
  AlertCircle,
  CheckCircle,
  PlusCircle,
  Award,
  BookOpen,
  Info,
  Download,
  Briefcase,
  Search,
  Calendar,
  Trash2,
  BookmarkPlus,
} from "lucide-react";

interface Resume {
  id: string;
  filename: string;
}

interface MatchResult {
  id: string;
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  recommendedKeywords: string[];
  experienceGap: string;
  improvementPoints: string[];
  resumeEvidence?: string[];
  jdRequirements?: string[];
  isMock?: boolean;
}

type ApplicationStatus =
  | "SAVED"
  | "APPLIED"
  | "ASSESSMENT"
  | "INTERVIEW"
  | "OFFER"
  | "HIRED"
  | "REJECTED"
  | "WITHDRAWN";

interface JobApplication {
  id: string;
  company: string;
  roleTitle: string;
  jobUrl: string | null;
  sourceType: string;
  status: ApplicationStatus;
  priority: "LOW" | "MEDIUM" | "HIGH";
  location: string | null;
  salaryRange: string | null;
  matchScore: number | null;
  deadline: string | null;
  notes: string | null;
  updatedAt: string;
  resume?: { id: string; title: string; fileName: string | null } | null;
}

const STATUS_OPTIONS: ApplicationStatus[] = [
  "SAVED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
];

export default function JobMatcherPage() {
  const [activeTab, setActiveTab] = useState<"matcher" | "crm">("matcher");

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobDescriptionText, setJobDescriptionText] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [error, setError] = useState("");

  // CRM State
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [crmLoading, setCrmLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [crmNotice, setCrmNotice] = useState("");

  // New application form state
  const [newCompany, setNewCompany] = useState("");
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newSalary, setNewSalary] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newJobUrl, setNewJobUrl] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [savingApp, setSavingApp] = useState(false);

  const loadApplications = useCallback(async (status: string, q: string) => {
    setCrmLoading(true);
    try {
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/applications?${params.toString()}`);
      const data = (await res.json()) as {
        applications?: JobApplication[];
        statusCounts?: Record<string, number>;
      };
      if (res.ok) {
        setApplications(data.applications || []);
        setStatusCounts(data.statusCounts || {});
      }
    } catch (err) {
      console.error("Failed to fetch applications:", err);
    } finally {
      setCrmLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/resumes");
        const data = (await response.json()) as { resumes?: Resume[] };
        if (active && response.ok) {
          const list = data.resumes || [];
          setResumes(list);
          if (list.length > 0) {
            setSelectedResumeId(list[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to load resumes:", err);
      } finally {
        if (active) setLoadingResumes(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== "crm") return;
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams();
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        const res = await fetch(`/api/applications?${params.toString()}`);
        const data = (await res.json()) as {
          applications?: JobApplication[];
          statusCounts?: Record<string, number>;
        };
        if (active && res.ok) {
          setApplications(data.applications || []);
          setStatusCounts(data.statusCounts || {});
        }
      } catch (err) {
        console.error("Failed to fetch applications:", err);
      } finally {
        if (active) setCrmLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeTab, statusFilter, searchQuery]);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCrmNotice("");

    if (!selectedResumeId) {
      setError("Please select a resume.");
      return;
    }

    if (!jobDescriptionText.trim()) {
      setError("Please paste the job description.");
      return;
    }

    setLoading(true);
    setMatch(null);

    try {
      const response = await fetch("/api/analysis/job-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeId: selectedResumeId,
          jobTitle,
          jobDescriptionText,
        }),
      });

      const data = (await response.json()) as { analysis?: MatchResult; error?: string };

      if (!response.ok || !data.analysis) {
        throw new Error(data.error || "Failed to compare resume with job.");
      }

      setMatch(data.analysis);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred during comparison.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMatchToCrm = async () => {
    if (!match) return;
    setSavingApp(true);
    setError("");
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: companyName.trim() || "Target Employer",
          roleTitle: jobTitle.trim() || "Target Role",
          sourceType: "USER_SUPPLIED",
          status: "SAVED",
          matchScore: Math.round(match.matchPercentage),
          resumeId: selectedResumeId || null,
          notes: `Match score: ${match.matchPercentage}%. Missing skills: ${match.missingSkills.join(", ") || "None listed"}.`,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to save to Application CRM.");
      setCrmNotice("Saved matched role to Application CRM.");
      void loadApplications(statusFilter, searchQuery);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save application.");
    } finally {
      setSavingApp(false);
    }
  };

  const handleCreateApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApp(true);
    setError("");
    setCrmNotice("");
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: newCompany,
          roleTitle: newRoleTitle,
          location: newLocation || undefined,
          salaryRange: newSalary || undefined,
          jobUrl: newJobUrl || "",
          deadline: newDeadline ? new Date(newDeadline).toISOString() : null,
          notes: newNotes || undefined,
          resumeId: selectedResumeId || null,
          sourceType: "USER_SUPPLIED",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to create application.");
      setNewCompany("");
      setNewRoleTitle("");
      setNewLocation("");
      setNewSalary("");
      setNewDeadline("");
      setNewJobUrl("");
      setNewNotes("");
      setCrmNotice("Added application to tracker.");
      void loadApplications(statusFilter, searchQuery);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create application.");
    } finally {
      setSavingApp(false);
    }
  };

  const handleStatusChange = async (appId: string, status: ApplicationStatus) => {
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        void loadApplications(statusFilter, searchQuery);
      }
    } catch (err) {
      console.error("Failed to update application status:", err);
    }
  };

  const handleDeleteApplication = async (appId: string) => {
    try {
      const res = await fetch(`/api/applications/${appId}`, { method: "DELETE" });
      if (res.ok) {
        void loadApplications(statusFilter, searchQuery);
      }
    } catch (err) {
      console.error("Failed to delete application:", err);
    }
  };

  return (
    <div className="space-y-8 text-foreground transition-colors duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Matcher &amp; Application CRM</h1>
          <p className="text-muted-foreground mt-1">
            Compare user-supplied job descriptions against your resume, then track applications through every hiring stage.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-secondary/60 p-1 border border-border self-start">
          <button
            type="button"
            onClick={() => setActiveTab("matcher")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "matcher"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Match &amp; Score
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("crm")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "crm"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Application CRM</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-sm text-destructive items-start">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {crmNotice && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 flex items-center justify-between text-xs text-emerald-500">
          <span>{crmNotice}</span>
          <button
            type="button"
            onClick={() => setActiveTab("crm")}
            className="underline font-semibold cursor-pointer"
          >
            Open Application CRM
          </button>
        </div>
      )}

      {activeTab === "matcher" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-2xl bg-card border border-border shadow-md">
              <form onSubmit={handleMatch} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Select Your Resume
                  </label>
                  {loadingResumes ? (
                    <div className="h-11 w-full bg-secondary/50 border border-border animate-pulse rounded-xl" />
                  ) : resumes.length === 0 ? (
                    <div className="h-11 border border-dashed border-border rounded-xl px-4 flex items-center justify-between text-sm text-muted-foreground">
                      <span>No resumes uploaded yet</span>
                      <a href="/dashboard/resume-upload" className="text-primary hover:underline text-xs font-semibold">
                        Upload here
                      </a>
                    </div>
                  ) : (
                    <select
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      disabled={loading}
                      className="block w-full h-11 rounded-xl border border-input bg-background/50 px-4 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
                    >
                      {resumes.map((resume) => (
                        <option key={resume.id} value={resume.id} className="bg-card text-foreground">
                          {resume.filename}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="company-name" className="block text-sm font-medium text-muted-foreground mb-1.5">
                      Company (Optional)
                    </label>
                    <input
                      id="company-name"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Acme Corp"
                      disabled={loading}
                      className="block w-full h-11 rounded-xl border border-input bg-background/50 px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="job-title" className="block text-sm font-medium text-muted-foreground mb-1.5">
                      Target Job Title
                    </label>
                    <input
                      id="job-title"
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Frontend Engineer"
                      disabled={loading}
                      className="block w-full h-11 rounded-xl border border-input bg-background/50 px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="job-desc" className="block text-sm font-medium text-muted-foreground mb-1.5">
                    User-Supplied Job Description Text
                  </label>
                  <textarea
                    id="job-desc"
                    rows={8}
                    value={jobDescriptionText}
                    onChange={(e) => setJobDescriptionText(e.target.value)}
                    placeholder="Paste the job description requirements, qualifications, and responsibilities..."
                    disabled={loading}
                    className="block w-full p-4 rounded-xl border border-input bg-background/50 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || resumes.length === 0 || !jobDescriptionText.trim()}
                  className="w-full h-11 inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing Match...</span>
                    </>
                  ) : (
                    <>
                      <GitCompare className="h-4 w-4" />
                      <span>Check Match Alignment</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {match ? (
              <div className="space-y-6">
                {match.isMock && (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-600 dark:text-amber-400">
                    <Info className="h-5 w-5 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-sm">Development Demo Mode</p>
                      <p className="leading-relaxed">
                        Simulated output returned because <code>AI_DEMO_MODE=true</code> without live keys.
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-6 rounded-2xl bg-card border border-border shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <div className="relative flex items-center justify-center w-24 h-24 rounded-full border-8 border-secondary shrink-0">
                      <span className="text-2xl font-extrabold">{match.matchPercentage}%</span>
                      <div
                        className={`absolute inset-0 rounded-full border-8 border-transparent pointer-events-none ${
                          match.matchPercentage >= 80
                            ? "border-t-emerald-500 border-r-emerald-500"
                            : match.matchPercentage >= 60
                            ? "border-t-amber-500 border-r-amber-500"
                            : "border-t-red-500"
                        }`}
                      />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">Explainable Match Score</h3>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Vocabulary and requirement coverage estimate from the supplied resume and job description.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSaveMatchToCrm}
                      disabled={savingApp}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>Save to CRM</span>
                    </button>
                    <a
                      href={`/api/analysis/resume/${match.id}/pdf`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border hover:bg-secondary text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF Report</span>
                    </a>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-card border border-border shadow-md space-y-6">
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>Matching Skills ({match.matchingSkills.length})</span>
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {match.matchingSkills.map((skill, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-semibold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <h4 className="text-sm font-bold text-red-500 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      <span>Missing Requirements ({match.missingSkills.length})</span>
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {match.missingSkills.map((skill, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <h4 className="text-sm font-bold text-primary flex items-center gap-2">
                      <PlusCircle className="h-4 w-4" />
                      <span>Recommended Keywords ({match.recommendedKeywords.length})</span>
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {match.recommendedKeywords.map((kw, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-lg text-xs font-semibold"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-card border border-border shadow-md space-y-6">
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" />
                      <span>Experience Gap Analysis</span>
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{match.experienceGap}</p>
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <h4 className="text-sm font-bold flex items-center gap-2">
                      <Award className="h-4 w-4 text-primary" />
                      <span>Tailoring Action Items</span>
                    </h4>
                    <div className="space-y-2.5">
                      {match.improvementPoints.map((point, i) => (
                        <div key={i} className="flex gap-2.5 text-xs text-muted-foreground items-start">
                          <span className="h-4 w-4 bg-primary/10 text-primary rounded-full flex items-center justify-center shrink-0 font-bold text-[9px] mt-0.5">
                            {i + 1}
                          </span>
                          <span>{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-12 rounded-2xl bg-card border border-border shadow-md text-center flex flex-col items-center justify-center min-h-[350px]">
                <GitCompare className="h-12 w-12 text-muted-foreground mb-4 opacity-55" />
                <h3 className="font-semibold text-foreground">No Match Run Yet</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-[300px] leading-relaxed">
                  Paste your user-supplied job description on the left to inspect matched requirements and gap guidance.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(statusFilter === status ? "ALL" : status)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  statusFilter === status
                    ? "bg-primary/10 border-primary text-foreground"
                    : "bg-card border-border hover:border-primary/40"
                }`}
              >
                <p className="text-[10px] font-bold tracking-wider uppercase text-muted-foreground">{status}</p>
                <p className="text-2xl font-bold font-mono mt-1">{statusCounts[status] ?? 0}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Add Application Form */}
            <form
              onSubmit={handleCreateApplication}
              className="lg:col-span-4 p-5 rounded-2xl bg-card border border-border space-y-3.5"
            >
              <h2 className="font-bold text-base">Track New Application</h2>
              <input
                type="text"
                required
                placeholder="Company name *"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
              />
              <input
                type="text"
                required
                placeholder="Role title *"
                value={newRoleTitle}
                onChange={(e) => setNewRoleTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Location"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                />
                <input
                  type="text"
                  placeholder="Compensation"
                  value={newSalary}
                  onChange={(e) => setNewSalary(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  aria-label="Application deadline"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                />
                <input
                  type="url"
                  placeholder="https://job-url"
                  value={newJobUrl}
                  onChange={(e) => setNewJobUrl(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Interview notes, recruiter contact, prep reminders..."
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-y"
              />
              <button
                type="submit"
                disabled={savingApp}
                className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingApp ? "Saving..." : "Add to Application Tracker"}
              </button>
            </form>

            {/* Pipeline List */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search company, role, or location..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-card text-sm"
                  />
                </div>
                {statusFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter("ALL")}
                    className="px-3 h-10 rounded-xl border border-border text-xs font-medium hover:bg-secondary cursor-pointer"
                  >
                    Clear Filter ({statusFilter})
                  </button>
                )}
              </div>

              {crmLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-24 bg-secondary/50 animate-pulse rounded-2xl" />
                  ))}
                </div>
              ) : applications.length === 0 ? (
                <div className="p-10 rounded-2xl bg-card border border-dashed border-border text-center text-sm text-muted-foreground">
                  No tracked job applications match the current filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="p-4 rounded-2xl bg-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm truncate">{app.roleTitle}</h3>
                          <span className="text-xs text-muted-foreground">at {app.company}</span>
                          {app.matchScore !== null && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-bold font-mono">
                              {app.matchScore}% match
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          {app.location && <span>{app.location}</span>}
                          {app.salaryRange && <span>{app.salaryRange}</span>}
                          {app.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Due {new Date(app.deadline).toLocaleDateString()}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px]">
                            {app.sourceType === "USER_SUPPLIED" ? "User Supplied" : "External"}
                          </span>
                        </div>
                        {app.notes && (
                          <p className="text-xs text-muted-foreground line-clamp-2 pt-1">{app.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Status for ${app.roleTitle}`}
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(app.id, e.target.value as ApplicationStatus)
                          }
                          className="h-9 px-2.5 rounded-lg border border-input bg-background text-xs font-semibold"
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteApplication(app.id)}
                          aria-label={`Delete ${app.roleTitle}`}
                          className="p-2 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/30 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
