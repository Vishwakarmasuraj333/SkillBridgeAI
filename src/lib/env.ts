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
    databaseConfigured: !!process.env.DATABASE_URL,
    jwtConfigured: !!process.env.JWT_SECRET && process.env.JWT_SECRET !== "change-this-secret",
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    openaiConfigured: !!process.env.OPENAI_API_KEY,
    aiDemoMode: process.env.NODE_ENV !== "production" && process.env.AI_DEMO_MODE === "true",
    googleOAuthConfigured: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    githubConfigured: !!(
      process.env.GITHUB_TOKEN ||
      (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET)
    ),
    mlServiceUrl: process.env.ML_SERVICE_URL || "http://127.0.0.1:8001",
    razorpayConfigured: !!(
      process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_WEBHOOK_SECRET
    ),
    smtpConfigured: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    appUrl: process.env.APP_URL || "http://localhost:3000",
  };
}
