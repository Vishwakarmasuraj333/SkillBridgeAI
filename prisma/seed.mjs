// Development-only database seed script (clearly labeled sample data)
// Run with: node prisma/seed.mjs
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run development seed script in production.");
  }

  const demoEmail = "demo.student@skillbridge.local";
  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: "Sample Candidate (Dev Seed)",
      email: demoEmail,
      password: passwordHash,
      targetRole: "Full Stack Software Developer",
      themePreference: "light",
    },
  });

  const existingResumes = await prisma.resume.count({ where: { userId: user.id } });
  if (existingResumes === 0) {
    const resume = await prisma.resume.create({
      data: {
        userId: user.id,
        title: "Sample Full-Stack Developer Resume (Seed)",
        fileName: "sample-resume.txt",
        mimeType: "text/plain",
        extractionMethod: "seed",
        text: [
          "Sample Candidate | Mumbai, India | demo.student@skillbridge.local | github.com/sample-dev",
          "SUMMARY: MSc IT candidate focused on TypeScript, Next.js, Python, FastAPI, and MySQL.",
          "SKILLS: TypeScript, React, Next.js, Node.js, Python, FastAPI, Scikit-learn, MySQL, Prisma, Git, Docker.",
          "EXPERIENCE: Software Engineering Intern at Sample Tech (Jun 2025 - Dec 2025) - Built REST APIs with Next.js and Prisma; wrote unit tests and CI checks.",
          "PROJECTS: SkillBridge Career Intelligence Platform - Full-stack resume analysis and GitHub analyzer.",
          "EDUCATION: MSc in Information Technology (2024 - 2026).",
        ].join("\n"),
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Welcome to SkillBridge AI 2.0 (Sample Data)",
        message: "This account was seeded for local development demonstration.",
        type: "INFO",
        link: "/dashboard/resume-analyzer",
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "SEED_INIT",
        message: "Initialized development seed record",
        details: `Created sample resume ${resume.id} for development testing.`,
      },
    });
  }

  console.log("Development seed completed for:", demoEmail);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
