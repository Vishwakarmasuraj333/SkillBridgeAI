import crypto from "crypto";

const SENSITIVE_KEYS = [
  "password",
  "token",
  "secret",
  "authorization",
  "cookie",
  "apikey",
  "api_key",
  "signature",
  "creditcard",
  "cvv",
];

function redactValue(key: string, value: unknown): unknown {
  const lowerKey = key.toLowerCase();
  if (SENSITIVE_KEYS.some((k) => lowerKey.includes(k))) {
    return "[REDACTED]";
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return redactObject(value as Record<string, unknown>);
  }
  return value;
}

export function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = redactValue(k, v);
  }
  return out;
}

export function getRequestId(req?: Request): string {
  const headerId = req?.headers?.get("x-request-id");
  if (headerId && /^[A-Za-z0-9_-]{6,64}$/.test(headerId)) {
    return headerId;
  }
  return crypto.randomUUID();
}

export function logInfo(event: string, meta?: Record<string, unknown>) {
  const payload = {
    level: "info",
    timestamp: new Date().toISOString(),
    event,
    ...(meta ? redactObject(meta) : {}),
  };
  console.log(JSON.stringify(payload));
}

export function logWarn(event: string, meta?: Record<string, unknown>) {
  const payload = {
    level: "warn",
    timestamp: new Date().toISOString(),
    event,
    ...(meta ? redactObject(meta) : {}),
  };
  console.warn(JSON.stringify(payload));
}

export function logError(event: string, err: unknown, meta?: Record<string, unknown>) {
  const safeErr =
    err instanceof Error
      ? { name: err.name, message: err.message }
      : { message: String(err) };
  const payload = {
    level: "error",
    timestamp: new Date().toISOString(),
    event,
    error: safeErr,
    ...(meta ? redactObject(meta) : {}),
  };
  console.error(JSON.stringify(payload));
}
