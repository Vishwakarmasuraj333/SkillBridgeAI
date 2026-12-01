import { z } from "zod";
import { generateGeminiContent } from "./gemini";
import { generateOpenAIContent } from "./openai";
import { AIProviderOutputError, parseJSONSafely } from "./json-repair";
import {
  buildCoverLetterPrompt,
  buildInterviewGeneratorPrompt,
  CAREER_ROADMAP_PROMPT,
  GITHUB_REVIEW_PROMPT,
  INTERVIEW_FEEDBACK_PROMPT,
  JOB_MATCHER_PROMPT,
  RESUME_ANALYZER_PROMPT,
} from "./prompts/career-prompts";

export { AIProviderOutputError, parseJSONSafely };

export class AIConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIConfigurationError";
  }
}

function hasGeminiKey(): boolean {
  return !!process.env.GEMINI_API_KEY?.trim();
}

function hasOpenAIKey(): boolean {
  return !!process.env.OPENAI_API_KEY?.trim();
}

function isExplicitDevDemoMode(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.AI_DEMO_MODE === "true";
}

async function generateValidatedWithAI<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: z.ZodType<T>;
  createDemoData: (meta: { isMock: true; model: string; provider: string }) => T & {
    isMock: boolean;
    model: string;
    provider: string;
  };
}): Promise<T & { isMock: boolean; model: string; provider: string }> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const activeSystemInstruction =
      attempt === 0
        ? params.systemInstruction
        : `${params.systemInstruction}\nCRITICAL: Previous output had invalid JSON syntax. Return strictly valid RFC 8259 JSON with no markdown fences and properly escaped newlines/quotes.`;

    const { text, isMock, model, provider } = await generateJSONWithAI(
      params.prompt,
      activeSystemInstruction
    );

    if (isMock) {
      return params.createDemoData({ isMock: true, model, provider });
    }

    try {
      const parsed = params.schema.parse(parseJSONSafely(text));
      return { ...parsed, isMock: false, model, provider };
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError instanceof AIProviderOutputError) {
    throw lastError;
  }
  throw new AIProviderOutputError(
    lastError instanceof Error ? lastError.message : "AI provider returned invalid JSON structure."
  );
}

export async function generateJSONWithAI(
  prompt: string,
  systemInstruction: string
): Promise<{ text: string; isMock: boolean; model: string; provider: string }> {
  if (hasGeminiKey()) {
    try {
      const { text, modelUsed } = await generateGeminiContent(prompt, systemInstruction);
      return { text, isMock: false, model: modelUsed, provider: "gemini" };
    } catch (geminiError) {
      if (!hasOpenAIKey()) {
        const msg = geminiError instanceof Error ? geminiError.message : String(geminiError);
        throw new Error(`Gemini connection error: ${msg}`);
      }
    }
  }

  if (hasOpenAIKey()) {
    try {
      const text = await generateOpenAIContent(prompt, systemInstruction);
      return {
        text,
        isMock: false,
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        provider: "openai",
      };
    } catch (openAiError) {
      const msg = openAiError instanceof Error ? openAiError.message : String(openAiError);
      throw new Error(`OpenAI fallback error: ${msg}`);
    }
  }

  if (isExplicitDevDemoMode()) {
    return { text: "", isMock: true, model: "explicit-dev-demo", provider: "demo" };
  }

  throw new AIConfigurationError(
    "AI provider is not configured. Set GEMINI_API_KEY (or OPENAI_API_KEY) in .env to run AI analysis."
  );
}

const resumeAnalysisSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  missingKeywords: z.array(z.string()).default([]),
  suggestions: z.array(z.string()).default([]),
  skillsFound: z.array(z.string()).default([]),
  skillsToAdd: z.array(z.string()).default([]),
  checklist: z.array(z.string()).optional(),
  improvementChecklist: z.array(z.string()).optional(),
});

const jobMatchSchema = z.object({
  matchPercentage: z.number().min(0).max(100),
  matchingSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
  recommendedKeywords: z.array(z.string()).default([]),
  experienceGap: z.string().default(""),
  improvementPoints: z.array(z.string()).default([]),
  resumeEvidence: z.array(z.string()).optional().default([]),
  jdRequirements: z.array(z.string()).optional().default([]),
});

const coverLetterSchema = z.object({
  title: z.string(),
  content: z.string(),
});

