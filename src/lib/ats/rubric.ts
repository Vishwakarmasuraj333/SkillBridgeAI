export interface AtsRubricComponent {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  passed: boolean;
  detail: string;
}

export interface DeterministicAtsRubric {
  totalScore: number;
  maxScore: number;
  wordCount: number;
  components: AtsRubricComponent[];
  disclaimer: string;
}

const ACTION_VERBS = [
  "built",
  "designed",
  "developed",
  "implemented",
  "engineered",
  "architected",
  "optimized",
  "reduced",
  "improved",
  "automated",
  "led",
  "launched",
  "created",
  "migrated",
  "tested",
  "deployed",
];

export function evaluateDeterministicAtsRubric(resumeText: string): DeterministicAtsRubric {
  const normalized = resumeText.replace(/\s+/g, " ").trim();
  const lower = normalized.toLowerCase();
  const words = normalized ? normalized.split(/\s+/) : [];
  const wordCount = words.length;

  const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(normalized);
  const hasPhoneOrLink =
    /(\+?\d[\d\s\-()]{7,}\d)|(github\.com|linkedin\.com|https?:\/\/)/i.test(normalized);
  const contactScore = (hasEmail ? 8 : 0) + (hasPhoneOrLink ? 7 : 0);

  const sections = ["experience", "education", "skills", "project"];
  const foundSections = sections.filter((sec) => lower.includes(sec));
  const sectionScore = Math.round((foundSections.length / sections.length) * 25);

  const lengthPassed = wordCount >= 220 && wordCount <= 1100;
  const lengthScore = lengthPassed ? 15 : wordCount >= 120 ? 9 : 4;

  const metricMatches = normalized.match(/\b\d+(?:\.\d+)?%|\b\d+\s*(?:ms|s|x|users|requests|projects|clients)\b/gi) || [];
  const metricScore = metricMatches.length >= 3 ? 20 : metricMatches.length >= 1 ? 12 : 3;

  const matchedVerbs = ACTION_VERBS.filter((verb) => new RegExp(`\\b${verb}\\b`, "i").test(lower));
  const verbScore = matchedVerbs.length >= 5 ? 15 : matchedVerbs.length >= 2 ? 9 : 3;

  const bulletCount = (resumeText.match(/^\s*[-•*]/gm) || []).length;
  const formattingScore = bulletCount >= 4 ? 10 : bulletCount >= 1 ? 6 : 3;

  const components: AtsRubricComponent[] = [
    {
      id: "contact",
      label: "Contact & Profile Links",
      score: contactScore,
      maxScore: 15,
      passed: contactScore === 15,
      detail:
        contactScore === 15
          ? "Email and phone/profile URL detected."
          : "Add both an email address and GitHub/LinkedIn/phone contact.",
    },
    {
      id: "sections",
      label: "Standard ATS Sections",
      score: sectionScore,
      maxScore: 25,
      passed: foundSections.length >= 3,
      detail: `Detected ${foundSections.length}/4 standard headings (${foundSections.join(", ") || "none"}).`,
    },
    {
      id: "length",
      label: "Content Density & Length",
      score: lengthScore,
      maxScore: 15,
      passed: lengthPassed,
      detail: `${wordCount} words detected (recommended 220–1100 words).`,
    },
    {
      id: "metrics",
      label: "Quantified Impact Metrics",
      score: metricScore,
      maxScore: 20,
      passed: metricMatches.length >= 3,
      detail: `${metricMatches.length} measurable metric indicator(s) found (e.g., %, ms, user counts).`,
    },
    {
      id: "verbs",
      label: "Strong Action Verbs",
      score: verbScore,
      maxScore: 15,
      passed: matchedVerbs.length >= 4,
      detail: `${matchedVerbs.length} engineering/action verbs matched.`,
    },
    {
      id: "structure",
      label: "Readable Bullet Structure",
      score: formattingScore,
      maxScore: 10,
      passed: bulletCount >= 4,
      detail: `${bulletCount} bulleted achievement line(s) detected.`,
    },
  ];

  const totalScore = components.reduce((acc, item) => acc + item.score, 0);

  return {
    totalScore,
    maxScore: 100,
    wordCount,
    components,
    disclaimer:
      "This rubric measures deterministic formatting, section structure, and keyword signals. Different employers use different proprietary ATS rules; this is an estimate rather than an official vendor ATS score.",
  };
}
