export function getMlServiceBaseUrl(): string {
  const raw = process.env.ML_SERVICE_URL?.trim() || "http://127.0.0.1:8001";
  return raw.replace(/\/$/, "");
}

export function buildMlServiceUrl(path: string): string {
  const base = getMlServiceBaseUrl();
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = path.replace(/^\/+/, "");
  return new URL(normalizedPath, normalizedBase).toString();
}

export async function fetchMlService<T>(
  path: string,
  options?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const baseUrl = getMlServiceBaseUrl();
  const targetUrl = buildMlServiceUrl(path);
  try {
    const res = await fetch(targetUrl, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          (errBody as { detail?: string }).detail ||
          `ML service returned status ${res.status}`,
        status: res.status,
      };
    }

    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: `ML service is unreachable at ${baseUrl}. Start the FastAPI service (ml-service) to run live ML inference.`,
      status: 503,
    };
  }
}