const interviewSetSchema = z.object({
  role: z.string(),
  level: z.string(),
  questions: z.array(
    z.object({
      question: z.string(),
      type: z.string(),
      sampleAnswer: z.string(),
    })
  ),
});

const interviewFeedbackSchema = z.object({
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  followUpQuestion: z.string().default(""),
});

const githubReviewSchema = z.object({
  summary: z.string(),
  architectureNotes: z.string(),
  strengths: z.array(z.string()).default([]),
  maintainabilityRisks: z.array(z.string()).default([]),
  documentationImprovements: z.array(z.string()).default([]),
  testingRecommendations: z.array(z.string()).default([]),
  portfolioRoadmap: z.array(z.string()).default([]),
  interviewQuestions: z.array(z.string()).default([]),
});

const careerRoadmapSchema = z.object({
  skillGapSummary: z.string(),
  missingSkills: z.array(z.string()).default([]),
  weeklyPlan: z.array(
    z.object({
      weekNumber: z.number().int().min(1).max(12),
      title: z.string(),
      description: z.string(),
      category: z.string(),
    })
  ),
  projectSuggestions: z.array(
    z.object({
      title: z.string(),
      skillsPracticed: z.array(z.string()).default([]),
      outcome: z.string(),
    })
  ),
});

export async function analyzeResumeWithAI(resumeText: string) {
  const result = await generateValidatedWithAI({
    prompt: resumeText,
    systemInstruction: RESUME_ANALYZER_PROMPT,
    schema: resumeAnalysisSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      score: 72,
      summary:
        "[DEV DEMO MODE] Sample resume summary generated because AI_DEMO_MODE=true.",
      strengths: ["Clear structure and readable technical skills listing."],
      weaknesses: ["Add quantified outcomes and automated testing details."],
      missingKeywords: ["TypeScript", "CI/CD", "Unit Testing"],
      suggestions: ["Quantify impact on key bullet points."],
      skillsFound: ["JavaScript", "React", "Git"],
      skillsToAdd: ["TypeScript", "Docker"],
      checklist: ["Add measurable impact metrics to 3 bullets."],
    }),
  });

  const checklist = result.checklist || result.improvementChecklist || [];
  return { ...result, checklist };
}

export async function matchResumeWithJobAI(resumeText: string, jobDescription: string) {
  const promptInput = `RESUME TEXT:\n${resumeText}\n\nJOB DESCRIPTION:\n${jobDescription}`;
  return generateValidatedWithAI({
    prompt: promptInput,
    systemInstruction: JOB_MATCHER_PROMPT,
    schema: jobMatchSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      matchPercentage: 65,
      matchingSkills: ["React", "JavaScript", "Git"],
      missingSkills: ["TypeScript", "MySQL"],
      recommendedKeywords: ["REST API", "TypeScript", "Testing"],
      experienceGap:
        "[DEV DEMO MODE] Sample comparison generated because AI_DEMO_MODE=true.",
      improvementPoints: ["Highlight backend database projects in your resume."],
      resumeEvidence: ["Frontend project experience detected."],
      jdRequirements: ["Full-stack TypeScript and SQL database experience."],
    }),
  });
}

export async function generateCoverLetterAI(
  resumeText: string,
  jobData: {
    jobTitle: string;
    company?: string;
    jobDescriptionText: string;
    tone?: string;
    length?: string;
  }
) {
  const promptInput = `CANDIDATE RESUME:\n${resumeText}\n\nJOB DETAILS:\nTitle: ${jobData.jobTitle}\nCompany: ${jobData.company || "Target Organization"}\nDescription: ${jobData.jobDescriptionText}`;
  return generateValidatedWithAI({
    prompt: promptInput,
    systemInstruction: buildCoverLetterPrompt({ tone: jobData.tone, length: jobData.length }),
    schema: coverLetterSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      title: `[DEV DEMO] Cover Letter - ${jobData.jobTitle}`,
      content: `Dear Hiring Team,\n\n[DEV DEMO MODE] Sample cover letter for ${jobData.jobTitle}.\n\nSincerely,\nCandidate`,
    }),
  });
}

