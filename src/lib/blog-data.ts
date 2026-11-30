export interface BlogArticle {
  slug: string;
  title: string;
  category: "Resume & ATS" | "GitHub & Engineering" | "Interview Prep" | "Machine Learning" | "Job Safety";
  publishedAt: string;
  summary: string;
  sections: Array<{
    heading: string;
    body: string[];
  }>;
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "how-ats-resume-screening-works",
    title: "How ATS Resume Screening Works (And What Formatting Checks Actually Measure)",
    category: "Resume & ATS",
    publishedAt: "2026-11-10",
    summary:
      "A practical breakdown of how Applicant Tracking Systems parse text, why multi-column PDFs can fail extraction, and how to separate deterministic formatting checks from recruiter judgment.",
    sections: [
      {
        heading: "Text Extraction Comes Before Keyword Matching",
        body: [
          "Most Applicant Tracking Systems convert uploaded PDF or DOCX files into plain text before indexing fields such as job titles, dates, education, and technical skills.",
          "Complex floating text boxes, scanned images without OCR, or decorative icons can scramble reading order or omit contact details altogether.",
        ],
      },
      {
        heading: "Why No Third-Party Tool Knows an Employer's Exact Score",
        body: [
          "Each employer configures custom screening questions, knockout criteria, and recruiter search queries. Any tool claiming to show an exact universal ATS percentage is estimating.",
          "In SkillBridge AI, we explicitly separate deterministic structure checks (standard headings, contact links, word density, measurable metrics) from AI semantic suggestions.",
        ],
      },
      {
        heading: "Practical Checklist Before Submitting",
        body: [
          "Use clear standard headings (Experience, Projects, Skills, Education), verify that your PDF text is selectable, and include measurable outcomes without exaggerating responsibilities.",
        ],
      },
    ],
  },
  {
    slug: "building-a-software-developer-resume",
    title: "Building a Software Developer Resume Grounded in Verifiable Evidence",
    category: "Resume & ATS",
    publishedAt: "2026-11-12",
    summary:
      "How students and early-career engineers can present technical stacks, architecture trade-offs, and testing practices clearly without keyword stuffing.",
    sections: [
      {
        heading: "Pair Every Claimed Technology With Context",
        body: [
          "Listing 30 frameworks in a single comma-separated block tells reviewers very little. Instead, connect key technologies directly to bullet points in your experience or project entries.",
          "For example, describe what API endpoint you built, how you validated input, and how you verified behavior with automated tests.",
        ],
      },
      {
        heading: "Highlight Engineering Hygiene",
        body: [
          "Mentioning schema migrations, authentication boundaries, error handling, and CI checks demonstrates production engineering habits that stand out during technical screening.",
        ],
      },
    ],
  },
  {
    slug: "preparing-for-technical-interviews",
    title: "Preparing for Technical Interviews With Structured Rubrics",
    category: "Interview Prep",
    publishedAt: "2026-11-14",
    summary:
      "Move beyond memorizing trivia by structuring project walkthroughs, trade-off explanations, and behavioral answers around clear evaluation criteria.",
    sections: [
      {
        heading: "The Four Dimensions Interviewers Evaluate",
        body: [
          "Technical interviews typically test problem framing, correctness under edge cases, system trade-offs, and communication clarity.",
          "When explaining a project from your resume, cover the problem constraint, data model or algorithm choice, failure handling, and how you tested it.",
        ],
      },
      {
        heading: "Practicing With Written and Spoken Answers",
        body: [
          "Drafting your explanation concisely helps remove filler words and uncover gaps in your own understanding before live technical rounds.",
        ],
      },
    ],
  },
  {
    slug: "improving-a-github-portfolio",
    title: "Improving a GitHub Portfolio: Documentation, Tests, and Secret Hygiene",
    category: "GitHub & Engineering",
    publishedAt: "2026-11-18",
    summary:
      "What technical reviewers actually look for when opening a candidate's GitHub repository—and why stars alone are a poor proxy for engineering skill.",
    sections: [
      {
        heading: "First 60 Seconds in a Repository",
        body: [
          "Reviewers typically inspect the README, folder layout, package manifests, test directory, and CI workflow configuration first.",
          "A repository with clear setup instructions, an accurate .env.example template, and passing unit tests communicates reliability far better than inflated commit counts.",
        ],
      },
      {
        heading: "Never Commit Real .env Files or API Keys",
        body: [
          "Even temporary test keys committed to a public repository can remain in Git history. Always keep .env in .gitignore and rotate any accidentally exposed credentials immediately.",
        ],
      },
    ],
  },
  {
    slug: "understanding-ml-evaluation-metrics",
    title: "Understanding ML Evaluation Metrics: Precision, Recall, F1, and Data Leakage",
    category: "Machine Learning",
    publishedAt: "2026-11-22",
    summary:
      "Why accuracy misleads on imbalanced classification datasets, how train/test leakage invalidates benchmarks, and how to read confusion matrices honestly.",
    sections: [
      {
        heading: "Why Accuracy Fails on Imbalanced Datasets",
        body: [
          "If 95% of job postings in a dataset are legitimate and 5% are fraudulent, a naive classifier predicting 'legitimate' every time achieves 95% accuracy while catching zero scams.",
          "Reporting Precision, Recall, F1-score, PR-AUC, and the full confusion matrix reveals how well the model detects the minority class.",
        ],
      },
      {
        heading: "Preventing Preprocessing Leakage",
        body: [
          "TF-IDF vocabularies, scalers, and imputers must always be fit strictly on the training split after stratified train/test partitioning—never on the full dataset.",
        ],
      },
    ],
  },
  {
    slug: "detecting-suspicious-job-and-internship-offers",
    title: "Detecting Suspicious Job and Internship Offers Online",
    category: "Job Safety",
    publishedAt: "2026-11-26",
    summary:
      "Common red flags in fraudulent job and internship listings—and how text classification models assist human verification.",
    sections: [
      {
        heading: "Common Financial and Communication Red Flags",
        body: [
          "Be cautious of postings requesting upfront training or equipment fees, check-cashing or wire-transfer tasks, personal banking credentials, or interviews conducted exclusively via unverified messaging apps.",
        ],
      },
      {
        heading: "Human Verification Always Comes First",
        body: [
          "Automated ML classifiers surface statistical text patterns and known risk indicators, but cannot replace checking an employer's official careers domain and verifiable corporate identity.",
        ],
      },
    ],
  },
];

export function estimateReadingTimeMinutes(article: BlogArticle): number {
  const words = article.sections
    .flatMap((s) => [s.heading, ...s.body])
    .join(" ")
    .trim()
    .split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 180));
}
