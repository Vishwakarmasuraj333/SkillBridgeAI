import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyToken } from "@/lib/auth";
import { getGeminiChatConfig } from "@/lib/assistant/gemini-chat";
import { AssistantWorkspace } from "@/components/assistant/AssistantWorkspace";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AssistantConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) redirect("/login");

  const { conversationId } = await params;
  const config = getGeminiChatConfig();
  const aiReady = config.configured || Boolean(process.env.OPENAI_API_KEY?.trim());

  return (
    <AssistantWorkspace
      userName={decoded.name}
      geminiConfigured={aiReady}
      initialConversationId={conversationId}
    />
  );
}