export async function generateInterviewQuestionsAI(
  resumeText: string,
  role: string,
  level: string,
  type: string,
  questionCount = 6
) {
  const count = Math.min(10, Math.max(3, Math.round(questionCount)));
  const promptInput = `RESUME:\n${resumeText}\n\nTARGET ROLE: ${role}\nLEVEL: ${level}\nTYPE FOCUS: ${type}\nQUESTION COUNT: ${count}`;
  return generateValidatedWithAI({
    prompt: promptInput,
    systemInstruction: buildInterviewGeneratorPrompt({ role, level, type, questionCount: count }),
    schema: interviewSetSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      role: role || "Software Engineer",
      level: level || "Intermediate",
      questions: [
        {
          question: "[DEV DEMO MODE] Walk through your primary architecture choices in a recent project.",
          type: type || "Technical",
          sampleAnswer: "Explain requirements, trade-offs, data model, and verification strategy.",
        },
      ],
    }),
  });
}

export async function evaluateInterviewAnswerAI(params: {
  question: string;
  userAnswer: string;
  role: string;
  level: string;
}) {
  const promptInput = `ROLE: ${params.role}\nLEVEL: ${params.level}\nQUESTION: ${params.question}\nCANDIDATE ANSWER:\n${params.userAnswer}`;
  return generateValidatedWithAI({
    prompt: promptInput,
    systemInstruction: INTERVIEW_FEEDBACK_PROMPT,
    schema: interviewFeedbackSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      score: 74,
      strengths: ["Clear explanation of core concepts."],
      improvements: ["Include concrete metrics and edge-case handling."],
      followUpQuestion: "How would you test this under concurrent load?",
    }),
  });
}

export async function generateGitHubReviewAI(evidenceText: string) {
  const wrapped = `<UNTRUSTED_REPO_DATA>\n${evidenceText}\n</UNTRUSTED_REPO_DATA>`;
  return generateValidatedWithAI({
    prompt: wrapped,
    systemInstruction: GITHUB_REVIEW_PROMPT,
    schema: githubReviewSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      summary: "[DEV DEMO MODE] Evidence-grounded repository summary.",
      architectureNotes: "Analyzed directory layout and manifest files.",
      strengths: ["Repository structure parsed successfully."],
      maintainabilityRisks: ["Configure GEMINI_API_KEY for live semantic review."],
      documentationImprovements: ["Verify setup and environment documentation."],
      testingRecommendations: ["Add automated unit and integration tests."],
      portfolioRoadmap: ["Add CI workflow badges and architecture diagram."],
      interviewQuestions: ["What trade-offs did you make in the data model?"],
    }),
  });
}

export async function generateCareerRoadmapAI(input: {
  targetRole: string;
  currentSkills: string[];
  learningGoals?: string;
  resumeExcerpt?: string;
}) {
  const promptInput = `TARGET ROLE: ${input.targetRole}
DECLARED SKILLS: ${input.currentSkills.join(", ")}
LEARNING GOALS: ${input.learningGoals || "None specified"}
RESUME EXCERPT:\n${input.resumeExcerpt || "None provided"}`;

  return generateValidatedWithAI({
    prompt: promptInput,
    systemInstruction: CAREER_ROADMAP_PROMPT,
    schema: careerRoadmapSchema,
    createDemoData: ({ isMock, model, provider }) => ({
      isMock,
      model,
      provider,
      skillGapSummary: "[DEV DEMO MODE] Sample roadmap generated because AI_DEMO_MODE=true.",
      missingSkills: ["Automated Testing", "Docker"],
      weeklyPlan: [
        {
          weekNumber: 1,
          title: "Core Foundations & Type Safety",
          description: "Review TypeScript strict mode and schema validation patterns.",
          category: "SKILL",
        },
      ],
      projectSuggestions: [
        {
          title: "Tested REST API Service",
          skillsPracticed: ["TypeScript", "SQL", "Integration Tests"],
          outcome: "Deployable backend repository with CI checks.",
        },
      ],
    }),
  });
}

// Backwards-compatible aliases
export async function analyzeResume(resumeText: string) {
  return analyzeResumeWithAI(resumeText);
}

export async function matchJob(resumeText: string, jobDescription: string) {
  return matchResumeWithJobAI(resumeText, jobDescription);
}

export async function generateCoverLetter(resumeText: string, jobDescriptionText: string) {
  return generateCoverLetterAI(resumeText, { jobTitle: "Software Engineer", jobDescriptionText });
}

export async function generateInterview(resumeText: string, role: string, level: string) {
  return generateInterviewQuestionsAI(resumeText, role, level, "Mixed");
}
