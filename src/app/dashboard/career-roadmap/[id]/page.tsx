import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/auth";
import CareerRoadmapDetailWorkspace from "@/components/career/CareerRoadmapDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function CareerRoadmapDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token || !verifyToken(token)) {
    redirect("/login");
  }

  const { id } = await params;
  return <CareerRoadmapDetailWorkspace roadmapId={id} />;
}
