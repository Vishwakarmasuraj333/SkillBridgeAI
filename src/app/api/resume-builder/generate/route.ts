export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AIConfigurationError, generateJSONWithAI, parseJSONSafely } from "@/lib/ai";
import { normalizeResumeData } from "@/lib/resume-normalizer";

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { resumeId } = await req.json();
    if (!resumeId) {
      return NextResponse.json({ error: "Resume ID is required." }, { status: 400 });
    }

    const resume = await prisma.resume.findFirst({
      where: { id: resumeId, userId: user.id },
    });

    if (!resume) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    const systemInstruction = `You are a professional ATS-friendly resume writer and analyzer.
Convert the provided raw resume text into a professional ATS-friendly structured resume JSON.
Improve wording, grammar, clarity, and impact. Do not invent fake companies or fake degrees.
You may improve bullet points professionally using available information. Keep it truthful.
You MUST return a valid JSON object matching this schema exactly:
{
  "personalInfo": {
    "fullName": "",
    "jobTitle": "",
    "email": "",
    "phone": "",
    "location": "",
    "linkedin": "",
    "github": "",
    "portfolio": ""
  },
  "summary": "",
  "skills": {
    "frontend": [],
    "backend": [],
    "database": [],
    "tools": [],
    "other": []
  },
  "experience": [
    {
      "role": "",
      "company": "",
      "location": "",
      "startDate": "",
      "endDate": "",
      "bullets": []
    }
  ],
  "projects": [
    {
      "name": "",
      "techStack": [],
      "description": "",
      "bullets": []
    }
  ],
  "education": [
    {
      "degree": "",
      "institution": "",
      "year": "",
      "score": ""
    }
  ],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "year": ""
    }
  ],
  "achievements": [],
  "languages": [],
  "keywords": []
}`;

    const { text, isMock, model, provider } = await generateJSONWithAI(resume.text, systemInstruction);

    let structuredData;
    if (isMock || !text) {
      structuredData = {
        personalInfo: {
          fullName: user.name || "Candidate",
          jobTitle: "Software Engineer",
          email: user.email || "",
          phone: "",
          location: "",
          linkedin: "",
          github: "",
          portfolio: "",
        },
        summary: "[DEV DEMO MODE] Structured resume generated from AI_DEMO_MODE=true.",
        skills: {
          frontend: ["React", "TypeScript", "Tailwind CSS"],
          backend: ["Node.js", "REST APIs"],
          database: ["MySQL", "Prisma"],
          tools: ["Git"],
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
    } else {
      structuredData = parseJSONSafely(text);
    }

    const normalized = normalizeResumeData(structuredData) as unknown as Prisma.InputJsonValue;

    const doc = await prisma.resumeBuilderDocument.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        title: `Professional Resume - ${resume.title}`,
        templateId: "ats-classic",
        templateType: "FREE",
        structuredData: normalized,
        sectionOrder: ["summary", "experience", "projects", "skills", "education", "certifications", "achievements"],
        isPremium: false,
      },
    });

    await Promise.all([
      prisma.resumeVersion.create({
        data: {
          documentId: doc.id,
          userId: user.id,
          versionNumber: 1,
          templateId: doc.templateId,
          structuredData: normalized,
          note: "Initial AI-structured draft",
        },
      }),
      prisma.usageRecord.create({
        data: {
          userId: user.id,
          feature: "RESUME_BUILDER_GENERATE",
          provider: provider || "gemini",
          model,
        },
      }),
      prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "GENERATE_RESUME_BUILDER",
          message: `Generated professional resume document: ${doc.title}`,
          details: `Created ResumeBuilderDocument with id ${doc.id} from resume "${resume.title}".`,
        },
      }),
    ]);

    return NextResponse.json({ success: true, document: doc });
  } catch (error) {
    if (error instanceof AIConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("Failed to generate resume builder structured doc:", error);
    return NextResponse.json(
      { error: "Failed to generate professional resume." },
      { status: 500 }
    );
  }
}
