export type VerifiedProviderId = "gemini" | "openai";

export interface AvailableAIProviderModel {
  id: string; // e.g. "gemini:gemini-2.5-flash"
  provider: VerifiedProviderId;
  model: string;
  label: string;
  supportsStreaming: boolean;
}

export interface PageGuideContext {
  route: string;
  sectionName: string;
  quickPrompts: string[];
  authorizedLinks: Array<{ label: string; href: string }>;
}

/**
 * Inspects server environment variables and returns ONLY genuinely configured
 * providers and models. Never exposes API keys or unlisted models.
 */
export function getAvailableProvidersFromEnv(
  env: Record<string, string | undefined> = process.env
): AvailableAIProviderModel[] {
  const available: AvailableAIProviderModel[] = [];

  const geminiKey = env.GEMINI_API_KEY?.trim() || "";
  if (geminiKey.length > 0) {
    const primary = env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview";
    const fallback = env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.1-flash-lite";
    const seen = new Set<string>();
    const models = [primary, fallback];
    for (let idx = 0; idx < models.length; idx++) {
      const model = models[idx];
      if (!model || seen.has(model)) continue;
      seen.add(model);
      available.push({
        id: `gemini:${model}`,
        provider: "gemini",
        model,
        label: idx === 0 ? "SkillBridge AI Pro" : "SkillBridge AI Fast",
        supportsStreaming: true,
      });
    }
  }

  const openaiKey = env.OPENAI_API_KEY?.trim() || "";
  if (openaiKey.length > 0) {
    const openaiModel = env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    available.push({
      id: `openai:${openaiModel}`,
      provider: "openai",
      model: openaiModel,
      label: "SkillBridge AI Edge",
      supportsStreaming: true,
    });
  }

  return available;
}

export function resolveSelectedProviderModel(
  requestedId: string | undefined | null,
  available: AvailableAIProviderModel[]
):
  | { ok: true; selected: AvailableAIProviderModel }
  | { ok: false; code: "MISSING_API_KEY" | "MODEL_UNAVAILABLE"; message: string } {
  if (available.length === 0) {
    return {
      ok: false,
      code: "MISSING_API_KEY",
      message: "AI setup required. Configure GEMINI_API_KEY on the server to start chatting.",
    };
  }

  if (!requestedId || !requestedId.trim()) {
    return { ok: true, selected: available[0] };
  }

  const match = available.find((item) => item.id === requestedId.trim());
  if (!match) {
    return {
      ok: false,
      code: "MODEL_UNAVAILABLE",
      message: "Selected AI model is not configured or unavailable on this server.",
    };
  }

  return { ok: true, selected: match };
}

export function canAccessConversation(
  conversationUserId: string | null | undefined,
  requestingUserId: string | null | undefined
): boolean {
  if (!conversationUserId || !requestingUserId) return false;
  return conversationUserId === requestingUserId;
}

