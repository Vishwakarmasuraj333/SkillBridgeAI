import fs from "fs";
import path from "path";

const HTML_TAG_RE = /<[^>]+>/g;
const WHITESPACE_RE = /\s+/g;

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he",
  "in", "is", "it", "its", "of", "on", "that", "the", "to", "was", "were",
  "will", "with", "or", "we", "you", "your", "our", "this", "these", "those",
  "have", "had", "not", "but", "can", "all", "any", "if", "per", "via",
]);

export const SUSPICIOUS_PHRASES = [
  "wire transfer",
  "gift card",
  "registration fee",
  "training fee",
  "verification fee",
  "telegram",
  "whatsapp",
  "no interview",
  "no experience needed",
  "instant payout",
  "personal checking account",
  "cashier check",
  "crypto wallet",
  "ssn",
  "routing number",
] as const;

export const COMMON_TECH_SKILLS = [
  "python", "typescript", "javascript", "react", "next.js", "nextjs",
  "node.js", "nodejs", "fastapi", "django", "flask", "mysql", "postgresql",
  "sql", "prisma", "docker", "kubernetes", "aws", "git", "github actions",
  "ci/cd", "scikit-learn", "pandas", "numpy", "tensorflow", "pytorch",
  "tailwind", "html", "css", "rest api", "graphql", "pytest", "playwright",
  "linux",
] as const;

export function cleanMlText(text: string | null | undefined): string {
  if (!text) return "";
  return text.replace(HTML_TAG_RE, " ").replace(WHITESPACE_RE, " ").trim();
}

export function extractRiskIndicators(text: string): string[] {
  const lower = cleanMlText(text).toLowerCase();
  return SUSPICIOUS_PHRASES.filter((phrase) => lower.includes(phrase));
}

export function extractKnownSkills(text: string): string[] {
  const lower = cleanMlText(text).toLowerCase();
  const found: string[] = [];
  for (const skill of COMMON_TECH_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
    if (re.test(lower)) {
      found.push(skill);
    }
  }
  return Array.from(new Set(found)).sort();
}

function tokenizeNgrams(text: string): string[] {
  const words = cleanMlText(text)
    .toLowerCase()
    .split(/[^a-z0-9.+#/-]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  const tokens: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]} ${words[i + 1]}`);
  }
  return tokens;
}

function buildTfIdfVectors(docs: string[]): Array<Map<string, number>> {
  const tokenized = docs.map(tokenizeNgrams);
  const df = new Map<string, number>();
  for (const tokens of tokenized) {
    const seen = new Set(tokens);
    for (const tok of seen) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
  }

  const nDocs = docs.length;
  return tokenized.map((tokens) => {
    const tf = new Map<string, number>();
    for (const tok of tokens) {
      tf.set(tok, (tf.get(tok) || 0) + 1);
    }
    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [tok, count] of tf.entries()) {
      const sublinearTf = 1 + Math.log(count);
      const idf = Math.log((1 + nDocs) / (1 + (df.get(tok) || 0))) + 1;
      const weight = sublinearTf * idf;
      vec.set(tok, weight);
      normSq += weight * weight;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [tok, w] of vec.entries()) {
      vec.set(tok, w / norm);
    }
    return vec;
  });
}

function dotProduct(a: Map<string, number>, b: Map<string, number>): number {
  let sum = 0;
  for (const [k, v] of a.entries()) {
    const bv = b.get(k);
    if (bv !== undefined) sum += v * bv;
  }
  return sum;
}

export function computeSkillMatchBuiltin(resumeText: string, jobDescription: string) {
  const cleanedResume = cleanMlText(resumeText);
  const cleanedJd = cleanMlText(jobDescription);
  if (!cleanedResume || !cleanedJd) {
    throw new Error("Both resumeText and jobDescription must be non-empty.");
  }

  const [resumeVec, jdVec] = buildTfIdfVectors([cleanedResume, cleanedJd]);
  const similarity = Math.max(0, Math.min(1, dotProduct(resumeVec, jdVec)));

  const resumeSkills = new Set(extractKnownSkills(cleanedResume));
  const jdSkills = new Set(extractKnownSkills(cleanedJd));
  const matchingSkills = Array.from(jdSkills).filter((s) => resumeSkills.has(s)).sort();
  const missingSkills = Array.from(jdSkills).filter((s) => !resumeSkills.has(s)).sort();

  const skillOverlapRatio =
    jdSkills.size > 0 ? matchingSkills.length / jdSkills.size : similarity;

  const sharedTerms: Array<{ term: string; score: number }> = [];
  for (const [term, w1] of resumeVec.entries()) {
    const w2 = jdVec.get(term);
    if (w2 !== undefined) {
      sharedTerms.push({ term, score: w1 * w2 });
    }
  }
  sharedTerms.sort((a, b) => b.score - a.score);
  const topSharedTerms = sharedTerms.slice(0, 10).map((t) => t.term);

  return {
    cosineSimilarity: Number(similarity.toFixed(4)),
    similarityPercentage: Number((similarity * 100).toFixed(1)),
    skillOverlapPercentage: Number((skillOverlapRatio * 100).toFixed(1)),
    matchingSkills,
    missingSkills,
    topSharedTerms,
    engine: "builtin-ts",
    methodology:
      "TF-IDF unigram+bigram cosine similarity combined with deterministic technical skill overlap (TypeScript inference engine). Measures lexical alignment, not hiring probability.",
  };
}

