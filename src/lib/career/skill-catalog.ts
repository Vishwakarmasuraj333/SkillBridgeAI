export type SkillCategory =
  | "FOUNDATIONS"
  | "FRONTEND"
  | "BACKEND"
  | "DATABASE"
  | "DEVOPS"
  | "SECURITY"
  | "DATA"
  | "AI_ML"
  | "TESTING"
  | "ARCHITECTURE";

export interface VerifiedResourceLink {
  title: string;
  url: string;
  provider: string;
  isFree: boolean;
  resourceType: "OFFICIAL_DOCS" | "GUIDE" | "REFERENCE";
}

export interface CanonicalSkillSpec {
  slug: string;
  canonicalName: string;
  category: SkillCategory;
  aliases: string[];
  prerequisiteSlugs: string[];
  description: string;
  resources: VerifiedResourceLink[];
}

export interface RoleRequirementSpec {
  skillSlug: string;
  importance: "REQUIRED" | "PREFERRED";
  importanceWeight: number;
  targetProficiency: number; // 1..5
  recommendedOrder: number;
  rationale: string;
}

export interface RoleTemplateSpec {
  slug: string;
  title: string;
  version: string;
  domain: string;
  description: string;
  requirements: RoleRequirementSpec[];
}

export const CANONICAL_SKILLS: readonly CanonicalSkillSpec[] = [
  {
    slug: "git",
    canonicalName: "Git",
    category: "FOUNDATIONS",
    aliases: ["git", "version control", "github git", "gitlab git"],
    prerequisiteSlugs: [],
    description: "Distributed version control, branching strategies, rebasing, and code review workflows.",
    resources: [
      { title: "Pro Git Book & Official Reference", url: "https://git-scm.com/doc", provider: "Git SCM", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "html-css",
    canonicalName: "HTML5 & CSS3",
    category: "FRONTEND",
    aliases: ["html", "html5", "css", "css3", "semantic html", "flexbox", "css grid"],
    prerequisiteSlugs: [],
    description: "Semantic markup, responsive layouts with Flexbox/Grid, and modern CSS architecture.",
    resources: [
      { title: "MDN Web Docs: HTML & CSS", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development", provider: "MDN", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "javascript",
    canonicalName: "JavaScript",
    category: "FRONTEND",
    aliases: ["js", "es6", "es2022", "ecmascript", "vanilla js", "javascript"],
    prerequisiteSlugs: ["html-css"],
    description: "Asynchronous programming, closures, DOM APIs, ES modules, and browser event loops.",
    resources: [
      { title: "MDN JavaScript Guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide", provider: "MDN", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "typescript",
    canonicalName: "TypeScript",
    category: "FRONTEND",
    aliases: ["ts", "typescript", "typed javascript"],
    prerequisiteSlugs: ["javascript"],
    description: "Static typing, generics, discriminated unions, strict null safety, and declaration design.",
    resources: [
      { title: "TypeScript Official Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html", provider: "Microsoft TypeScript", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "react",
    canonicalName: "React",
    category: "FRONTEND",
    aliases: ["reactjs", "react.js", "react hooks", "react"],
    prerequisiteSlugs: ["javascript", "html-css"],
    description: "Component composition, hooks, unidirectional state, memoization, and error boundaries.",
    resources: [
      { title: "React Official Documentation", url: "https://react.dev/learn", provider: "Meta / React", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "nextjs",
    canonicalName: "Next.js",
    category: "FRONTEND",
    aliases: ["next", "next.js", "nextjs", "app router"],
    prerequisiteSlugs: ["react", "typescript"],
    description: "App Router, Server/Client Components, streaming SSR, Route Handlers, and caching boundaries.",
    resources: [
      { title: "Next.js App Router Docs", url: "https://nextjs.org/docs", provider: "Vercel", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "tailwind-css",
    canonicalName: "Tailwind CSS",
    category: "FRONTEND",
    aliases: ["tailwind", "tailwindcss", "tailwind css"],
    prerequisiteSlugs: ["html-css"],
    description: "Utility-first design systems, responsive breakpoints, and theme tokens.",
    resources: [
      { title: "Tailwind CSS Documentation", url: "https://tailwindcss.com/docs", provider: "Tailwind Labs", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "accessibility",
    canonicalName: "Web Accessibility (WCAG)",
    category: "FRONTEND",
    aliases: ["a11y", "wcag", "accessibility", "aria", "web accessibility"],
    prerequisiteSlugs: ["html-css"],
    description: "Semantic landmarks, keyboard navigation, ARIA attributes, and color contrast standards.",
    resources: [
      { title: "WAI-ARIA & WCAG Overview", url: "https://www.w3.org/WAI/standards-guidelines/wcag/", provider: "W3C WAI", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "state-management",
    canonicalName: "Frontend State Architecture",
    category: "FRONTEND",
    aliases: ["redux", "zustand", "react query", "tanstack query", "state management"],
    prerequisiteSlugs: ["react"],
    description: "Client cache invalidation, optimistic updates, URL state, and predictable stores.",
    resources: [
      { title: "React Managing State", url: "https://react.dev/learn/managing-state", provider: "React", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "nodejs",
    canonicalName: "Node.js",
    category: "BACKEND",
    aliases: ["node", "node.js", "nodejs", "express", "expressjs"],
    prerequisiteSlugs: ["javascript"],
    description: "Event-driven server I/O, streams, worker threads, and runtime security.",
    resources: [
      { title: "Node.js Official Documentation", url: "https://nodejs.org/en/docs", provider: "OpenJS Foundation", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "python",
    canonicalName: "Python",
    category: "BACKEND",
    aliases: ["py", "python3", "python"],
    prerequisiteSlugs: [],
    description: "Clean Pythonic abstractions, typing annotations, virtual environments, and standard library.",
    resources: [
      { title: "Python 3 Official Tutorial", url: "https://docs.python.org/3/tutorial/", provider: "Python Software Foundation", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "fastapi",
    canonicalName: "FastAPI",
    category: "BACKEND",
    aliases: ["fastapi", "pydantic", "uvicorn"],
    prerequisiteSlugs: ["python", "rest-apis"],
    description: "Async Python APIs, Pydantic schema validation, OpenAPI generation, and dependency injection.",
    resources: [
      { title: "FastAPI Documentation", url: "https://fastapi.tiangolo.com/", provider: "Tiangolo / FastAPI", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "rest-apis",
    canonicalName: "REST API Design",
    category: "BACKEND",
    aliases: ["rest", "restful", "rest api", "rest apis", "http apis", "openapi"],
    prerequisiteSlugs: ["git"],
    description: "Resource modeling, idempotency, pagination, HTTP status semantics, and rate limiting.",
    resources: [
      { title: "MDN HTTP Overview", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview", provider: "MDN", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "sql",
    canonicalName: "SQL & Relational Modeling",
    category: "DATABASE",
    aliases: ["sql", "postgresql", "postgres", "mysql", "mariadb", "relational databases", "rdbms"],
    prerequisiteSlugs: [],
    description: "Normalization, joins, window functions, indexing strategies, transactions, and query plans.",
    resources: [
      { title: "PostgreSQL Official Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html", provider: "PostgreSQL", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "prisma",
    canonicalName: "Prisma ORM",
    category: "DATABASE",
    aliases: ["prisma", "prisma orm", "orm"],
    prerequisiteSlugs: ["sql", "typescript"],
    description: "Schema modeling, migrations, transactional writes, and type-safe relational queries.",
    resources: [
      { title: "Prisma Official Docs", url: "https://www.prisma.io/docs", provider: "Prisma", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "automated-testing",
    canonicalName: "Automated Testing",
    category: "TESTING",
    aliases: ["testing", "unit testing", "integration testing", "jest", "vitest", "pytest", "playwright", "automated testing", "tdd"],
    prerequisiteSlugs: ["git"],
    description: "Deterministic unit tests, contract/API integration tests, mocking, and regression suites.",
    resources: [
      { title: "Node.js Test Runner Docs", url: "https://nodejs.org/api/test.html", provider: "Node.js", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "authentication-security",
    canonicalName: "Authentication & App Security",
    category: "SECURITY",
    aliases: ["auth", "oauth", "oauth2", "jwt", "rbac", "authentication", "appsec", "application security"],
    prerequisiteSlugs: ["rest-apis"],
    description: "Session/JWT lifecycle, PKCE OAuth, RBAC, password hashing, and IDOR defense.",
    resources: [
      { title: "OWASP Top Ten Web Risks", url: "https://owasp.org/www-project-top-ten/", provider: "OWASP", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "system-design",
    canonicalName: "System Design & Scalability",
    category: "ARCHITECTURE",
    aliases: ["system design", "distributed systems", "architecture", "caching", "microservices", "queues"],
    prerequisiteSlugs: ["sql", "rest-apis"],
    description: "Bottleneck analysis, caching layers, async queues, partitioning, and failure modes.",
    resources: [
      { title: "AWS Well-Architected Reliability Pillar", url: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html", provider: "AWS Docs", isFree: true, resourceType: "REFERENCE" },
    ],
  },
  {
    slug: "docker",
    canonicalName: "Docker & Containers",
    category: "DEVOPS",
    aliases: ["docker", "containers", "dockerfile", "docker compose"],
    prerequisiteSlugs: ["linux", "git"],
    description: "Multi-stage container builds, image hardening, networking, and local compose stacks.",
    resources: [
      { title: "Docker Official Get Started Guide", url: "https://docs.docker.com/get-started/", provider: "Docker", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "linux",
    canonicalName: "Linux & Shell Scripting",
    category: "DEVOPS",
    aliases: ["linux", "bash", "unix", "shell scripting"],
    prerequisiteSlugs: [],
    description: "Process management, file permissions, networking diagnostics, and shell automation.",
    resources: [
      { title: "The Linux Documentation Project: Bash Guide", url: "https://tldp.org/LDP/Bash-Beginners-Guide/html/", provider: "TLDP", isFree: true, resourceType: "GUIDE" },
    ],
  },
  {
    slug: "ci-cd",
    canonicalName: "CI/CD Pipelines",
    category: "DEVOPS",
    aliases: ["ci/cd", "cicd", "github actions", "gitlab ci", "continuous integration"],
    prerequisiteSlugs: ["git", "automated-testing", "docker"],
    description: "Automated test gates, build artifacts, environment promotion, and secret hygiene.",
    resources: [
      { title: "GitHub Actions Documentation", url: "https://docs.github.com/en/actions", provider: "GitHub", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "kubernetes",
    canonicalName: "Kubernetes",
    category: "DEVOPS",
    aliases: ["k8s", "kubernetes", "helm"],
    prerequisiteSlugs: ["docker", "linux"],
    description: "Pod scheduling, deployments, services, ConfigMaps, health probes, and cluster RBAC.",
    resources: [
      { title: "Kubernetes Official Tutorials", url: "https://kubernetes.io/docs/tutorials/", provider: "CNCF / Kubernetes", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "terraform",
    canonicalName: "Infrastructure as Code (Terraform)",
    category: "DEVOPS",
    aliases: ["terraform", "iac", "infrastructure as code"],
    prerequisiteSlugs: ["linux", "ci-cd"],
    description: "Declarative cloud provisioning, remote state locking, and reusable modules.",
    resources: [
      { title: "HashiCorp Terraform Tutorials", url: "https://developer.hashicorp.com/terraform/tutorials", provider: "HashiCorp", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "observability",
    canonicalName: "Observability & Monitoring",
    category: "DEVOPS",
    aliases: ["observability", "monitoring", "prometheus", "grafana", "opentelemetry", "logging"],
    prerequisiteSlugs: ["docker", "linux"],
    description: "Structured logs, RED/USE metrics, distributed tracing, SLO alerts, and runbooks.",
    resources: [
      { title: "OpenTelemetry Documentation", url: "https://opentelemetry.io/docs/", provider: "CNCF / OpenTelemetry", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "statistics",
    canonicalName: "Statistics & Probability",
    category: "DATA",
    aliases: ["statistics", "probability", "hypothesis testing", "a/b testing", "bayesian"],
    prerequisiteSlugs: [],
    description: "Distributions, confidence intervals, hypothesis tests, p-values, and experimental design.",
    resources: [
      { title: "NIST Engineering Statistics Handbook", url: "https://www.itl.nist.gov/div898/handbook/", provider: "NIST", isFree: true, resourceType: "REFERENCE" },
    ],
  },
  {
    slug: "pandas",
    canonicalName: "Pandas",
    category: "DATA",
    aliases: ["pandas", "dataframes", "data wrangling"],
    prerequisiteSlugs: ["python"],
    description: "Tabular transformations, missing-data handling, merges, and time-series aggregations.",
    resources: [
      { title: "Pandas User Guide", url: "https://pandas.pydata.org/docs/user_guide/index.html", provider: "Pandas", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "numpy",
    canonicalName: "NumPy",
    category: "DATA",
    aliases: ["numpy", "vectorization", "linear algebra"],
    prerequisiteSlugs: ["python"],
    description: "N-dimensional arrays, broadcasting, and vectorized numerical computation.",
    resources: [
      { title: "NumPy Official Docs", url: "https://numpy.org/doc/stable/user/", provider: "NumPy", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "data-visualization",
    canonicalName: "Data Visualization & BI",
    category: "DATA",
    aliases: ["data visualization", "matplotlib", "seaborn", "tableau", "power bi", "recharts", "plotly"],
    prerequisiteSlugs: ["sql", "statistics"],
    description: "Clear visual encoding, cohort storytelling, dashboard KPI design, and accurate scales.",
    resources: [
      { title: "Matplotlib Official Tutorials", url: "https://matplotlib.org/stable/tutorials/index.html", provider: "Matplotlib", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "scikit-learn",
    canonicalName: "Scikit-learn & Classical ML",
    category: "AI_ML",
    aliases: ["scikit-learn", "sklearn", "machine learning", "ml", "random forest", "xgboost"],
    prerequisiteSlugs: ["python", "pandas", "numpy", "statistics"],
    description: "Pipelines, cross-validation, regression/classification, leakage prevention, and calibration.",
    resources: [
      { title: "Scikit-learn User Guide", url: "https://scikit-learn.org/stable/user_guide.html", provider: "Scikit-learn", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "model-evaluation",
    canonicalName: "ML Model Evaluation & MLOps",
    category: "AI_ML",
    aliases: ["model evaluation", "mlops", "feature engineering", "f1", "roc auc"],
    prerequisiteSlugs: ["scikit-learn"],
    description: "Precision-recall trade-offs, drift monitoring, reproducible artifacts, and baseline comparisons.",
    resources: [
      { title: "Scikit-learn Model Evaluation Docs", url: "https://scikit-learn.org/stable/modules/model_evaluation.html", provider: "Scikit-learn", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "pytorch",
    canonicalName: "PyTorch & Deep Learning",
    category: "AI_ML",
    aliases: ["pytorch", "deep learning", "neural networks", "transformers", "tensorflow"],
    prerequisiteSlugs: ["python", "numpy", "scikit-learn"],
    description: "Autograd, tensor training loops, regularization, transfer learning, and GPU profiling.",
    resources: [
      { title: "PyTorch Official Tutorials", url: "https://pytorch.org/tutorials/", provider: "PyTorch", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "llm-engineering",
    canonicalName: "LLM & RAG Engineering",
    category: "AI_ML",
    aliases: ["llm", "rag", "prompt engineering", "genai", "embeddings", "gemini api", "langchain"],
    prerequisiteSlugs: ["python", "rest-apis", "model-evaluation"],
    description: "Structured schema outputs, retrieval grounding, prompt-injection defense, and eval harnesses.",
    resources: [
      { title: "Google Gemini API Documentation", url: "https://ai.google.dev/gemini-api/docs", provider: "Google AI", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "networking-fundamentals",
    canonicalName: "Networking & TCP/IP",
    category: "SECURITY",
    aliases: ["networking", "tcp/ip", "dns", "tls", "https", "firewalls", "wireshark"],
    prerequisiteSlugs: ["linux"],
    description: "OSI layers, TLS handshakes, packet inspection, DNS security, and network segmentation.",
    resources: [
      { title: "MDN Transport Layer Security Overview", url: "https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security", provider: "MDN", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "threat-modeling",
    canonicalName: "Threat Modeling & Vulnerability Analysis",
    category: "SECURITY",
    aliases: ["threat modeling", "vulnerability management", "cve", "cvss", "pentesting", "stride", "owasp"],
    prerequisiteSlugs: ["networking-fundamentals", "authentication-security"],
    description: "STRIDE asset mapping, dependency auditing, attack-surface reduction, and triage.",
    resources: [
      { title: "OWASP Threat Modeling Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html", provider: "OWASP", isFree: true, resourceType: "OFFICIAL_DOCS" },
    ],
  },
  {
    slug: "siem-incident-response",
    canonicalName: "SIEM & Incident Response",
    category: "SECURITY",
    aliases: ["siem", "soc", "incident response", "splunk", "log analysis", "forensics"],
    prerequisiteSlugs: ["networking-fundamentals", "linux"],
    description: "Alert correlation, containment playbooks, audit trail preservation, and post-incident review.",
    resources: [
      { title: "NIST Computer Security Incident Handling Guide", url: "https://csrc.nist.gov/publications/detail/sp/800-61/rev-2/final", provider: "NIST CSRC", isFree: true, resourceType: "REFERENCE" },
    ],
  },
];

const SKILL_BY_SLUG = new Map<string, CanonicalSkillSpec>();
const ALIAS_TO_SLUG = new Map<string, string>();

for (const skill of CANONICAL_SKILLS) {
  SKILL_BY_SLUG.set(skill.slug, skill);
  ALIAS_TO_SLUG.set(skill.slug.toLowerCase(), skill.slug);
  ALIAS_TO_SLUG.set(skill.canonicalName.toLowerCase(), skill.slug);
  for (const alias of skill.aliases) {
    ALIAS_TO_SLUG.set(alias.toLowerCase(), skill.slug);
  }
}

export function slugifySkill(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/c\+\+/g, "cpp")
    .replace(/c#/g, "csharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeSkillName(raw: string): {
  slug: string;
  canonicalName: string;
  category: SkillCategory;
  matchedKnown: boolean;
  prerequisiteSlugs: string[];
  resources: VerifiedResourceLink[];
} {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const lower = cleaned.toLowerCase();

  let matchedSlug = ALIAS_TO_SLUG.get(lower);
  if (!matchedSlug) {
    const slugCandidate = slugifySkill(cleaned);
    matchedSlug = ALIAS_TO_SLUG.get(slugCandidate) || (SKILL_BY_SLUG.has(slugCandidate) ? slugCandidate : undefined);
  }

  if (matchedSlug) {
    const spec = SKILL_BY_SLUG.get(matchedSlug)!;
    return {
      slug: spec.slug,
      canonicalName: spec.canonicalName,
      category: spec.category,
      matchedKnown: true,
      prerequisiteSlugs: spec.prerequisiteSlugs,
      resources: spec.resources,
    };
  }

  return {
    slug: slugifySkill(cleaned) || "custom-skill",
    canonicalName: cleaned,
    category: "FOUNDATIONS",
    matchedKnown: false,
    prerequisiteSlugs: [],
    resources: [],
  };
}

export function getCanonicalSkillBySlug(slug: string): CanonicalSkillSpec | undefined {
  return SKILL_BY_SLUG.get(slug);
}

export const SYSTEM_ROLE_TEMPLATES: readonly RoleTemplateSpec[] = [
  {
    slug: "frontend-developer",
    title: "Frontend Developer",
    version: "1.0.0",
    domain: "Web Frontend",
    description: "Builds accessible, responsive, tested browser applications with modern TypeScript and component frameworks.",
    requirements: [
      { skillSlug: "html-css", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Semantic HTML and modern layout primitives form every UI foundation." },
      { skillSlug: "javascript", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 2, rationale: "Core browser runtime and async data handling." },
      { skillSlug: "typescript", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 3, recommendedOrder: 3, rationale: "Type-safe UI contracts catch defects before runtime." },
      { skillSlug: "react", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 3, recommendedOrder: 4, rationale: "Component model for interactive SPAs." },
      { skillSlug: "tailwind-css", importance: "PREFERRED", importanceWeight: 0.7, targetProficiency: 3, recommendedOrder: 5, rationale: "Consistent design system implementation." },
      { skillSlug: "accessibility", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 6, rationale: "Keyboard navigation, contrast, and semantic ARIA compliance." },
      { skillSlug: "automated-testing", importance: "REQUIRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 7, rationale: "Prevent visual and interactive regressions." },
      { skillSlug: "git", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 8, rationale: "Collaborative branching and PR workflows." },
    ],
  },
  {
    slug: "react-developer",
    title: "React Developer",
    version: "1.0.0",
    domain: "Web Frontend",
    description: "Specializes in React, Next.js App Router architecture, state synchronization, and UI performance.",
    requirements: [
      { skillSlug: "javascript", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Closures, promises, and module semantics underpin React rendering." },
      { skillSlug: "typescript", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 2, rationale: "Typed props, hooks, and API payloads." },
      { skillSlug: "react", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 3, rationale: "Core React rendering lifecycle, hooks, and composition." },
      { skillSlug: "nextjs", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 4, rationale: "Server Components, routing, and SSR optimization." },
      { skillSlug: "state-management", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 5, rationale: "Async server cache vs local UI state separation." },
      { skillSlug: "accessibility", importance: "PREFERRED", importanceWeight: 0.75, targetProficiency: 3, recommendedOrder: 6, rationale: "Inclusive reusable component libraries." },
      { skillSlug: "automated-testing", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 7, rationale: "Component behavior and route integration verification." },
      { skillSlug: "git", importance: "REQUIRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 8, rationale: "Team code review workflows." },
    ],
  },
  {
    slug: "full-stack-developer",
    title: "Full Stack Developer",
    version: "1.0.0",
    domain: "Full Stack Engineering",
    description: "Delivers end-to-end web products across React/Next.js UI, typed APIs, SQL schemas, auth security, and CI/Docker.",
    requirements: [
      { skillSlug: "git", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 1, rationale: "Baseline engineering version control." },
      { skillSlug: "typescript", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 2, rationale: "Unified type contracts from database to browser." },
      { skillSlug: "react", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 3, rationale: "Interactive client state and components." },
      { skillSlug: "nextjs", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 4, rationale: "Full-stack React routing and API endpoints." },
      { skillSlug: "nodejs", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 5, rationale: "Server-side execution and stream handling." },
      { skillSlug: "sql", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 3, recommendedOrder: 6, rationale: "Relational integrity, indexing, and transactions." },
      { skillSlug: "prisma", importance: "PREFERRED", importanceWeight: 0.75, targetProficiency: 3, recommendedOrder: 7, rationale: "Schema migrations and type-safe queries." },
      { skillSlug: "authentication-security", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 8, rationale: "Session security, RBAC, and tenant isolation." },
      { skillSlug: "automated-testing", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 9, rationale: "Regression coverage across APIs and business logic." },
      { skillSlug: "docker", importance: "PREFERRED", importanceWeight: 0.65, targetProficiency: 2, recommendedOrder: 10, rationale: "Reproducible local and cloud environments." },
    ],
  },
  {
    slug: "backend-developer",
    title: "Backend Developer",
    version: "1.0.0",
    domain: "Backend & Systems",
    description: "Designs resilient APIs, relational data stores, authentication boundaries, and scalable distributed services.",
    requirements: [
      { skillSlug: "git", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 1, rationale: "Team collaboration and release history." },
      { skillSlug: "nodejs", importance: "PREFERRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 2, rationale: "High-throughput JS/TS backend runtime." },
      { skillSlug: "python", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 4, recommendedOrder: 3, rationale: "Clean service logic, scripting, and data APIs." },
      { skillSlug: "rest-apis", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 4, rationale: "Contract design, error codes, and idempotency." },
      { skillSlug: "sql", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 5, rationale: "Query optimization, locks, and ACID transactions." },
      { skillSlug: "authentication-security", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 6, rationale: "AuthZ checks, input sanitization, and secret hygiene." },
      { skillSlug: "automated-testing", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 7, rationale: "Contract and failure-mode verification." },
      { skillSlug: "system-design", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 8, rationale: "Caching, queues, and fault-tolerant scaling." },
      { skillSlug: "docker", importance: "PREFERRED", importanceWeight: 0.75, targetProficiency: 3, recommendedOrder: 9, rationale: "Containerized service packaging." },
    ],
  },
  {
    slug: "data-analyst",
    title: "Data Analyst",
    version: "1.0.0",
    domain: "Analytics & BI",
    description: "Transforms operational data into rigorous SQL aggregations, statistical tests, and accurate executive metrics.",
    requirements: [
      { skillSlug: "sql", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Window functions, CTEs, and cohort queries." },
      { skillSlug: "statistics", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 2, rationale: "Hypothesis tests, bias checks, and confidence intervals." },
      { skillSlug: "python", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 3, rationale: "Repeatable data cleaning and automation." },
      { skillSlug: "pandas", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 4, recommendedOrder: 4, rationale: "DataFrame transformation and validation." },
      { skillSlug: "data-visualization", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 5, rationale: "Honest KPI design and dashboard storytelling." },
      { skillSlug: "git", importance: "PREFERRED", importanceWeight: 0.65, targetProficiency: 2, recommendedOrder: 6, rationale: "Versioned SQL queries and notebooks." },
    ],
  },
  {
    slug: "data-scientist",
    title: "Data Scientist",
    version: "1.0.0",
    domain: "Data Science",
    description: "Applies statistical modeling, feature engineering, validated ML experimentation, and reproducible evaluation.",
    requirements: [
      { skillSlug: "python", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Primary scientific and ML language." },
      { skillSlug: "sql", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 2, rationale: "Training dataset extraction without leakage." },
      { skillSlug: "statistics", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 3, rationale: "Experimental power, distributions, and uncertainty." },
      { skillSlug: "numpy", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 4, rationale: "Numerical linear algebra foundations." },
      { skillSlug: "pandas", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 4, recommendedOrder: 5, rationale: "Feature preparation and EDA." },
      { skillSlug: "scikit-learn", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 6, rationale: "Supervised/unsupervised pipelines and CV." },
      { skillSlug: "model-evaluation", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 7, rationale: "Leakage prevention, calibration, and error analysis." },
      { skillSlug: "data-visualization", importance: "PREFERRED", importanceWeight: 0.75, targetProficiency: 3, recommendedOrder: 8, rationale: "Communicating model diagnostics clearly." },
    ],
  },
  {
    slug: "ai-ml-engineer",
    title: "AI/ML Engineer",
    version: "1.0.0",
    domain: "AI & Machine Learning Systems",
    description: "Productionizes classical ML, deep learning, and structured LLM systems into low-latency audited APIs.",
    requirements: [
      { skillSlug: "python", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Production ML/AI services and tooling." },
      { skillSlug: "numpy", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 2, rationale: "Tensor and embedding math primitives." },
      { skillSlug: "pandas", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 3, rationale: "Dataset curation and evaluation slices." },
      { skillSlug: "scikit-learn", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 4, recommendedOrder: 4, rationale: "Interpretable baselines and preprocessing pipelines." },
      { skillSlug: "pytorch", importance: "PREFERRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 5, rationale: "Neural fine-tuning and inference optimization." },
      { skillSlug: "llm-engineering", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 6, rationale: "Grounded prompts, schema validation, and safety rails." },
      { skillSlug: "model-evaluation", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 7, rationale: "Offline/online eval benchmarks and regression gates." },
      { skillSlug: "fastapi", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 8, rationale: "Serving inference endpoints reliably." },
      { skillSlug: "docker", importance: "REQUIRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 9, rationale: "Reproducible model containers." },
      { skillSlug: "automated-testing", importance: "REQUIRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 10, rationale: "Contract and drift checks." },
    ],
  },
  {
    slug: "cybersecurity-analyst",
    title: "Cybersecurity Analyst",
    version: "1.0.0",
    domain: "Security Operations & AppSec",
    description: "Identifies vulnerabilities, secures network and application layers, triages SIEM alerts, and executes response playbooks.",
    requirements: [
      { skillSlug: "linux", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Host forensics, permissions, and log triage." },
      { skillSlug: "networking-fundamentals", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 2, rationale: "Traffic inspection, TLS, DNS, and firewall rules." },
      { skillSlug: "authentication-security", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 3, rationale: "OWASP Top 10, auth flaws, and access controls." },
      { skillSlug: "threat-modeling", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 4, rationale: "Prioritizing real attack paths and CVSS impact." },
      { skillSlug: "siem-incident-response", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 5, rationale: "Detection rules, alert investigation, and containment." },
      { skillSlug: "python", importance: "PREFERRED", importanceWeight: 0.75, targetProficiency: 3, recommendedOrder: 6, rationale: "Automating triage parsers and enrichment." },
      { skillSlug: "sql", importance: "PREFERRED", importanceWeight: 0.65, targetProficiency: 2, recommendedOrder: 7, rationale: "Log querying and injection prevention." },
    ],
  },
  {
    slug: "devops-engineer",
    title: "DevOps Engineer",
    version: "1.0.0",
    domain: "Platform & SRE",
    description: "Automates CI/CD pipelines, container orchestration, Infrastructure as Code, and production observability.",
    requirements: [
      { skillSlug: "linux", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 1, rationale: "Kernel, systemd, networking, and troubleshooting." },
      { skillSlug: "git", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 2, rationale: "GitOps workflows and release tagging." },
      { skillSlug: "docker", importance: "REQUIRED", importanceWeight: 1.0, targetProficiency: 4, recommendedOrder: 3, rationale: "Standardized build and runtime isolation." },
      { skillSlug: "ci-cd", importance: "REQUIRED", importanceWeight: 0.95, targetProficiency: 4, recommendedOrder: 4, rationale: "Automated tests, security gates, and zero-downtime deploys." },
      { skillSlug: "kubernetes", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 5, rationale: "Container orchestration and autoscaling." },
      { skillSlug: "terraform", importance: "REQUIRED", importanceWeight: 0.85, targetProficiency: 3, recommendedOrder: 6, rationale: "Auditable infrastructure provisioning." },
      { skillSlug: "observability", importance: "REQUIRED", importanceWeight: 0.9, targetProficiency: 3, recommendedOrder: 7, rationale: "SLOs, traces, and actionable alerting." },
      { skillSlug: "networking-fundamentals", importance: "PREFERRED", importanceWeight: 0.8, targetProficiency: 3, recommendedOrder: 8, rationale: "Ingress, DNS, TLS, and VPC routing." },
      { skillSlug: "python", importance: "PREFERRED", importanceWeight: 0.7, targetProficiency: 2, recommendedOrder: 9, rationale: "Platform automation tooling." },
    ],
  },
];

export function resolveRoleTemplateSpec(
  roleInput: string,
  customSkillNames?: string[]
): RoleTemplateSpec {
  const cleaned = roleInput.trim() || "Full Stack Developer";
  const lower = cleaned.toLowerCase();

  const exact = SYSTEM_ROLE_TEMPLATES.find(
    (r) => r.slug === slugifySkill(cleaned) || r.title.toLowerCase() === lower
  );
  if (exact) return exact;

  // Keyword match against known templates
  if (lower.includes("react")) return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "react-developer")!;
  if (lower.includes("front")) return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "frontend-developer")!;
  if (lower.includes("back") || lower.includes("api")) return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "backend-developer")!;
  if (lower.includes("analyst") && lower.includes("data")) return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "data-analyst")!;
  if (lower.includes("scientist")) return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "data-scientist")!;
  if (lower.includes("ai") || lower.includes("ml") || lower.includes("machine learning")) {
    return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "ai-ml-engineer")!;
  }
  if (lower.includes("cyber") || lower.includes("security") || lower.includes("soc")) {
    return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "cybersecurity-analyst")!;
  }
  if (lower.includes("devops") || lower.includes("sre") || lower.includes("platform")) {
    return SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "devops-engineer")!;
  }

  // User-defined custom role: map custom skills or core software engineering baseline
  if (customSkillNames && customSkillNames.length > 0) {
    const reqs: RoleRequirementSpec[] = customSkillNames.slice(0, 15).map((name, idx) => {
      const norm = normalizeSkillName(name);
      return {
        skillSlug: norm.slug,
        importance: idx < 6 ? "REQUIRED" : "PREFERRED",
        importanceWeight: idx < 6 ? 0.95 : 0.7,
        targetProficiency: 3,
        recommendedOrder: idx + 1,
        rationale: `User-specified or role-derived competency for ${cleaned}.`,
      };
    });
    return {
      slug: `custom-${slugifySkill(cleaned)}`,
      title: cleaned,
      version: "1.0.0-custom",
      domain: "Custom Role",
      description: `Custom competency framework generated for ${cleaned}.`,
      requirements: reqs,
    };
  }

  const fallback = SYSTEM_ROLE_TEMPLATES.find((r) => r.slug === "full-stack-developer")!;
  return {
    ...fallback,
    slug: `custom-${slugifySkill(cleaned)}`,
    title: cleaned,
    version: "1.0.0-adaptive",
    domain: "Custom Role",
    description: `Adaptive baseline requirements for ${cleaned}. Customize or attach a job description to tailor skills.`,
  };
}

/**
 * Extracts normalized skills mentioned in free-form job descriptions or text documents.
 */
export function extractNormalizedSkillsFromText(text: string): Array<{
  slug: string;
  canonicalName: string;
  category: SkillCategory;
}> {
  const lower = text.toLowerCase();
  const matched: Array<{ slug: string; canonicalName: string; category: SkillCategory }> = [];

  for (const skill of CANONICAL_SKILLS) {
    const patterns = [skill.canonicalName.toLowerCase(), ...skill.aliases];
    const hit = patterns.some((alias) => {
      if (alias.length <= 2) {
        return new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower);
      }
      return lower.includes(alias);
    });
    if (hit) {
      matched.push({
        slug: skill.slug,
        canonicalName: skill.canonicalName,
        category: skill.category,
      });
    }
  }

  return matched;
}
