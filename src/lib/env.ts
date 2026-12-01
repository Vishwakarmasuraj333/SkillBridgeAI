export interface IntegrationStatus {
  databaseConfigured: boolean;
  jwtConfigured: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  aiDemoMode: boolean;
  googleOAuthConfigured: boolean;
  githubConfigured: boolean;
  mlServiceUrl: string;
  razorpayConfigured: boolean;
  smtpConfigured: boolean;
  appUrl: string;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    databaseConfigured: !!process.env.DATABASE_URL?.trim(),
    jwtConfigured:
      !!process.env.JWT_SECRET?.trim() &&
      process.env.JWT_SECRET !== "change-this-secret" &&
      process.env.JWT_SECRET !== "replace-with-a-strong-random-secret",
    geminiConfigured: !!process.env.GEMINI_API_KEY?.trim(),
    openaiConfigured: !!process.env.OPENAI_API_KEY?.trim(),
    aiDemoMode: process.env.NODE_ENV !== "production" && process.env.AI_DEMO_MODE === "true",
    googleOAuthConfigured: !!(
      process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    ),
    githubConfigured: !!(
      process.env.GITHUB_TOKEN?.trim() ||
      (process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim())
    ),
    mlServiceUrl: process.env.ML_SERVICE_URL?.trim() || "http://127.0.0.1:8001",
    razorpayConfigured: !!(
      process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim() &&
      process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
    ),
    smtpConfigured: !!(
      process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
    ),
    appUrl: process.env.APP_URL?.trim() || "http://localhost:3000",
  };
}

export interface StartupValidationReport {
  ok: boolean;
  missingRequired: string[];
  warnings: string[];
}

/**
 * Validates required configuration at runtime without leaking secret values.
 */
export function validateRuntimeEnvironment(): StartupValidationReport {
  const status = getIntegrationStatus();
  const missingRequired: string[] = [];
  const warnings: string[] = [];

  if (!status.databaseConfigured) {
    missingRequired.push("DATABASE_URL");
  }
  if (!status.jwtConfigured && process.env.NODE_ENV === "production") {
    missingRequired.push("JWT_SECRET");
  } else if (!status.jwtConfigured) {
    warnings.push("JWT_SECRET is missing or uses a placeholder value.");
  }

  if (!status.geminiConfigured && !status.openaiConfigured) {
    warnings.push("Neither GEMINI_API_KEY nor OPENAI_API_KEY is configured.");
  }
  if (!status.googleOAuthConfigured) {
    warnings.push("Google OAuth variables (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) are unset.");
  }

  return {
    ok: missingRequired.length === 0,
    missingRequired,
    warnings,
  };
}
