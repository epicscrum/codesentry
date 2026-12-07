// CodeSentry Rule Pack: Security (Pillar 08 — Security)
// -------------------------------------------------------------
import { appliesTo, isLineComment, scanLines } from "../../src/core/rule-utils.mjs";

/** Well-known credential formats (high-confidence). */
const KNOWN_TOKEN_FORMATS = [
  { name: "AWS access key", rx: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub token", rx: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: "Slack token", rx: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Stripe secret key", rx: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "Anthropic API key", rx: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { name: "OpenAI API key", rx: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { name: "Private key block", rx: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
];

export const securityRules = [
  {
    id: "hardcoded_secret",
    description: "Possible hardcoded API key, token, or private key in source",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "hardcoded_secret")) return [];
      const findings = scanLines(
        content,
        /\b(sk|pk|api[_-]?key|access[_-]?token|auth[_-]?token|token|secret|password|passwd)\s*[:=]\s*["']([A-Za-z0-9_\-+/=]{16,})["']/gi,
        (m) => ({
          rule: "hardcoded_secret",
          severity: "error",
          targetToken: m[1],
          snippet: `${m[1]} = "<REDACTED>"`,
          recommendation: "Move the secret to an environment variable or secret manager and rotate it.",
        }),
        { oncePerLine: true }
      );
      const flagged = new Set(findings.map((f) => f.meta.lineNumber));
      const lines = content.split(/\r?\n/);
      lines.forEach((line, i) => {
        if (flagged.has(i + 1)) return;
        const hit = KNOWN_TOKEN_FORMATS.find((t) => t.rx.test(line));
        if (!hit) return;
        findings.push({
          rule: "hardcoded_secret",
          severity: "error",
          targetToken: hit.name,
          snippet: `<REDACTED ${hit.name}>`,
          recommendation: `Remove the ${hit.name} from source, rotate it, and load it from the environment.`,
          meta: { lineNumber: i + 1, format: hit.name },
        });
      });
      return findings;
    },
  },
  {
    id: "eval_prohibition",
    description: "Use of eval(), new Function(), or string-based timers is forbidden",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "eval_prohibition")) return [];
      const rx = /(?<![.\w])(?:eval\s*\(|(?:new\s+)?Function\s*\(|set(?:Timeout|Interval)\s*\(\s*["'`])/g;
      return scanLines(
        content,
        rx,
        (m) => ({
          rule: "eval_prohibition",
          severity: "error",
          targetToken: m[0].trim(),
          recommendation: "Remove dynamic code execution (eval / Function / string timers); use explicit functions.",
        }),
        { skipLine: isLineComment }
      );
    },
  },
  {
    id: "dangerous_html",
    description: "dangerouslySetInnerHTML / innerHTML assignment without explicit sanitisation",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "dangerous_html")) return [];
      if (/\b(?:DOMPurify|sanitize|sanitise)\w*\s*\(/.test(content)) return [];
      return scanLines(
        content,
        /\bdangerouslySetInnerHTML\b|\.(?:innerHTML|outerHTML)\s*=(?!=)/g,
        (m) => ({
          rule: "dangerous_html",
          severity: "warn",
          targetToken: m[0].trim(),
          recommendation: "Sanitise HTML (e.g. DOMPurify) before injecting it, or render text content instead.",
        }),
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
  {
    id: "popia_pii_log",
    description: "Logging potential POPIA PII fields (email, phone, idNumber, taxNumber) via console/logger",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "popia_pii_log")) return [];
      if (/\.(?:test|spec)\.[jt]sx?$/.test(rel)) return [];
      return scanLines(
        content,
        /\b(?:console\.(?:log|info|warn|debug)|logger\.(?:info|warn|debug))\s*\([^)]*\b(?:email|phone|mobile|id_?number|vat_?number|tax_?number|sa_?id)\b/gi,
        (m) => ({
          rule: "popia_pii_log",
          severity: "warn",
          targetToken: m[0].slice(0, 40),
          recommendation: "Redact or hash PII fields before logging to remain POPIA-compliant.",
        }),
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
];

export default securityRules;
