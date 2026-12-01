export const APPLICATION_STATUS_ORDER = [
  "SAVED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export type CanonicalApplicationStatus = (typeof APPLICATION_STATUS_ORDER)[number];

export interface PipelineStageDefinition {
  status: CanonicalApplicationStatus;
  label: string;
  funnelGroup: "saved" | "submitted" | "screening" | "interview" | "offer" | "hired" | "closed";
  color: string;
}

export const PIPELINE_STAGE_META: Record<CanonicalApplicationStatus, PipelineStageDefinition> = {
  SAVED: { status: "SAVED", label: "Saved Opportunities", funnelGroup: "saved", color: "#64748b" },
  APPLIED: { status: "APPLIED", label: "Applied", funnelGroup: "submitted", color: "#06b6d4" },
  ASSESSMENT: {
    status: "ASSESSMENT",
    label: "Screening / Assessment",
    funnelGroup: "screening",
    color: "#14b8a6",
  },
  INTERVIEW: { status: "INTERVIEW", label: "Interview", funnelGroup: "interview", color: "#f59e0b" },
  OFFER: { status: "OFFER", label: "Offer", funnelGroup: "offer", color: "#10b981" },
  HIRED: { status: "HIRED", label: "Hired", funnelGroup: "hired", color: "#059669" },
  REJECTED: { status: "REJECTED", label: "Rejected", funnelGroup: "closed", color: "#f43f5e" },
  WITHDRAWN: { status: "WITHDRAWN", label: "Withdrawn", funnelGroup: "closed", color: "#94a3b8" },
};

export type AllowedRangeDays = 7 | 30 | 90 | "all";
export type TrendGranularity = "daily" | "weekly" | "monthly";

export interface ParsedAnalyticsQuery {
  rangeDays: AllowedRangeDays;
  windowStart: Date | null;
  windowEnd: Date | null;
  granularity: TrendGranularity;
  statusFilter: CanonicalApplicationStatus | null;
  page: number;
  pageSize: number;
}

export function parseDateRangeDays(raw: string | null | undefined): 7 | 30 | 90 {
  if (raw === "7") return 7;
  if (raw === "90") return 90;
  return 30;
}

export function getWindowStartUtc(days: 7 | 30 | 90, referenceDate = new Date()): Date {
  const safeRef = Number.isNaN(referenceDate.getTime()) ? new Date() : referenceDate;
  const start = new Date(
    Date.UTC(safeRef.getUTCFullYear(), safeRef.getUTCMonth(), safeRef.getUTCDate())
  );
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

export function parseAnalyticsQuery(
  searchParams: URLSearchParams,
  referenceDate = new Date()
): { ok: true; value: ParsedAnalyticsQuery } | { ok: false; error: string } {
  const rawDays = searchParams.get("days");
  const rawFrom = searchParams.get("from");
  const rawTo = searchParams.get("to");
  const rawGranularity = searchParams.get("granularity") || "daily";
  const rawStatus = searchParams.get("status")?.trim().toUpperCase() || "";
  const rawPage = searchParams.get("page") || "1";
  const rawPageSize = searchParams.get("pageSize") || "10";

  if (!["daily", "weekly", "monthly"].includes(rawGranularity)) {
    return { ok: false, error: "Invalid granularity. Expected daily, weekly, or monthly." };
  }

  let statusFilter: CanonicalApplicationStatus | null = null;
  if (rawStatus && rawStatus !== "ALL") {
    if (!(APPLICATION_STATUS_ORDER as readonly string[]).includes(rawStatus)) {
      return { ok: false, error: `Unsupported application status filter: ${rawStatus}` };
    }
    statusFilter = rawStatus as CanonicalApplicationStatus;
  }

  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (!Number.isInteger(page) || page < 1 || page > 500) {
    return { ok: false, error: "Invalid page number." };
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return { ok: false, error: "Invalid pageSize (must be between 1 and 50)." };
  }

  let rangeDays: AllowedRangeDays = 30;
  let windowStart: Date | null = null;
  let windowEnd: Date | null = null;

  if (rawFrom || rawTo) {
    if (rawFrom) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawFrom)) {
        return { ok: false, error: "Invalid 'from' date. Use YYYY-MM-DD format." };
      }
      const d = new Date(`${rawFrom}T00:00:00.000Z`);
      if (Number.isNaN(d.getTime())) {
        return { ok: false, error: "Invalid 'from' calendar date." };
      }
      windowStart = d;
    }
    if (rawTo) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawTo)) {
        return { ok: false, error: "Invalid 'to' date. Use YYYY-MM-DD format." };
      }
      const d = new Date(`${rawTo}T23:59:59.999Z`);
      if (Number.isNaN(d.getTime())) {
        return { ok: false, error: "Invalid 'to' calendar date." };
      }
      windowEnd = d;
    }
    if (windowStart && windowEnd && windowStart > windowEnd) {
      return { ok: false, error: "'from' date cannot be after 'to' date." };
    }
    rangeDays = "all";
  } else if (rawDays === "all") {
    rangeDays = "all";
  } else if (rawDays && !["7", "30", "90"].includes(rawDays)) {
    return { ok: false, error: "Invalid 'days' filter. Expected 7, 30, 90, or all." };
  } else {
    const parsedDays = parseDateRangeDays(rawDays);
    rangeDays = parsedDays;
    windowStart = getWindowStartUtc(parsedDays, referenceDate);
  }

  return {
    ok: true,
    value: {
      rangeDays,
      windowStart,
      windowEnd,
      granularity: rawGranularity as TrendGranularity,
      statusFilter,
      page,
      pageSize,
    },
  };
}

