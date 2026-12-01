import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/auth";
import DocumentAssistantWorkspace from "@/components/documents/DocumentAssistantWorkspace";

export const dynamic = "force-dynamic";

export default async function DocumentAssistantPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token || !verifyToken(token)) {
    redirect("/login");
  }

  return <DocumentAssistantWorkspace />;
}
