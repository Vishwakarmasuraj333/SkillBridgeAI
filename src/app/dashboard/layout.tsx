import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import DashboardSidebarClient from "@/components/dashboard/DashboardSidebarClient";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  let user = null;
  if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          themePreference: true,
          isPremium: true,
        },
      });
    }
  }

  if (!user) {
    redirect("/login");
  }

  const unreadNotifications = await prisma.notification
    .count({ where: { userId: user.id, isRead: false } })
    .catch(() => 0);

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: "dashboard" },
    { name: "AI Assistant", href: "/dashboard/assistant", icon: "assistant" },
    { name: "Document Assistant", href: "/dashboard/documents", icon: "documents" },
    { name: "Resume Upload", href: "/dashboard/resume-upload", icon: "upload" },
    { name: "Resume Analyzer", href: "/dashboard/resume-analyzer", icon: "analysis" },
    { name: "Resume Builder", href: "/dashboard/resume-builder", icon: "builder" },
    { name: "Job Matcher", href: "/dashboard/job-matcher", icon: "match" },
    { name: "Cover Letter", href: "/dashboard/cover-letter", icon: "cover" },
    { name: "Interview Coach", href: "/dashboard/interview-coach", icon: "interview" },
    { name: "GitHub Analyzer", href: "/dashboard/github-analyzer", icon: "github" },
    { name: "Career Profile", href: "/dashboard/career-profile", icon: "careerProfile" },
    { name: "Skill Gap Analyzer", href: "/dashboard/skill-gap", icon: "skillGap" },
    { name: "Skill Assessment", href: "/dashboard/skill-assessment", icon: "skills" },
    { name: "Career Roadmap", href: "/dashboard/career-roadmap", icon: "roadmap" },
    { name: "ML Research Hub", href: "/dashboard/ml-insights", icon: "ml" },
    { name: "Reports", href: "/dashboard/reports", icon: "reports" },
    { name: "History", href: "/dashboard/history", icon: "history" },
    { name: "Billing", href: "/dashboard/billing", icon: "billing" },
    { name: "Settings", href: "/dashboard/settings", icon: "settings" },
    ...(user.role === "ADMIN"
      ? [{ name: "Admin Console", href: "/dashboard/admin", icon: "admin" }]
      : []),
  ];

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <DashboardSidebarClient
        navItems={navItems}
        user={{ id: user.id, name: user.name, email: user.email }}
        unreadNotifications={unreadNotifications}
      >
        {children}
      </DashboardSidebarClient>
    </div>
  );
}
