import { z } from "zod";

export const ALLOWED_DASHBOARD_ROUTES = [
  "/dashboard",
  "/dashboard/resume-upload",
  "/dashboard/resume-analyzer",
  "/dashboard/resume-builder",
  "/dashboard/job-matcher",
  "/dashboard/cover-letter",
  "/dashboard/interview-coach",
  "/dashboard/github-analyzer",
  "/dashboard/skill-assessment",
  "/dashboard/career-roadmap",
  "/dashboard/ml-insights",
  "/dashboard/history",
  "/dashboard/reports",
  "/dashboard/settings",
] as const;

export const assistantToolSchema = z.discriminatedUnion("tool", [
  z.object({
    tool: z.literal("list_user_resumes"),
  }),
  z.object({
    tool: z.literal("analyze_saved_resume"),
    resumeId: z.string().trim().min(1),
  }),
  z.object({
    tool: z.literal("list_github_scans"),
  }),
  z.object({
    tool: z.literal("review_github_scan"),
    scanId: z.string().trim().min(1),
  }),
  z.object({
    tool: z.literal("get_latest_ml_experiment"),
  }),
  z.object({
    tool: z.literal("open_dashboard_route"),
    route: z.enum(ALLOWED_DASHBOARD_ROUTES),
  }),
]);

export type AssistantToolInput = z.infer<typeof assistantToolSchema>;