interface CorpusDoc {
  text: string;
  fraudulent: 0 | 1;
}

let cachedCorpus: CorpusDoc[] | null = null;

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells;
}

function loadJobRiskCorpus(): CorpusDoc[] {
  if (cachedCorpus) return cachedCorpus;
  try {
    const csvPath = path.join(
      process.cwd(),
      "ml-service",
      "datasets",
      "job_risk_sample_fixture.csv"
    );
    const raw = fs.readFileSync(csvPath, "utf-8");
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const docs: CorpusDoc[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 7) continue;
      const combined = cleanMlText(`${cols[0]} ${cols[1]} ${cols[2]} ${cols[3]}`);
      const label = Number(cols[6]) === 1 ? 1 : 0;
      if (combined) docs.push({ text: combined, fraudulent: label });
    }
    if (docs.length > 0) {
      cachedCorpus = docs;
      return docs;
    }
  } catch {
    // Fall back to minimal embedded exemplars if CSV cannot be read
  }
  cachedCorpus = [
    {
      text: "Full Stack Software Engineer TypeScript Next.js REST APIs automated tests SQL Git",
      fraudulent: 0,
    },
    {
      text: "URGENT WORK FROM HOME EARN $5000 WEEKLY NO EXPERIENCE registration fee WhatsApp Telegram bank details",
      fraudulent: 1,
    },
  ];
  return cachedCorpus;
}

export function predictJobRiskBuiltin(params: {
  title: string;
  description: string;
  requirements?: string;
  companyProfile?: string;
}) {
  const combined = cleanMlText(
    `${params.title} ${params.description} ${params.requirements || ""} ${params.companyProfile || ""}`
  );
  if (!combined) {
    throw new Error("Job posting text cannot be empty.");
  }

  const corpus = loadJobRiskCorpus();
  const vectors = buildTfIdfVectors([...corpus.map((c) => c.text), combined]);
  const queryVec = vectors[vectors.length - 1];

  let posSimSum = 0;
  let posCount = 0;
  let negSimSum = 0;
  let negCount = 0;

  for (let i = 0; i < corpus.length; i++) {
    const sim = dotProduct(vectors[i], queryVec);
    if (corpus[i].fraudulent === 1) {
      posSimSum += sim;
      posCount++;
    } else {
      negSimSum += sim;
      negCount++;
    }
  }

  const posMean = posCount > 0 ? posSimSum / posCount : 0;
  const negMean = negCount > 0 ? negSimSum / negCount : 0;
  const indicators = extractRiskIndicators(combined);

  // Calibrated logistic score combining corpus TF-IDF separation and explicit scam signals
  const logit = (posMean - negMean) * 14 + indicators.length * 1.15 - 0.15;
  const proba = Math.max(0.01, Math.min(0.99, 1 / (1 + Math.exp(-logit))));

  const riskLevel =
    proba >= 0.7 || indicators.length >= 2
      ? "HIGH"
      : proba >= 0.4 || indicators.length === 1
      ? "MEDIUM"
      : "LOW";

  return {
    riskProbability: Number(proba.toFixed(4)),
    riskPercentage: Number((proba * 100).toFixed(1)),
    riskLevel,
    matchedIndicators: indicators,
    modelVersion: "1.0.0",
    selectedEstimator: "tfidf_centroid_logistic_ts",
    isSyntheticFixtureModel: true,
    engine: "builtin-ts",
    disclaimer:
      "Automated risk classification is an advisory signal based on text patterns and training data; always verify employer domains and never send upfront fees or banking credentials.",
  };
}
