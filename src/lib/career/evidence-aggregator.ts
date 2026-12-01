import { prisma } from "@/lib/db";
import {
  extractNormalizedSkillsFromText,
  getCanonicalSkillBySlug,
  normalizeSkillName,
  resolveRoleTemplateSpec,
  type RoleRequirementSpec,
  type SkillCategory,
  type VerifiedResourceLink,
} from "./skill-catalog";
import {
  evaluateSkillGaps,
  type SkillEvidenceInput,
  type SkillGapAnalysisReport,
} from "./scoring-engine";

export interface DataSourceAttribution {
  kind:
    | "CAREER_PROFILE"
    | "ASSESSMENT"
    | "GITHUB_SCAN"
    | "PROJECT_EVIDENCE"
    | "RESUME"
    | "DOCUMENT_EXTRACTION"
    | "JOB_DESCRIPTION";
  id?: string;
  label: string;
  itemCount?: number;
}

export async function collectCareerEvidenceForUser(params: {
  userId: string;
  explicitResumeIds?: string[];
  explicitDocumentIds?: string[];
  includeAllVerifiedAssessments?: boolean;
}) {
  const [
    user,
    profile,
    persistedEvidence,
    completedAssessments,
    scans,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: params.userId },
      select: { id: true, name: true, targetRole: true },
    }),
    prisma.careerProfile.findUnique({
      where: { userId: params.userId },
    }),
    prisma.skillEvidence.findMany({
      where: { userId: params.userId },
    }),
    prisma.skillAssessmentSession.findMany({
      where: { userId: params.userId, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      take: 100,
    }),
    prisma.repositoryScan.findMany({
      where: { userId: params.userId, status: "COMPLETED" },
      select: {
        id: true,
        owner: true,
        repo: true,
        primaryLanguage: true,
        languages: true,
        skillEvidence: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  const approvedResumeIds = Array.isArray(params.explicitResumeIds)
    ? params.explicitResumeIds
    : Array.isArray(profile?.approvedResumeIds)
    ? (profile!.approvedResumeIds as unknown[]).map(String)
    : [];

  const approvedDocumentIds = Array.isArray(params.explicitDocumentIds)
    ? params.explicitDocumentIds
    : Array.isArray(profile?.approvedDocumentIds)
    ? (profile!.approvedDocumentIds as unknown[]).map(String)
    : [];

  const [approvedResumes, approvedDocs] = await Promise.all([
    approvedResumeIds.length > 0
      ? prisma.resume.findMany({
          where: { userId: params.userId, id: { in: approvedResumeIds } },
          select: { id: true, title: true, fileName: true, text: true, updatedAt: true },
        })
      : Promise.resolve([]),
    approvedDocumentIds.length > 0
      ? prisma.documentRecord.findMany({
          where: {
            userId: params.userId,
            id: { in: approvedDocumentIds },
            status: { in: ["NEEDS_REVIEW", "COMPLETED"] },
          },
          include: {
            extractions: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { fields: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const evidences: SkillEvidenceInput[] = [];
  const dataSources: DataSourceAttribution[] = [];

  // 1. Career Profile self-reported skills + declared projects
  if (profile) {
    const rawSkills = Array.isArray(profile.technicalSkills)
      ? (profile.technicalSkills as Array<{ name?: string; selfProficiency?: number }>)
      : [];
    const rawProjects = Array.isArray(profile.projectsEvidence)
      ? (profile.projectsEvidence as Array<{ title?: string; skills?: string[] }>)
      : [];

    dataSources.push({
      kind: "CAREER_PROFILE",
      id: profile.id,
      label: `Career Profile (${rawSkills.length} declared skills, ${rawProjects.length} projects)`,
      itemCount: rawSkills.length,
    });

    for (const item of rawSkills) {
      if (!item?.name) continue;
      const norm = normalizeSkillName(item.name);
      evidences.push({
        skillSlug: norm.slug,
        canonicalName: norm.canonicalName,
        category: norm.category,
        evidenceType: "SELF_REPORTED",
        proficiencyLevel: Math.max(1, Math.min(5, Number(item.selfProficiency || 2))),
        sourceLabel: "Career Profile (self-reported)",
        sourceId: profile.id,
        verifiedAt: profile.updatedAt,
      });
    }

    for (const proj of rawProjects) {
      if (!proj?.title || !Array.isArray(proj.skills)) continue;
      for (const s of proj.skills) {
        const norm = normalizeSkillName(String(s));
        evidences.push({
          skillSlug: norm.slug,
          canonicalName: norm.canonicalName,
          category: norm.category,
          evidenceType: "PROJECT_VERIFIED",
          proficiencyLevel: 3,
          sourceLabel: `Project: ${proj.title}`,
          sourceId: profile.id,
          verifiedAt: profile.updatedAt,
        });
      }
    }
  }

  // 2. Persisted SkillEvidence rows
  for (const row of persistedEvidence) {
    if (row.proficiencyLevel <= 0) continue;
    const spec = getCanonicalSkillBySlug(row.skillSlug);
    const srcRef = (row.sourceRef as { label?: string; id?: string } | null) || {};
    evidences.push({
      skillSlug: row.skillSlug,
      canonicalName: row.canonicalName,
      category: spec?.category,
      evidenceType: row.evidenceType as SkillEvidenceInput["evidenceType"],
      proficiencyLevel: row.proficiencyLevel,
      confidence: row.confidence,
      sourceLabel: srcRef.label || `${row.evidenceType} evidence`,
      sourceId: srcRef.id,
      verifiedAt: row.verifiedAt,
      staleAfterDays: row.staleAfterDays,
    });
  }

  // 3. Completed SkillAssessmentSession results
  if (completedAssessments.length > 0) {
    dataSources.push({
      kind: "ASSESSMENT",
      label: `${completedAssessments.length} Completed Skill Assessment(s)`,
      itemCount: completedAssessments.length,
    });

    for (const sess of completedAssessments) {
      if (!sess.derivedProficiency) continue;
      const norm = normalizeSkillName(sess.skillSlug);
      evidences.push({
        skillSlug: norm.slug,
        canonicalName: norm.canonicalName,
        category: norm.category,
        evidenceType: sess.assessmentMode === "PROJECT_EVIDENCE" ? "PROJECT_VERIFIED" : "ASSESSED",
        proficiencyLevel: sess.derivedProficiency,
        sourceLabel: `Assessment (${sess.scorePct ?? 0}%)`,
        sourceId: sess.id,
        verifiedAt: sess.completedAt ?? sess.updatedAt,
      });
    }
  }

  // 4. Verified GitHub Repository Scans
  if (scans.length > 0) {
    dataSources.push({
      kind: "GITHUB_SCAN",
      label: `${scans.length} GitHub Repository Scan(s)`,
      itemCount: scans.length,
    });

    for (const scan of scans) {
      if (scan.primaryLanguage) {
        const norm = normalizeSkillName(scan.primaryLanguage);
        evidences.push({
          skillSlug: norm.slug,
          canonicalName: norm.canonicalName,
          category: norm.category,
          evidenceType: "GITHUB_VERIFIED",
          proficiencyLevel: 3,
          sourceLabel: `GitHub: ${scan.owner}/${scan.repo}`,
          sourceId: scan.id,
          verifiedAt: scan.createdAt,
        });
      }
      const evArr = Array.isArray(scan.skillEvidence)
        ? (scan.skillEvidence as Array<{ skill?: string }>)
        : [];
      for (const item of evArr) {
        if (!item?.skill) continue;
        const norm = normalizeSkillName(item.skill);
        evidences.push({
          skillSlug: norm.slug,
          canonicalName: norm.canonicalName,
          category: norm.category,
          evidenceType: "GITHUB_VERIFIED",
          proficiencyLevel: 3,
          sourceLabel: `GitHub: ${scan.owner}/${scan.repo}`,
          sourceId: scan.id,
          verifiedAt: scan.createdAt,
        });
      }
    }
  }

  // 5. Explicitly approved Resumes ONLY (never silently infer from unapproved files)
  for (const resume of approvedResumes) {
    const extracted = extractNormalizedSkillsFromText(resume.text);
    dataSources.push({
      kind: "RESUME",
      id: resume.id,
      label: `Approved Resume: ${resume.fileName || resume.title}`,
      itemCount: extracted.length,
    });
    for (const item of extracted) {
      evidences.push({
        skillSlug: item.slug,
        canonicalName: item.canonicalName,
        category: item.category,
        evidenceType: "RESUME_APPROVED",
        proficiencyLevel: 2,
        sourceLabel: `Approved Resume: ${resume.fileName || resume.title}`,
        sourceId: resume.id,
        verifiedAt: resume.updatedAt,
      });
    }
  }

  // 6. Explicitly approved Document Assistant Extraction records ONLY
  for (const doc of approvedDocs) {
    const extraction = doc.extractions[0];
    if (!extraction) continue;
    const skillsField = extraction.fields.find(
      (f) => f.reviewStatus !== "REJECTED" && f.fieldKey === "skills"
    );
    const val = skillsField?.editedValue ?? skillsField?.extractedValue;
    const skillStrings = Array.isArray(val)
      ? val.map(String)
      : typeof val === "string"
      ? val.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    dataSources.push({
      kind: "DOCUMENT_EXTRACTION",
      id: doc.id,
      label: `Approved Document: ${doc.originalFileName}`,
      itemCount: skillStrings.length,
    });

    for (const rawSkill of skillStrings) {
      const norm = normalizeSkillName(rawSkill);
      evidences.push({
        skillSlug: norm.slug,
        canonicalName: norm.canonicalName,
        category: norm.category,
        evidenceType: "DOCUMENT_APPROVED",
        proficiencyLevel: 2,
        sourceLabel: `Approved Document: ${doc.originalFileName}`,
        sourceId: doc.id,
        verifiedAt: extraction.updatedAt,
      });
    }
  }

  return {
    user,
    profile,
    evidences,
    dataSources,
    approvedResumes,
    approvedDocs,
    assessments: completedAssessments,
    scans,
  };
}

export async function runFullSkillGapAnalysisForUser(params: {
  userId: string;
  targetRoleOverride?: string | null;
  jobDescriptionText?: string | null;
  jobDescriptionId?: string | null;
  customSkillNames?: string[];
  explicitResumeIds?: string[];
  explicitDocumentIds?: string[];
}): Promise<{
  report: SkillGapAnalysisReport;
  dataSources: DataSourceAttribution[];
  roleTemplateSlug: string;
  profileTargetRole: string | null;
  weeklyHoursAvailable: number;
}> {
  const ctx = await collectCareerEvidenceForUser({
    userId: params.userId,
    explicitResumeIds: params.explicitResumeIds,
    explicitDocumentIds: params.explicitDocumentIds,
  });

  let jdText = params.jobDescriptionText?.trim() || "";
  let jdTitle = "";
  if (params.jobDescriptionId) {
    const jd = await prisma.jobDescription.findFirst({
      where: { id: params.jobDescriptionId, userId: params.userId },
      select: { id: true, title: true, text: true },
    });
    if (jd) {
      jdText = jd.text;
      jdTitle = jd.title || "";
      ctx.dataSources.push({
        kind: "JOB_DESCRIPTION",
        id: jd.id,
        label: `Job Description: ${jd.title || jd.id}`,
      });
    }
  } else if (jdText.length > 0) {
    ctx.dataSources.push({
      kind: "JOB_DESCRIPTION",
      label: "Supplied Job Description Text",
    });
  }

  const targetRole =
    params.targetRoleOverride?.trim() ||
    jdTitle ||
    ctx.profile?.targetRole?.trim() ||
    ctx.user?.targetRole?.trim() ||
    "Full Stack Developer";

  const roleTemplate = resolveRoleTemplateSpec(targetRole, params.customSkillNames);
  const reqMap = new Map<
    string,
    RoleRequirementSpec & {
      canonicalName: string;
      category: SkillCategory;
      prerequisiteSlugs: string[];
      resources: VerifiedResourceLink[];
    }
  >();

  for (const r of roleTemplate.requirements) {
    const spec = getCanonicalSkillBySlug(r.skillSlug);
    const norm = spec
      ? {
          slug: spec.slug,
          canonicalName: spec.canonicalName,
          category: spec.category,
          prerequisiteSlugs: spec.prerequisiteSlugs,
          resources: spec.resources,
        }
      : normalizeSkillName(r.skillSlug);
    reqMap.set(norm.slug, {
      ...r,
      canonicalName: norm.canonicalName,
      category: norm.category,
      prerequisiteSlugs: norm.prerequisiteSlugs,
      resources: norm.resources,
    });
  }

  // Merge skills extracted from optional Job Description cleanly (separating JD extras as REQUIRED/PREFERRED)
  if (jdText.length >= 20) {
    const jdExtracted = extractNormalizedSkillsFromText(jdText);
    let nextOrder = reqMap.size + 1;
    for (const item of jdExtracted) {
      if (!reqMap.has(item.slug)) {
        const spec = getCanonicalSkillBySlug(item.slug);
        reqMap.set(item.slug, {
          skillSlug: item.slug,
          importance: "PREFERRED",
          importanceWeight: 0.75,
          targetProficiency: 3,
          recommendedOrder: nextOrder++,
          rationale: "Mentioned in provided job description.",
          canonicalName: item.canonicalName,
          category: item.category,
          prerequisiteSlugs: spec?.prerequisiteSlugs ?? [],
          resources: spec?.resources ?? [],
        });
      }
    }
  }

  const defaultStaleDays = Math.max(
    30,
    Number(process.env.CAREER_EVIDENCE_STALE_DAYS || 180)
  );

  const report = evaluateSkillGaps({
    targetRole: roleTemplate.title,
    requirements: Array.from(reqMap.values()),
    evidences: ctx.evidences,
    careerGoalsText: ctx.profile?.careerGoals ?? null,
    defaultStaleDays,
  });

  return {
    report,
    dataSources: ctx.dataSources,
    roleTemplateSlug: roleTemplate.slug,
    profileTargetRole: ctx.profile?.targetRole ?? null,
    weeklyHoursAvailable: ctx.profile?.weeklyHoursAvailable ?? 8,
  };
}
