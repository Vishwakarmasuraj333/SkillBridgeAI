import { generateResumePdfBuffer } from "./generate-resume-pdf";
import { normalizeResumeData } from "../resume-normalizer";

export async function generateClientResumePdf({
  data,
  templateId,
}: {
  data: unknown;
  templateId?: string;
}): Promise<Uint8Array> {
  console.log("[CLIENT_PDF_FALLBACK_GENERATION] Starting client-side pdf-lib generation...", { templateId });
  return generateResumePdfBuffer({
    data: normalizeResumeData(data),
    templateId: templateId || "classic-clean",
  });
}
