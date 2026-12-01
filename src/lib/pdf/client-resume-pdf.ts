import { generateResumePdfBuffer } from "./generate-resume-pdf";
import { normalizeResumeData } from "../resume-normalizer";
import { resolveTemplateConfig } from "../resume-templates/template-registry";

export async function generateClientResumePdf({
  data,
  templateId,
}: {
  data: unknown;
  templateId?: string;
}): Promise<Uint8Array> {
  return generateResumePdfBuffer({
    data: normalizeResumeData(data),
    templateId: resolveTemplateConfig(templateId).id,
  });
}
