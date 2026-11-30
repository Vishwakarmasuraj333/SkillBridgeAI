export const APPLICATION_STATUS_ORDER = [
  "SAVED",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
] as const;

export type AllowedRangeDays = 7 | 30 | 90;

export function parseDateRangeDays(raw: string | null | undefined): AllowedRangeDays {
  if (raw === "7") return 7;
  if (raw === "90") return 90;
  return 30;
}

export function getWindowStartUtc(days: AllowedRangeDays, referenceDate = new Date()): Date {
  const safeRef = Number.isNaN(referenceDate.getTime()) ? new Date() : referenceDate;
  const start = new Date(
    Date.UTC(safeRef.getUTCFullYear(), safeRef.getUTCMonth(), safeRef.getUTCDate())
  );
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

export function formatUtcDayKey(value: Date | string): string | null {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function buildApplicationStatusSeries(
  groupedCounts: Array<{ status: string; count: number }>
): Array<{ status: string; count: number }> {
  const map = new Map<string, number>();
  for (const status of APPLICATION_STATUS_ORDER) {
    map.set(status, 0);
  }
  for (const row of groupedCounts) {
    const key = row.status.toUpperCase();
    map.set(key, (map.get(key) ?? 0) + Math.max(0, Math.round(row.count)));
  }
  return APPLICATION_STATUS_ORDER.map((status) => ({
    status,
    count: map.get(status) ?? 0,
  }));
}

export function buildAnalysisScoreSeries(
  analyses: Array<{
    createdAt: Date | string;
    type: string;
    score: number | null;
    matchPercentage: number | null;
  }>,
  windowStart: Date
): Array<{ date: string; score: number; type: string }> {
  return analyses
    .filter((item) => {
      const d = item.createdAt instanceof Date ? item.createdAt : new Date(item.createdAt);
      return !Number.isNaN(d.getTime()) && d >= windowStart;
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
  windowStart: Date
): Array<{ date: string; count: number }> {
  const counts = new Map<string, number>();
  for (const app of applications) {
    const d = app.createdAt instanceof Date ? app.createdAt : new Date(app.createdAt);
    if (Number.isNaN(d.getTime()) || d < windowStart) continue;
    const key = formatUtcDayKey(d);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));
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