export function formatUtcDayKey(value: Date | string): string | null {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function formatTimeBucketKey(
  value: Date | string,
  granularity: TrendGranularity = "daily"
): string | null {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  if (granularity === "monthly") {
    return d.toISOString().slice(0, 7);
  }
  if (granularity === "weekly") {
    // UTC ISO week start (Monday YYYY-MM-DD) for unambiguous chronological sorting
    const utcDay = d.getUTCDay();
    const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday));
    return monday.toISOString().slice(0, 10);
  }
  return d.toISOString().slice(0, 10);
}

export function buildApplicationStatusSeries(
  groupedCounts: Array<{ status: string; count: number }>
): Array<{
  status: CanonicalApplicationStatus;
  label: string;
  count: number;
  percentage: number;
  color: string;
}> {
  const map = new Map<string, number>();
  for (const status of APPLICATION_STATUS_ORDER) {
    map.set(status, 0);
  }
  let total = 0;
  for (const row of groupedCounts) {
    const key = row.status.toUpperCase();
    const normalized = Math.max(0, Math.round(row.count));
    if (map.has(key)) {
      map.set(key, (map.get(key) ?? 0) + normalized);
      total += normalized;
    }
  }
  return APPLICATION_STATUS_ORDER.map((status) => {
    const count = map.get(status) ?? 0;
    const meta = PIPELINE_STAGE_META[status];
    return {
      status,
      label: meta.label,
      count,
      percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
      color: meta.color,
    };
  });
}

