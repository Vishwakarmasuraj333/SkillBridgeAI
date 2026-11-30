import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateResumePdfBuffer } from "@/lib/pdf/generate-resume-pdf";
import { StructuredResumeData } from "@/components/resume-templates/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sampleData: StructuredResumeData = {
      personalInfo: {
        fullName: "Alex Rivera",
        jobTitle: "Full Stack Developer",
        email: "alex.rivera@example.com",
        phone: "+1 555 010 2020",
        location: "Bengaluru, India",
        linkedin: "linkedin.com/in/alex-rivera-sample",
        github: "github.com/alex-rivera-sample",
        portfolio: "example.dev",
      },
      summary:
        "Software developer focused on accessible web applications, REST APIs, and automated testing.",
      skills: {
        frontend: ["React", "Next.js", "TypeScript", "Tailwind CSS"],
        backend: ["Node.js", "Prisma", "REST APIs", "FastAPI"],
        database: ["MySQL", "PostgreSQL"],
        tools: ["Git", "GitHub Actions", "Docker"],
        other: ["System Design", "Technical Writing"],
      },
      experience: [
        {
          role: "Full Stack Engineer",
          company: "Sample Cloud Systems",
          location: "Remote",
          startDate: "Jan 2024",
          endDate: "Present",
          bullets: [
            "Developed structured resume templates with server-side PDF export.",
            "Added automated API validation and integration test coverage.",
          ],
        },
      ],
      projects: [
        {
          name: "Career Intelligence Platform",
          techStack: ["Next.js", "TypeScript", "Prisma", "MySQL"],
          description: "ATS resume analyzer and GitHub portfolio assessment tool.",
          bullets: ["Implemented deterministic scoring rubrics paired with structured AI feedback."],
        },
      ],
      education: [
        {
          degree: "MSc in Information Technology",
          institution: "Sample University",
          year: "2026",
          score: "9.0 CGPA",
        },
      ],
      certifications: [
        {
          name: "Cloud Foundations",
          issuer: "Sample Institute",
          year: "2025",
        },
      ],
    };

    const pdfBuffer = await generateResumePdfBuffer({
      data: sampleData,
      templateId: "ats-classic",
    });

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="debug-sample-resume.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[DEBUG_PDF_ERROR]", error);
    return NextResponse.json({ error: "Failed to generate debug PDF document." }, { status: 500 });
  }
}
