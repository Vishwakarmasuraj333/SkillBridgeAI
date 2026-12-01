import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/auth";
import CareerRoadmapListWorkspace from "@/components/career/CareerRoadmapListWorkspace";

export const dynamic = "force-dynamic";

export default async function CareerRoadmapPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token || !verifyToken(token)) {
    redirect("/login");
  }

  return <CareerRoadmapListWorkspace />;
}
