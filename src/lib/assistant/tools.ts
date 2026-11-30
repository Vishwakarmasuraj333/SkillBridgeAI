import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { evaluateDeterministicAtsRubric } from "@/lib/ats/rubric";
import { fetchMlService } from "@/lib/ml-client";
import {
  ALLOWED_DASHBOARD_ROUTES,
  assistantToolSchema,
  type AssistantToolInput,
} from "./tool-schema";

export { ALLOWED_DASHBOARD_ROUTES, assistantToolSchema, type AssistantToolInput };

export interface AssistantToolOutput {
  tool: string;
  summary: string;
  data: unknown;
  dashboardLink?: string;
}

export async function executeSkillBridgeTool(
  userId: string,
  input: AssistantToolInput
): Promise<AssistantToolOutput> {
  switch (input.tool) {
    case "list_user_resumes": {
      const resumes = await prisma.resume.findMany({
        where: { userId },
        select: { id: true, title: true, fileName: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      return {
        tool: input.tool,
        summary: `Found ${resumes.length} saved resume(s) in your account.`,
        data: resumes,
        dashboardLink: "/dashboard/resume-upload",
      };
    }

    case "analyze_saved_resume": {
      const resume = await prisma.resume.findFirst({
        where: { id: input.resumeId, userId },
      });
      if (!resume) {
        throw new Error("Resume not found or access denied.");
      }
      const rubric = evaluateDeterministicAtsRubric(resume.text);
      return {
        tool: input.tool,
        summary: `Deterministic ATS rubric for "${resume.title}": ${rubric.totalScore}/100 (${rubric.wordCount} words).`,
        data: {
          resumeId: resume.id,
          title: resume.title,
          rubric,
          resumeExcerpt: resume.text.slice(0, 2500),
        },
        dashboardLink: "/dashboard/resume-analyzer",
      };
    }

    case "list_github_scans": {
      const scans = await prisma.repositoryScan.findMany({
        where: { userId },
        select: {
          id: true,
          owner: true,
          repo: true,
          overallScore: true,
          primaryLanguage: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      return {
        tool: input.tool,
        summary: `Found ${scans.length} saved GitHub repository scan(s).`,
        data: scans,
        dashboardLink: "/dashboard/github-analyzer",
      };
    }

    case "review_github_scan": {
      const scan = await prisma.repositoryScan.findFirst({
        where: { id: input.scanId, userId },
        include: {
          findings: {
            take: 15,
            orderBy: { severity: "asc" },
          },
        },
      });
      if (!scan) {
        throw new Error("GitHub scan not found or access denied.");
      }
      return {
        tool: input.tool,
        summary: `GitHub scan for ${scan.owner}/${scan.repo}: overall rubric ${scan.overallScore}/100 with ${scan.findings.length} finding(s).`,
        data: {
          repo: `${scan.owner}/${scan.repo}`,
          overallScore: scan.overallScore,
          categoryScores: scan.categoryScores,
          summary: scan.summary,
          findings: scan.findings.map((f) => ({
            severity: f.severity,
            category: f.category,
            title: f.title,
            filePath: f.filePath,
            remediation: f.remediation,
          })),
        },
        dashboardLink: `/dashboard/github-analyzer/${scan.id}`,
      };
    }

    case "get_latest_ml_experiment": {
      const live = await fetchMlService<Record<string, unknown>>("/experiments/latest");
      if (live.ok) {
        return {
          tool: input.tool,
          summary: "Loaded live ML experiment metadata from FastAPI ML service.",
          data: live.data,
          dashboardLink: "/dashboard/ml-insights",
        };
      }
      const metadataPath = path.join(
        process.cwd(),
        "ml-service",
        "artifacts",
        "job_risk_metadata_v1.json"
      );
      const raw = await fs.readFile(metadataPath, "utf-8");
      return {
        tool: input.tool,
        summary: "Loaded ML experiment evaluation manifest from ml-service/artifacts.",
        data: JSON.parse(raw),
        dashboardLink: "/dashboard/ml-insights",
      };
    }

    case "open_dashboard_route": {
      return {
        tool: input.tool,
        summary: `Prepared navigation link to ${input.route}.`,
        data: { route: input.route },
        dashboardLink: input.route,
      };
    }
  }
}
