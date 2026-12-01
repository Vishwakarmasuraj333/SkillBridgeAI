/**
 * Error raised when an AI provider produces malformed JSON or fails schema validation after repair/retry.
 */
export class AIProviderOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderOutputError";
  }
}

function escapeRawControlCharsInJsonStrings(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (inString && ch === "\\") {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      if (ch.charCodeAt(0) < 0x20) {
        out += " ";
        continue;
      }
    }
    out += ch;
  }

  return out;
}

/**
 * Extracts and parses JSON from LLM text output, repairing fenced code blocks,
 * wrapper commentary, trailing commas, smart quotes, and unescaped string control characters.
 */
export function parseJSONSafely(text: string): unknown {
  let cleaned = text.trim();
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    cleaned = fencedMatch[1].trim();
  }

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const repaired = escapeRawControlCharsInJsonStrings(cleaned)
      .replace(/,(\s*[}\]])/g, "$1")
      .replace(/[\u201c\u201d]/g, '"');
    try {
      return JSON.parse(repaired);
    } catch {
      throw new AIProviderOutputError("AI provider returned malformed JSON output.");
    }
  }
}
