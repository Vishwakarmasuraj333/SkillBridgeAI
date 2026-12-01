import type { FindingConfidence } from "./rubric";

export interface SecretFinding {
  ruleId: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  confidence: FindingConfidence;
  filePath: string;
  lineNumber: number;
  redactedExcerpt: string;
  remediation: string;
}

interface SecretRule {
  id: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  confidence: FindingConfidence;
  pattern: RegExp;
  remediation: string;
}

const SECRET_RULES: SecretRule[] = [
  {
    id: "aws-access-key",
    title: "Potential AWS Access Key ID",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    remediation:
      "Revoke the key in AWS IAM immediately, rotate credentials, remove it from repository history, and load secrets from runtime environment variables.",
  },
  {
    id: "github-token",
    title: "Potential GitHub Personal Access Token",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|gho_[A-Za-z0-9]{30,}|ghs_[A-Za-z0-9]{30,})\b/g,
    remediation:
      "Revoke the GitHub token in Developer Settings immediately, remove it from git history if committed, and use scoped GitHub Actions secrets instead.",
  },
  {
    id: "google-api-key",
    title: "Potential Google / Gemini API Key",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\bAIza[0-9A-Za-z\-_]{35,45}\b/g,
    remediation:
      "Restrict or rotate the API key in Google Cloud Console immediately and keep it exclusively in server-side .env.",
  },
  {
    id: "openai-key",
    title: "Potential OpenAI API Key",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g,
    remediation:
      "Revoke the exposed API key immediately, rotate it, and store keys only in server-side secrets management.",
  },
  {
    id: "stripe-key",
    title: "Potential Stripe Live Secret Key",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\bsk_live_[0-9A-Za-z]{20,}\b/g,
    remediation:
      "Roll the Stripe secret key immediately in the Stripe dashboard and purge it from repository history.",
  },
  {
    id: "slack-token",
    title: "Potential Slack API Token",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/g,
    remediation:
      "Revoke the Slack token in App Management, rotate credentials, and move it to CI/runtime secrets.",
  },
  {
    id: "private-key-header",
    title: "Private Key Material Detected",
    severity: "CRITICAL",
    confidence: "HIGH",
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    remediation:
      "Revoke the affected keypair/certificate, remove private key material from Git history, and store keys outside source control.",
  },
  {
    id: "hardcoded-db-uri",
    title: "Potential Database Credential in Connection URI",
    severity: "HIGH",
    confidence: "MEDIUM",
    pattern: /\b(?:mysql|postgres|postgresql|mongodb(?:\+srv)?|redis):\/\/[^:\s"']+:[^@\s"']{4,}@[^\s"']+/gi,
    remediation:
      "Replace embedded credentials with sanitized placeholders or CI secret expressions (${{ secrets.* }}) and rotate the exposed database password if it was real.",
  },
  {
    id: "assigned-secret-literal",
    title: "Potential Hardcoded Secret or API Token Assignment",
    severity: "MEDIUM",
    confidence: "LOW",
    pattern:
      /\b(?:JWT_SECRET|API_SECRET|CLIENT_SECRET|PRIVATE_KEY|SECRET_KEY|AUTH_TOKEN)\s*[:=]\s*["'][A-Za-z0-9+/=._-]{20,}["']/g,
    remediation:
      "Verify whether this literal is a real secret or a test fixture; if real, rotate it and reference environment variables or repository secrets instead.",
  },
];

function isPlaceholderDbLine(filePath: string, line: string): boolean {
  const lowerPath = filePath.toLowerCase();
  const lowerLine = line.toLowerCase();
  return (
    lowerPath.endsWith(".example") ||
    lowerPath.endsWith(".sample") ||
    lowerPath.includes("docs/") ||
    lowerLine.includes("password@") ||
    lowerLine.includes("username:password") ||
    lowerLine.includes("placeholder") ||
    lowerLine.includes("change-this") ||
    lowerLine.includes("${{") ||
    lowerLine.includes("${")
  );
}

function isPlaceholderAssignment(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    lower.includes("replace-with") ||
    lower.includes("example") ||
    lower.includes("placeholder") ||
    lower.includes("changeme") ||
    lower.includes("your-") ||
    lower.includes("dummy") ||
    lower.includes("fake") ||
    lower.includes("test_")
  );
}

export function redactSecretsInText(text: string): string {
  let out = text;
  for (const rule of SECRET_RULES) {
    rule.pattern.lastIndex = 0;
    out = out.replace(rule.pattern, "[REDACTED_SECRET]");
  }
  return out;
}

export function scanFileForSecrets(filePath: string, content: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > 1000) continue;

    for (const rule of SECRET_RULES) {
      if (rule.id === "hardcoded-db-uri" && isPlaceholderDbLine(filePath, line)) {
        continue;
      }
      if (rule.id === "assigned-secret-literal" && isPlaceholderAssignment(line)) {
        continue;
      }

      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        const redacted = redactSecretsInText(line).trim().slice(0, 140);
        findings.push({
          ruleId: rule.id,
          title: rule.title,
          severity: rule.severity,
          confidence: rule.confidence,
          filePath,
          lineNumber: i + 1,
          redactedExcerpt: redacted,
          remediation: rule.remediation,
        });
      }
    }
  }

  return findings;
}
