export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRoadmapTimeline } from "@/lib/career/roadmap-math";
import { escapeCsvCell } from "@/lib/analytics/summary";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const url = new URL(req.url);
    const format = (url.searchParams.get("format") || "csv").toLowerCase();

    if (format !== "csv" && format !== "pdf") {
      return NextResponse.json(
        { error: "Unsupported format. Use csv or pdf." },
        { status: 400 }
      );
    }

    const roadmap = await prisma.careerRoadmap.findFirst({
      where: { id, userId: user.id },
      include: {
        phases: {
          orderBy: { phaseOrder: "asc" },
          include: { tasks: { orderBy: { taskOrder: "asc" } } },
        },
      },
    });

    if (!roadmap) {
      return NextResponse.json({ error: "Career roadmap not found." }, { status: 404 });
    }

    const allTasks = roadmap.phases.flatMap((p) => p.tasks);
    const timeline = calculateRoadmapTimeline({
      tasks: allTasks,
      weeklyHoursBudget: roadmap.weeklyHoursBudget,
    });

    const slug = roadmap.targetRole
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "roadmap";

    if (format === "csv") {
      const headers = [
        "Phase",
        "Task",
        "Type",
        "Skill",
        "Status",
        "EstimatedHours",
        "ActualHoursSpent",
        "DueDate",
        "Deliverable",
        "Notes",
      ];
      const rows = [headers.join(",")];
      for (const phase of roadmap.phases) {
        for (const task of phase.tasks) {
          rows.push(
            [
              escapeCsvCell(phase.title),
              escapeCsvCell(task.title),
              escapeCsvCell(task.taskType),
              escapeCsvCell(task.skillSlug || ""),
              escapeCsvCell(task.status),
              escapeCsvCell(task.estimatedHours),
              escapeCsvCell(task.actualHoursSpent),
              escapeCsvCell(task.dueDate ? task.dueDate.toISOString().slice(0, 10) : ""),
              escapeCsvCell(task.deliverable || ""),
              escapeCsvCell(task.userNotes || ""),
            ].join(",")
          );
        }
      }

      return new NextResponse(rows.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="roadmap-${slug}.csv"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    }

    const pdfDoc = await PDFDocument.create();
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([612, 792]);
    let y = 748;
    const marginX = 46;

    const ensureSpace = (needed: number) => {
      if (y - needed < 54) {
        page = pdfDoc.addPage([612, 792]);
        y = 748;
      }
    };

    page.drawText(`SkillBridge AI — Career Roadmap: ${roadmap.targetRole}`, {
      x: marginX,
      y,
      size: 15,
      font: boldFont,
      color: rgb(0.04, 0.35, 0.3),
    });
    y -= 20;

    page.drawText(
      `Version v${roadmap.currentVersion} | Status: ${roadmap.status} | Progress: ${timeline.completionPercentage}% (${timeline.completedTasks}/${timeline.totalTasks} tasks)`,
      {
        x: marginX,
        y,
        size: 9.5,
        font: regularFont,
        color: rgb(0.25, 0.3, 0.36),
      }
    );
    y -= 15;

    page.drawText(
      `Budget: ${timeline.weeklyHoursBudget} hrs/wk | Remaining: ~${timeline.remainingEstimatedHours} hrs (~${timeline.approximateWeeksRemaining} wks approx., no placement guarantee)`,
      {
        x: marginX,
        y,
        size: 8.5,
        font: regularFont,
        color: rgb(0.4, 0.45, 0.5),
      }
    );
    y -= 22;

    for (const phase of roadmap.phases) {
      ensureSpace(40);
      page.drawText(`${phase.title} [${phase.status}]`, {
        x: marginX,
        y,
        size: 11,
        font: boldFont,
        color: rgb(0.08, 0.14, 0.2),
      });
      y -= 16;

      for (const task of phase.tasks) {
        ensureSpace(28);
        page.drawText(
          `[${task.status}] ${task.title.slice(0, 72)} (${task.estimatedHours}h est / ${task.actualHoursSpent}h logged)`,
          {
            x: marginX + 10,
            y,
            size: 9.5,
            font: regularFont,
            color: rgb(0.15, 0.2, 0.26),
          }
        );
        y -= 14;
      }
      y -= 8;
    }

    const bytes = await pdfDoc.save();
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="roadmap-${slug}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Roadmap export API error:", err);
    return NextResponse.json({ error: "Failed to export career roadmap." }, { status: 500 });
  }
}
