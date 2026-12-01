import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/auth";
import CareerProfileWorkspace from "@/components/career/CareerProfileWorkspace";

export const dynamic = "force-dynamic";

export default async function CareerProfilePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token || !verifyToken(token)) {
    redirect("/login");
  }

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6">
      <CareerProfileWorkspace />
    </div>
  );
}