export function buildAnalysisScoreSeries(
  analyses: Array<{
    createdAt: Date | string;
    type: string;
    score: number | null;
    matchPercentage: number | null;
  }>,
  windowStart: Date | null,
  windowEnd: Date | null = null
): Array<{ date: string; score: number; type: string }> {
  return analyses
    .filter((item) => {
      const d = item.createdAt instanceof Date ? item.createdAt : new Date(item.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      if (windowStart && d < windowStart) return false;
      if (windowEnd && d > windowEnd) return false;
      return true;
    })
    .map((item) => {
      const date = formatUtcDayKey(item.createdAt) ?? "";
      const rawScore = item.type === "JOB_MATCH" ? item.matchPercentage ?? item.score : item.score;
      const bounded = Math.min(100, Math.max(0, Math.round(Number(rawScore ?? 0))));
      return {
        date,
        score: bounded,
        type: item.type === "JOB_MATCH" ? "Job Match" : "Resume ATS",
      };
    })
    .filter((pt) => pt.date.length === 10)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function buildApplicationsOverTimeSeries(
  applications: Array<{ createdAt: Date | string }>,
  windowStart: Date | null,
  granularity: TrendGranularity = "daily",
  windowEnd: Date | null = null
): Array<{ date: string; count: number }> {
  const counts = new Map<string, number>();
  for (const app of applications) {
    const d = app.createdAt instanceof Date ? app.createdAt : new Date(app.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    if (windowStart && d < windowStart) continue;
    if (windowEnd && d > windowEnd) continue;
    const key = formatTimeBucketKey(d, granularity);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));
}

export interface ConversionMetric {
  id: string;
  label: string;
  formula: string;
  numerator: number;
  denominator: number;
  rate: number | null;
}

function safeRate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function calculatePipelineConversions(
  statusCounts: Record<string, number>
): ConversionMetric[] {
  const applied = statusCounts.APPLIED ?? 0;
  const assessment = statusCounts.ASSESSMENT ?? 0;
  const interview = statusCounts.INTERVIEW ?? 0;
  const offer = statusCounts.OFFER ?? 0;
  const hired = statusCounts.HIRED ?? 0;
  const rejected = statusCounts.REJECTED ?? 0;
  const withdrawn = statusCounts.WITHDRAWN ?? 0;

  const submittedPool = applied + assessment + interview + offer + hired + rejected + withdrawn;
  const screeningPlus = assessment + interview + offer + hired;
  const interviewPlus = interview + offer + hired;
  const offerPlus = offer + hired;

  return [
    {
      id: "submitted_to_screening",
      label: "Submitted -> Screening / Assessment",
      formula: "(Assessment + Interview + Offer + Hired) / Total Submitted Applications",
      numerator: screeningPlus,
      denominator: submittedPool,
      rate: safeRate(screeningPlus, submittedPool),
    },
    {
      id: "submitted_to_interview",
      label: "Submitted -> Interview",
      formula: "(Interview + Offer + Hired) / Total Submitted Applications",
      numerator: interviewPlus,
      denominator: submittedPool,
      rate: safeRate(interviewPlus, submittedPool),
    },
    {
      id: "interview_to_offer",
      label: "Interview -> Offer",
      formula: "(Offer + Hired) / Total Reaching Interview",
      numerator: offerPlus,
      denominator: interviewPlus,
      rate: safeRate(offerPlus, interviewPlus),
    },
    {
      id: "offer_to_hired",
      label: "Offer -> Hired",
      formula: "Hired / Total Receiving Offer",
      numerator: hired,
      denominator: offerPlus,
      rate: safeRate(hired, offerPlus),
    },
  ];
}

export function calculateRoadmapCompletion(
  milestones: Array<{ isCompleted: boolean }>
): { completed: number; total: number; percentage: number } {
  const total = milestones.length;
  if (total === 0) {
    return { completed: 0, total: 0, percentage: 0 };
  }
  const completed = milestones.filter((m) => m.isCompleted).length;
  return {
    completed,
    total,
    percentage: Math.round((completed / total) * 100),
  };
}

export interface CareerReadinessResult {
  score: number | null;
  componentsUsed: Array<{ label: string; value: number; weight: number }>;
  formula: string;
}

/**
 * Computes a documented Career Readiness Index only from verified present user dimensions.
 * Returns null if no real assessment, resume analysis, skill coverage, or roadmap progress exists.
 */
export function calculateCareerReadinessIndex(params: {
  resumeAtsAvg: number | null;
  interviewRubricAvg: number | null;
  skillCoveragePct: number | null;
  roadmapCompletionPct: number | null;
}): CareerReadinessResult {
  const weighted: Array<{ label: string; value: number; weight: number }> = [];

  if (params.resumeAtsAvg !== null) {
    weighted.push({ label: "Resume ATS Avg", value: params.resumeAtsAvg, weight: 0.35 });
  }
  if (params.skillCoveragePct !== null) {
    weighted.push({ label: "Role Skill Coverage", value: params.skillCoveragePct, weight: 0.3 });
  }
  if (params.interviewRubricAvg !== null) {
    weighted.push({ label: "Interview Rubric Avg", value: params.interviewRubricAvg, weight: 0.25 });
  }
  if (params.roadmapCompletionPct !== null) {
    weighted.push({ label: "Roadmap Completion", value: params.roadmapCompletionPct, weight: 0.1 });
  }

  const formula =
    "Normalized weighted sum across available verified signals (35% Resume ATS, 30% Skill Benchmark Coverage, 25% Interview Rubric Avg, 10% Roadmap Milestones)";

  if (weighted.length === 0) {
    return { score: null, componentsUsed: [], formula };
  }

  const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
  const rawScore = weighted.reduce((acc, item) => acc + item.value * (item.weight / totalWeight), 0);

  return {
    score: Math.min(100, Math.max(0, Math.round(rawScore))),
    componentsUsed: weighted,
    formula,
  };
}

/**
 * Sanitizes CSV cell values against spreadsheet formula injection and applies RFC 4180 quoting.
 */
export function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvDocument(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return [headerLine, ...bodyLines].join("\r\n");
}
