export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const imageRequestSchema = z.object({
  prompt: z.string().trim().min(3, "Describe the visual or diagram to generate.").max(1200),
  style: z
    .enum(["illustration", "diagram", "architecture", "infographic"])
    .optional()
    .default("illustration"),
});

function sanitizeSvgMarkup(rawSvg: string): string {
  const startIdx = rawSvg.search(/<svg\b/i);
  const endIdx = rawSvg.search(/<\/svg>/i);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return "";
  }
  let svg = rawSvg.slice(startIdx, endIdx + 6);
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`assistant:image:${user.id}`, 20, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Image generation rate limit reached. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = imageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid image prompt." },
        { status: 400 }
      );
    }

    const { prompt, style } = parsed.data;
    const styledPrompt =
      style === "diagram" || style === "architecture"
        ? `Clean, sharp technical ${style} visual on dark slate or light high-contrast grid, crisp labels and directional flow arrows: ${prompt}`
        : `High-craft modern crisp editorial ${style}: ${prompt}`;

    // 1. Try verified OpenAI image models if configured on server
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    if (openAiKey) {
      const openai = new OpenAI({ apiKey: openAiKey });
      for (const model of ["gpt-image-1", "dall-e-3"] as const) {
        try {
          const result =
            model === "gpt-image-1"
              ? await openai.images.generate({
                  model,
                  prompt: styledPrompt,
                  size: "1024x1024",
                })
              : await openai.images.generate({
                  model,
                  prompt: styledPrompt,
                  size: "1024x1024",
                  response_format: "b64_json",
                });

          const b64 = result.data?.[0]?.b64_json;
          if (b64) {
            return NextResponse.json({
              ok: true,
              mode: "raster",
              mimeType: "image/png",
              dataUrl: `data:image/png;base64,${b64}`,
              modelUsed: model,
              title: prompt.slice(0, 80),
            });
          }
          const url = result.data?.[0]?.url;
          if (url) {
            return NextResponse.json({
              ok: true,
              mode: "raster",
              mimeType: "image/png",
              dataUrl: url,
              modelUsed: model,
              title: prompt.slice(0, 80),
            });
          }
        } catch {
          // Try next image provider cleanly
        }
      }
    }

    // 2. Try verified Gemini native image models if quota allows
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      const ai = new GoogleGenAI({ apiKey: geminiKey, httpOptions: { apiVersion: "v1beta" } });
      for (const imgModel of ["gemini-2.5-flash-image", "gemini-3.1-flash-lite-image"]) {
        try {
          const res = await Promise.race([
            ai.models.generateContent({
              model: imgModel,
              contents: styledPrompt,
              config: { responseModalities: ["IMAGE", "TEXT"] },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("Gemini image timed out")), 12000)
            ),
          ]);
          const parts = res.candidates?.[0]?.content?.parts || [];
          const imagePart = parts.find((p) => p.inlineData?.data);
          if (imagePart?.inlineData?.data) {
            const mime = imagePart.inlineData.mimeType || "image/png";
            return NextResponse.json({
              ok: true,
              mode: "raster",
              mimeType: mime,
              dataUrl: `data:${mime};base64,${imagePart.inlineData.data}`,
              modelUsed: imgModel,
              title: prompt.slice(0, 80),
            });
          }
        } catch {
          // Continue to crisp vector illustration fallback cleanly
        }
      }

      // 3. Fallback: Synthesize publication-grade SVG diagram/illustration using working fast Gemini model
      for (const textModel of [
        "gemini-flash-lite-latest",
        "gemini-3.1-flash-lite",
        "gemini-3-flash-preview",
      ]) {
        try {
          const svgRes = await Promise.race([
            ai.models.generateContent({
              model: textModel,
              contents: `Create a crisp, modern, balanced SVG graphic (viewBox="0 0 960 540", width="960", height="540") illustrating: "${prompt}". Style: "${style}". Use a clean deep slate gradient background (#0b1410 to #102019), emerald (#10b981) and cyan (#06b6d4) accent strokes, rounded cards, clear legible typography (font-family="system-ui, sans-serif"), icons/shapes, and directional connectors if applicable. Return ONLY raw valid <svg ...>...</svg> markup with NO markdown fences and NO script tags.`,
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("SVG generation timed out")), 15000)
            ),
          ]);
          const cleanSvg = sanitizeSvgMarkup(svgRes.text || "");
          if (cleanSvg.length > 80) {
            const b64Svg = Buffer.from(cleanSvg, "utf8").toString("base64");
            return NextResponse.json({
              ok: true,
              mode: "vector",
              mimeType: "image/svg+xml",
              svg: cleanSvg,
              dataUrl: `data:image/svg+xml;base64,${b64Svg}`,
              modelUsed: `${textModel} (Vector SVG)`,
              title: prompt.slice(0, 80),
            });
          }
        } catch {
          // Try next fast model
        }
      }
    }

    return NextResponse.json(
      {
        error:
          "Visual generation is temporarily unavailable. Ask in chat for a Mermaid architecture diagram instead.",
      },
      { status: 503 }
    );
  } catch (err) {
    console.error("Assistant visual generation error:", err);
    return NextResponse.json(
      { error: "Unable to generate visual right now." },
      { status: 500 }
    );
  }
}
