export interface AssessmentQuestion {
  id: string;
  skillSlug: string;
  mode: "MCQ" | "SCENARIO";
  difficulty: "FOUNDATION" | "INTERMEDIATE" | "ADVANCED";
  topic: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface GradedQuestionResult {
  questionId: string;
  skillSlug: string;
  topic: string;
  prompt: string;
  selectedOptionIndex: number | null;
  correctOptionIndex: number;
  isCorrect: boolean;
  explanation: string;
}

const QUESTION_BANK: readonly AssessmentQuestion[] = [
  {
    id: "ts-1",
    skillSlug: "typescript",
    mode: "MCQ",
    difficulty: "FOUNDATION",
    topic: "Type Narrowing",
    prompt: "Which TypeScript pattern narrows a discriminated union safely at compile time with exhaustiveness checking?",
    options: [
      "Switch on a literal discriminant tag with an `assertNever(x: never)` default branch",
      "Cast the union directly using `as any` before property access",
      "Use `typeof value === 'object'` for every interface",
      "Disable `strictNullChecks` in tsconfig.json",
    ],
    correctOptionIndex: 0,
    explanation: "Switching on a literal discriminant tag combined with a `never` check guarantees compiler errors when a new union variant is unhandled.",
  },
  {
    id: "ts-2",
    skillSlug: "typescript",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Runtime vs Compile-Time Validation",
    prompt: "You receive an external webhook JSON payload in a TypeScript API route. What ensures runtime type safety?",
    options: [
      "Annotating `const body: WebhookPayload = await req.json()`",
      "Validating `await req.json()` against a Zod schema before accessing fields",
      "Enabling `isolatedModules: true` in tsconfig",
      "Adding JSDoc comments above the route handler",
    ],
    correctOptionIndex: 1,
    explanation: "TypeScript interfaces are erased at runtime; schema validation (such as Zod) enforces shape at runtime.",
  },
  {
    id: "ts-3",
    skillSlug: "typescript",
    mode: "MCQ",
    difficulty: "INTERMEDIATE",
    topic: "Generics & Constraints",
    prompt: "What does `<T extends { id: string }>(item: T) => item.id` enforce?",
    options: [
      "T must have at least an `id` property of type `string` while preserving extra properties of T",
      "T is stripped down to `{ id: string }` at runtime",
      "T can only be an interface and never a type alias",
      "The return type becomes `unknown`",
    ],
    correctOptionIndex: 0,
    explanation: "Generic constraints check structural compatibility (`id: string`) while keeping the full inferred type `T`.",
  },
  {
    id: "react-1",
    skillSlug: "react",
    mode: "MCQ",
    difficulty: "FOUNDATION",
    topic: "Reconciliation Keys",
    prompt: "Why is using array index as `key` problematic in dynamic sortable or filterable React lists?",
    options: [
      "It causes TypeScript syntax errors in JSX",
      "React may reuse DOM/component state across different items when order changes",
      "Keys must always be numeric integers",
      "It disables all event listeners inside list items",
    ],
    correctOptionIndex: 1,
    explanation: "Index keys tie component identity to position instead of stable item ID, misaligning local state when items are inserted or reordered.",
  },
  {
    id: "react-2",
    skillSlug: "react",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Effect Cleanup",
    prompt: "A search input triggers async `fetch` inside `useEffect` whenever `query` changes. Rapid typing causes stale responses to overwrite newer results. What is the clean fix?",
    options: [
      "Create an `AbortController` in the effect and abort it in the cleanup function",
      "Wrap `fetch` in `setTimeout(..., 0)` without cleanup",
      "Remove `query` from the dependency array",
      "Store `fetch` promises inside `window` globals",
    ],
    correctOptionIndex: 0,
    explanation: "Aborting in-flight requests (or ignoring stale flags) in the `useEffect` cleanup prevents race conditions and state updates on unmounted components.",
  },
  {
    id: "react-3",
    skillSlug: "react",
    mode: "MCQ",
    difficulty: "INTERMEDIATE",
    topic: "State Colocation",
    prompt: "When should state stay local to a child component rather than lifted to a root provider?",
    options: [
      "When only that child (or its narrow subtree) depends on the state, such as a dropdown open toggle",
      "Never — all state must be global for predictability",
      "Only when building static HTML without hooks",
      "Whenever data comes from a database",
    ],
    correctOptionIndex: 0,
    explanation: "Colocating local state avoids unnecessary parent re-renders and reduces coupling.",
  },
  {
    id: "nextjs-1",
    skillSlug: "nextjs",
    mode: "MCQ",
    difficulty: "INTERMEDIATE",
    topic: "Server vs Client Boundaries",
    prompt: "Which capability belongs strictly in a Next.js Server Component or Route Handler rather than a `'use client'` module?",
    options: [
      "Accessing database credentials and reading `process.env.JWT_SECRET`",
      "Attaching `onClick` handlers to interactive filters",
      "Using `useState` for form draft editing",
      "Rendering responsive Tailwind classes",
    ],
    correctOptionIndex: 0,
    explanation: "Client modules bundle into browser JavaScript; secrets and private database calls must remain strictly server-side.",
  },
  {
    id: "nextjs-2",
    skillSlug: "nextjs",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Dynamic Route Security",
    prompt: "An authenticated dashboard page shows personalized DB data in Next.js App Router. Which export prevents stale cached data across users?",
    options: [
      "`export const dynamic = 'force-dynamic'` combined with per-request session/user verification",
      "`export const dynamic = 'force-static'`",
      "Storing the JWT inside `localStorage` without middleware or API auth",
      "Caching the entire HTML page on a public CDN",
    ],
    correctOptionIndex: 0,
    explanation: "Per-request cookie/token validation with `force-dynamic` ensures user-scoped queries are never served from a static cache.",
  },
  {
    id: "sql-1",
    skillSlug: "sql",
    mode: "MCQ",
    difficulty: "FOUNDATION",
    topic: "Transactions & Atomicity",
    prompt: "Why should creating an extraction record and updating a parent document's status happen inside a single SQL transaction?",
    options: [
      "So partial failures roll back completely instead of leaving orphaned records or inconsistent state",
      "Because SQL cannot run more than one INSERT per connection without transactions",
      "Transactions automatically encrypt column strings",
      "They eliminate the need for database indexes",
    ],
    correctOptionIndex: 0,
    explanation: "ACID transactions guarantee all-or-nothing durability when multiple tables must stay consistent.",
  },
  {
    id: "sql-2",
    skillSlug: "sql",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Indexing & Query Plans",
    prompt: "A `JobApplication` table with 2 million rows filters frequently by `WHERE userId = ? AND status = ? ORDER BY updatedAt DESC`. Which composite index helps most?",
    options: [
      "`(userId, status, updatedAt)`",
      "Separate single-column index on `updatedAt` alone",
      "An index on the `notes` LONGTEXT column",
      "No index is needed because SELECT uses equality predicates",
    ],
    correctOptionIndex: 0,
    explanation: "Putting equality columns (`userId, status`) first followed by the sort column (`updatedAt`) lets B-tree lookup avoid full scans and filesorts.",
  },
  {
    id: "python-1",
    skillSlug: "python",
    mode: "MCQ",
    difficulty: "FOUNDATION",
    topic: "Mutable Default Arguments",
    prompt: "What bug occurs with `def add_skill(skill, items=[]): items.append(skill); return items`?",
    options: [
      "The default list `[]` is evaluated once at function definition time and shared across subsequent calls",
      "Python throws a SyntaxError immediately",
      "Lists cannot store strings when passed as defaults",
      "`append` creates a new tuple on each call",
    ],
    correctOptionIndex: 0,
    explanation: "Using `items: list[str] | None = None` and initializing `if items is None: items = []` avoids shared state across calls.",
  },
  {
    id: "python-2",
    skillSlug: "python",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Dependency Isolation",
    prompt: "Why should a Python ML microservice pin tested package versions inside its own `.venv` and `requirements.txt`?",
    options: [
      "To ensure reproducible model serialization and prevent global system package conflicts",
      "Because Python refuses to import standard library modules without a `.venv`",
      "To convert dynamic Python types into static C binaries automatically",
      "To bypass HTTPS certificate checks",
    ],
    correctOptionIndex: 0,
    explanation: "Isolated virtual environments protect exact versions of scikit-learn, numpy, and FastAPI across environments.",
  },
  {
    id: "auth-1",
    skillSlug: "authentication-security",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "IDOR Prevention",
    prompt: "An API route `/api/career-roadmap/[id]/tasks/[taskId]` receives `id` and `taskId` from URL params. What check stops cross-user data access?",
    options: [
      "Query `where: { id: taskId, roadmapId: id, userId: authenticatedUser.id }` after validating session/JWT",
      "Hide other users' IDs in the frontend sidebar component only",
      "Use CUID strings instead of sequential integers without checking `userId`",
      "Return 200 OK with empty JSON if `userId` does not match",
    ],
    correctOptionIndex: 0,
    explanation: "Server-side ownership filtering (`userId === authenticatedUser.id`) on every query prevents Insecure Direct Object Reference (IDOR) vulnerabilities.",
  },
  {
    id: "auth-2",
    skillSlug: "authentication-security",
    mode: "MCQ",
    difficulty: "INTERMEDIATE",
    topic: "OAuth 2.0 PKCE",
    prompt: "Why does OAuth 2.0 authorization code flow use PKCE (`code_challenge` + `code_verifier`) and a `state` token?",
    options: [
      "`state` defends against CSRF on the callback while PKCE binds the authorization code to the initiating client",
      "PKCE replaces TLS/HTTPS completely",
      "It shares user database passwords with Google",
      "It allows skipping redirect URI verification",
    ],
    correctOptionIndex: 0,
    explanation: "State prevents login CSRF, and PKCE ensures an intercepted code cannot be exchanged without the original secret verifier.",
  },
  {
    id: "docker-1",
    skillSlug: "docker",
    mode: "MCQ",
    difficulty: "INTERMEDIATE",
    topic: "Multi-stage Builds & Security",
    prompt: "What are two major benefits of multi-stage Dockerfiles for Node.js or Python services?",
    options: [
      "Smaller final runtime images and excluding build compilers/dev secrets from production layers",
      "Automatic SQL schema migration without database credentials",
      "Running containers as root with `--privileged` by default",
      "Replacing unit testing completely",
    ],
    correctOptionIndex: 0,
    explanation: "Multi-stage builds discard build-time dependencies, reducing image footprint and vulnerability surface.",
  },
  {
    id: "test-1",
    skillSlug: "automated-testing",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "External Provider Isolation",
    prompt: "How should automated unit tests verify AI JSON parsing, retry classifiers, and roadmap math without burning external Gemini quotas?",
    options: [
      "Inject deterministic mock transports/fixtures for Gemini responses while testing live health in separate smoke checks",
      "Call the live production LLM 50 times in every CI pull request",
      "Skip assertions whenever an API key is missing",
      "Hardcode test outputs inside production API routes",
    ],
    correctOptionIndex: 0,
    explanation: "Mocked provider transports validate parsing, retries, and edge cases deterministically with zero external flakiness or quota cost.",
  },
  {
    id: "ml-eval-1",
    skillSlug: "scikit-learn",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Data Leakage Prevention",
    prompt: "You fit a `TfidfVectorizer` or `StandardScaler` on the full dataset BEFORE running `train_test_split`. What happens?",
    options: [
      "Data leakage inflates validation metrics optimistically because test vocabulary/statistics leaked into preprocessing",
      "Training becomes mathematically guaranteed to generalize better",
      "Cross-validation automatically discards leaked features",
      "Recall drops to zero",
    ],
    correctOptionIndex: 0,
    explanation: "Transformers must always fit strictly on training folds inside a `Pipeline` and only `.transform()` validation/test folds.",
  },
  {
    id: "llm-1",
    skillSlug: "llm-engineering",
    mode: "SCENARIO",
    difficulty: "INTERMEDIATE",
    topic: "Untrusted Prompt Delimiters & Schema Checks",
    prompt: "When extracting skills from a user-uploaded document using Gemini, what protects against prompt injection inside the PDF text?",
    options: [
      "Wrap extracted text in untrusted delimiters, instruct system prompt to treat it as data only, and validate JSON strictly via Zod",
      "Concatenate document text straight into the system instruction",
      "Trust every field returned by the LLM without checking against valid enums or user confirmation",
      "Send user passwords alongside the prompt for extra context",
    ],
    correctOptionIndex: 0,
    explanation: "Isolating untrusted data plus server-side Zod schema validation and human review prevents prompt-injected overrides.",
  },
];

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a reproducible assessment question set for a target skill (falling back
 * cleanly to related foundational engineering scenarios when custom skills are chosen).
 */
export function buildAssessmentQuestions(params: {
  skillSlug: string;
  canonicalName: string;
  limit?: number;
  seed?: number;
}): AssessmentQuestion[] {
  const direct = QUESTION_BANK.filter((q) => q.skillSlug === params.skillSlug);

  let pool = [...direct];
  if (pool.length < 3) {
    // Supplement with architectural/scenario evaluation specifically scoped to this competency
    pool.push(
      {
        id: `${params.skillSlug}-arch-1`,
        skillSlug: params.skillSlug,
        mode: "SCENARIO",
        difficulty: "INTERMEDIATE",
        topic: `${params.canonicalName} Production Readiness`,
        prompt: `When introducing ${params.canonicalName} into a production SkillBridge module, which verification provides strongest evidence of real capability?`,
        options: [
          `Automated tests verifying ${params.canonicalName} behavior plus documented failure-mode handling`,
          `Installing the package dependency without tests or error handling`,
          `Copying unverified tutorial code directly without validation`,
          `Relying solely on manual smoke clicks once during development`,
        ],
        correctOptionIndex: 0,
        explanation: "Production readiness requires deterministic tests and explicit error handling.",
      },
      {
        id: `${params.skillSlug}-arch-2`,
        skillSlug: params.skillSlug,
        mode: "SCENARIO",
        difficulty: "INTERMEDIATE",
        topic: `${params.canonicalName} Debugging & Trade-offs`,
        prompt: `You encounter a performance or reliability regression in a ${params.canonicalName} workflow. What should happen first?`,
        options: [
          "Reproduce minimally with concrete measurements/logs before changing code or tuning configuration",
          "Rewrite the entire module immediately without measuring the bottleneck",
          "Suppress warnings and errors in production catch blocks",
          "Disable input validation to speed up execution",
        ],
        correctOptionIndex: 0,
        explanation: "Root-cause reproduction and measurement prevent blind regressions.",
      }
    );
  }

  if (typeof params.seed === "number") {
    const rand = mulberry32(params.seed);
    pool = [...pool].sort(() => rand() - 0.5);
  }

  return pool.slice(0, params.limit ?? 5);
}

/**
 * Deterministic scoring engine turning graded assessment answers into 0..100 score + 1..5 ordinal proficiency.
 */
export function scoreAssessmentSession(params: {
  questions: AssessmentQuestion[];
  answers: Array<{ questionId: string; selectedOptionIndex: number | null }>;
}): {
  scorePct: number;
  derivedProficiency: number; // 1..5
  correctCount: number;
  totalQuestions: number;
  weakTopics: string[];
  results: GradedQuestionResult[];
} {
  const answerMap = new Map(params.answers.map((a) => [a.questionId, a.selectedOptionIndex]));
  const results: GradedQuestionResult[] = [];
  const weakTopicsSet = new Set<string>();
  let correctCount = 0;

  for (const q of params.questions) {
    const selected = answerMap.has(q.id) ? answerMap.get(q.id) ?? null : null;
    const isCorrect = selected !== null && selected === q.correctOptionIndex;
    if (isCorrect) {
      correctCount++;
    } else {
      weakTopicsSet.add(q.topic);
    }
    results.push({
      questionId: q.id,
      skillSlug: q.skillSlug,
      topic: q.topic,
      prompt: q.prompt,
      selectedOptionIndex: selected,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const totalQuestions = Math.max(1, params.questions.length);
  const scorePct = Math.round((correctCount / totalQuestions) * 100);

  // Map percentage score cleanly onto 1..5 ordinal proficiency
  const derivedProficiency =
    scorePct >= 90 ? 5 : scorePct >= 75 ? 4 : scorePct >= 55 ? 3 : scorePct >= 30 ? 2 : 1;

  return {
    scorePct,
    derivedProficiency,
    correctCount,
    totalQuestions: params.questions.length,
    weakTopics: Array.from(weakTopicsSet),
    results,
  };
}
