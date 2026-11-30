export interface SecretFinding {
  ruleId: string;
  title: string;
  severity: "CRITICAL" | "WARNING";
  filePath: string;
  lineNumber: number;
  redactedExcerpt: string;
  remediation: string;
}

interface SecretRule {
  id: string;
  title: string;
  severity: "CRITICAL" | "WARNING";
  pattern: RegExp;
  remediation: string;
}

const SECRET_RULES: SecretRule[] = [
  {
    id: "aws-access-key",
    title: "Potential AWS Access Key ID",
    severity: "CRITICAL",
    pattern: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    remediation: "Revoke the key in AWS IAM immediately, rotate credentials, and move secrets to environment variables.",
  },
  {
    id: "github-token",
    title: "Potential GitHub Personal Access Token",
    severity: "CRITICAL",
    pattern: /\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|gho_[A-Za-z0-9]{30,})\b/g,
    remediation: "Revoke the GitHub token in Developer Settings and use scoped OAuth or repository secrets instead.",
  },
  {
    id: "google-api-key",
    title: "Potential Google / Gemini API Key",
    severity: "CRITICAL",
    pattern: /\bAIza[0-9A-Za-z\-_]{35,45}\b/g,
    remediation: "Restrict or rotate the API key in Google Cloud Console and keep it exclusively in server-side .env.",
  },
  {
    id: "openai-key",
    title: "Potential OpenAI API Key",
    severity: "CRITICAL",
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g,
    remediation: "Revoke the exposed API key and store keys in server-only secrets management.",
  },
  {
    id: "stripe-key",
    title: "Potential Stripe Live Secret Key",
    severity: "CRITICAL",
    pattern: /\bsk_live_[0-9A-Za-z]{20,}\b/g,
    remediation: "Roll the Stripe secret key immediately in the Stripe dashboard.",
  },
  {
    id: "private-key-header",
    title: "Private Key Material Detected",
    severity: "CRITICAL",
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
    remediation: "Remove private key material from Git history and rotate the affected certificate/key pair.",
  },
  {
    id: "hardcoded-db-uri",
    title: "Potential Database Credential in Connection URI",
    severity: "WARNING",
    pattern: /\b(?:mysql|postgres|postgresql|mongodb(?:\+srv)?):\/\/[^:\s"']+:[^@\s"']{4,}@[^\s"']+/gi,
    remediation: "Replace embedded credentials with placeholder templates in docs and load DATABASE_URL from runtime env.",
  },
];

export function redactSecretsInText(text: string): string {
  let out = text;
  for (const rule of SECRET_RULES) {
    out = out.replace(rule.pattern, "[REDACTED_SECRET]");
  }
  return out;
}

export function scanFileForSecrets(filePath: string, content: string): SecretFinding[] {
  // Ignore example/template env files for DB placeholder warnings unless real key formats appear
  const findings: SecretFinding[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > 1000) continue;
    for (const rule of SECRET_RULES) {
      if (
        rule.id === "hardcoded-db-uri" &&
        (filePath.endsWith(".example") ||
          line.includes("PASSWORD") ||
          line.includes("password@") ||
          line.includes("placeholder"))
      ) {
        continue;
      }
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        const redacted = redactSecretsInText(line).trim().slice(0, 140);
        findings.push({
          ruleId: rule.id,
          title: rule.title,
          severity: rule.severity,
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