export function getSafePageGuide(pathname: string | undefined | null): PageGuideContext {
  const cleanPath = (pathname || "/").split("?")[0].trim() || "/";

  if (cleanPath.startsWith("/dashboard/career-roadmap") || cleanPath.startsWith("/dashboard/skill-gap")) {
    return {
      route: cleanPath,
      sectionName: "Career Intelligence & Roadmaps",
      quickPrompts: [
        "Explain how SkillBridge prioritizes my missing skills",
        "Suggest next milestone tasks based on my current roadmap",
        "How should I prepare for system design and behavioral interviews?",
      ],
      authorizedLinks: [
        { label: "Skill Gap Analyzer", href: "/dashboard/skill-gap" },
        { label: "Career Profile", href: "/dashboard/career-profile" },
        { label: "Skill Assessments", href: "/dashboard/skill-assessment" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard/career-profile") || cleanPath.startsWith("/dashboard/skill-assessment")) {
    return {
      route: cleanPath,
      sectionName: "Career Profile & Skill Assessments",
      quickPrompts: [
        "How do verified skill assessments improve my skill-gap accuracy?",
        "What weekly study hours should I set for a realistic roadmap?",
        "Which role template fits full-stack vs backend engineering?",
      ],
      authorizedLinks: [
        { label: "Career Profile", href: "/dashboard/career-profile" },
        { label: "Skill Assessment", href: "/dashboard/skill-assessment" },
        { label: "Career Roadmaps", href: "/dashboard/career-roadmap" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard/interview-coach")) {
    return {
      route: cleanPath,
      sectionName: "Interactive Interview Coach",
      quickPrompts: [
        "Ask me a follow-up system design question for my target role",
        "How do I structure behavioral answers using the STAR method?",
        "Review common SQL and API security interview pitfalls",
      ],
      authorizedLinks: [
        { label: "Interview Coach", href: "/dashboard/interview-coach" },
        { label: "Resume Analyzer", href: "/dashboard/resume-analyzer" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard/github-analyzer")) {
    return {
      route: cleanPath,
      sectionName: "GitHub Portfolio Intelligence",
      quickPrompts: [
        "How does SkillBridge score repository engineering maturity?",
        "How should I remediate a detected secret or missing CI workflow?",
        "Which portfolio improvements raise my repository score fastest?",
      ],
      authorizedLinks: [
        { label: "GitHub Analyzer", href: "/dashboard/github-analyzer" },
        { label: "Career Profile", href: "/dashboard/career-profile" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard/ml-insights")) {
    return {
      route: cleanPath,
      sectionName: "ML Career Insights & Risk Engine",
      quickPrompts: [
        "Explain Precision, Recall, F1, and PR-AUC in job fraud detection",
        "How does TF-IDF cosine similarity compare resumes and job postings?",
        "How does SkillBridge prevent train/test data leakage?",
      ],
      authorizedLinks: [
        { label: "ML Research Hub", href: "/dashboard/ml-insights" },
        { label: "Job Matcher", href: "/dashboard/job-matcher" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard/documents")) {
    return {
      route: cleanPath,
      sectionName: "AI Document Understanding & Smart Form Filling",
      quickPrompts: [
        "How do I resolve conflicting fields across multiple documents?",
        "What does the 'Needs Review' document status mean?",
        "How can I link processed document skills to my Career Profile?",
      ],
      authorizedLinks: [
        { label: "Document Assistant", href: "/dashboard/documents" },
        { label: "Career Profile", href: "/dashboard/career-profile" },
      ],
    };
  }

  if (
    cleanPath.startsWith("/dashboard/job-matcher") ||
    cleanPath.startsWith("/dashboard/resume") ||
    cleanPath.startsWith("/dashboard/cover-letter")
  ) {
    return {
      route: cleanPath,
      sectionName: "Resume Intelligence, Builder & Job Matching",
      quickPrompts: [
        "How can I strengthen my resume bullets with measurable outcomes?",
        "Explain the difference between skill overlap and verified proficiency",
        "Which resume template should I pick for ATS vs creative roles?",
      ],
      authorizedLinks: [
        { label: "Resume Builder", href: "/dashboard/resume-builder" },
        { label: "Resume Analyzer", href: "/dashboard/resume-analyzer" },
        { label: "Job Matcher & CRM", href: "/dashboard/job-matcher" },
      ],
    };
  }

  if (cleanPath.startsWith("/dashboard")) {
    return {
      route: cleanPath,
      sectionName: "SkillBridge Workspace",
      quickPrompts: [
        "What should I work on next to improve my Career Readiness?",
        "Walk me through the Resume Builder & PDF templates",
        "Help me start a personalized career roadmap",
      ],
      authorizedLinks: [
        { label: "Workspace Overview", href: "/dashboard" },
        { label: "Resume Builder", href: "/dashboard/resume-builder" },
        { label: "Career Roadmaps", href: "/dashboard/career-roadmap" },
      ],
    };
  }

  return {
    route: cleanPath,
    sectionName: "SkillBridge AI Public Portal",
    quickPrompts: [
      "What features does SkillBridge AI 2.0 include?",
      "How does SkillBridge avoid fake ATS or skill-gap scores?",
      "How do I get started with a Career Roadmap?",
    ],
    authorizedLinks: [
      { label: "Features", href: "/features" },
      { label: "Open Dashboard", href: "/dashboard" },
      { label: "Sign In", href: "/login" },
    ],
  };
}

/**
 * Generates grounded follow-up prompts derived directly from the active message/route context.
 */
export function buildContextualFollowUpSuggestions(params: {
  lastUserMessage: string;
  lastAssistantMessage: string;
  route: string;
}): string[] {
  const lower = `${params.lastUserMessage} ${params.lastAssistantMessage}`.toLowerCase();
  const suggestions: string[] = [];

  if (lower.includes("roadmap") || lower.includes("milestone") || lower.includes("skill")) {
    suggestions.push("Give me a concrete weekly practice exercise for this skill");
  }
  if (lower.includes("resume") || lower.includes("ats") || lower.includes("job description")) {
    suggestions.push("Show how to phrase this achievement honestly with measurable impact");
  }
  if (lower.includes("code") || lower.includes("error") || lower.includes("typescript") || lower.includes("sql")) {
    suggestions.push("What edge cases and automated tests should I write for this?");
  }
  if (lower.includes("interview")) {
    suggestions.push("Ask me a follow-up technical interview question on this topic");
  }

  if (suggestions.length < 2) {
    const guide = getSafePageGuide(params.route);
    for (const q of guide.quickPrompts) {
      if (!suggestions.includes(q)) suggestions.push(q);
      if (suggestions.length >= 3) break;
    }
  }

  return suggestions.slice(0, 3);
}

export interface NormalizedChatApiError {
  status: number;
  code: string;
  error: string;
  retryable: boolean;
}

export function normalizeFloatingChatError(err: {
  code?: string;
  statusCode?: number;
  message?: string;
  retryable?: boolean;
}): NormalizedChatApiError {
  switch (err.code) {
    case "MISSING_API_KEY":
      return {
        status: 503,
        code: "MISSING_API_KEY",
        error: "AI setup required. Configure GEMINI_API_KEY on the server.",
        retryable: false,
      };
    case "INVALID_API_KEY":
      return {
        status: 401,
        code: "INVALID_API_KEY",
        error: "AI setup required: server provider credentials are invalid.",
        retryable: false,
      };
    case "RATE_LIMITED":
      return {
        status: 429,
        code: "RATE_LIMITED",
        error: "AI usage limit reached. Wait briefly before retrying.",
        retryable: true,
      };
    case "TIMEOUT":
      return {
        status: 504,
        code: "TIMEOUT",
        error: "The AI provider timed out before finishing. Please retry.",
        retryable: true,
      };
    case "ABORTED":
      return {
        status: 499,
        code: "ABORTED",
        error: "Generation stopped.",
        retryable: true,
      };
    case "MODEL_UNAVAILABLE":
      return {
        status: 502,
        code: "MODEL_UNAVAILABLE",
        error: "The selected model is currently unavailable on this server.",
        retryable: true,
      };
    case "DATABASE_UNAVAILABLE":
      return {
        status: 503,
        code: "DATABASE_UNAVAILABLE",
        error: "Your conversation could not be saved because the database is temporarily unavailable.",
        retryable: true,
      };
    case "UNAUTHORIZED":
      return {
        status: 401,
        code: "UNAUTHORIZED",
        error: "Please sign in to chat with SkillBridge AI.",
        retryable: false,
      };
    case "FORBIDDEN":
      return {
        status: 403,
        code: "FORBIDDEN",
        error: "You do not have permission to access this conversation.",
        retryable: false,
      };
    case "VALIDATION_ERROR":
      return {
        status: 400,
        code: "VALIDATION_ERROR",
        error: err.message || "Invalid chat request.",
        retryable: false,
      };
    default:
      return {
        status: err.statusCode && err.statusCode >= 400 ? err.statusCode : 502,
        code: err.code || "PROVIDER_ERROR",
        error: "The AI provider is temporarily unavailable. Please retry.",
        retryable: err.retryable ?? true,
      };
  }
}
