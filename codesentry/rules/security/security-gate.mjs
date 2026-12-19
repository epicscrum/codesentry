// CodeSentry Rule Pack: Phase 4 Security Gate (18 Static Rules)
// -------------------------------------------------------------
// Implements EPIC-CS-006 per EpicScrum's phase4-security-gate-spec.md.
// Severity mapping:
//   P0 blocker -> severity: "error", meta.gateSeverity: "P0"
//   P1 blocker/CI/rules lint -> severity: "error", meta.gateSeverity: "P1"
//   P2 rules lint/check -> severity: "warn", meta.gateSeverity: "P2"

import fs from "node:fs";
import path from "node:path";
import { appliesTo, isLineComment, ruleOptions, scanLines } from "../../src/core/rule-utils.mjs";

const USE_SERVER_RX = /^\s*["']use server["']\s*;?/m;
const DEFAULT_AUTH_GUARD_NAMES = [
  "requireAuth",
  "requireSession",
  "requireUser",
  "requireAdmin",
  "requireOperator",
  "requireBusinessAccess",
  "getServerSession",
  "getSession",
  "verifySession",
  "verifyIdToken",
  "verifyCronSecret",
  "verifyToken",
  "assertAuth",
  "assertRole",
  "assertTenant",
  "withAuth",
  "authGuard",
];

const SECRET_ENV_NAME_RX = /(?:SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|PASSWORD|PASSWD|CREDENTIAL|SIGNING_?KEY|WEBHOOK_?KEY|DSN)/;

function readRepoFile(ctx, relPath) {
  try {
    const abs = path.join(ctx.repoRoot, relPath);
    if (!fs.existsSync(abs)) return null;
    return fs.readFileSync(abs, "utf8");
  } catch {
    return null;
  }
}

function lineNumberAt(content, index) {
  return content.slice(0, index).split(/\r?\n/).length;
}

/**
 * Extract the body text of a function starting near `openBraceIndex`.
 * Uses simple brace counting (sufficient for static guard checks).
 */
function extractBlockBody(content, openBraceIndex) {
  let depth = 0;
  for (let i = openBraceIndex; i < content.length; i++) {
    const ch = content[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return content.slice(openBraceIndex, i + 1);
    }
  }
  return content.slice(openBraceIndex);
}

/**
 * Extract top-level `env` secret/variable names declared in `apphosting.yaml`.
 */
function parseAppHostingEnvNames(yaml) {
  const names = new Set();
  const lines = yaml.split(/\r?\n/);
  let inEnv = false;
  let envIndent = -1;
  for (const line of lines) {
    if (/^\s*#/.test(line) || line.trim() === "") continue;
    const indent = line.match(/^(\s*)/)[1].length;
    if (/^env\s*:/.test(line.trim()) && indent === 0) {
      inEnv = true;
      envIndent = indent;
      continue;
    }
    if (inEnv && indent <= envIndent && !line.trim().startsWith("-")) {
      inEnv = false;
    }
    if (inEnv) {
      const varMatch = line.match(/-\s*variable\s*:\s*([A-Z0-9_]+)/i) || line.match(/^\s*variable\s*:\s*([A-Z0-9_]+)/i);
      const secMatch = line.match(/^\s*secret\s*:\s*([A-Z0-9_-]+)/i);
      if (varMatch) names.add(varMatch[1]);
      if (secMatch) names.add(secMatch[1]);
    }
  }
  return names;
}

/**
 * Extract `allow <ops>: if <expr>;` statements from a rules file.
 */
function parseAllowStatements(content) {
  const statements = [];
  const rx = /\ballow\s+([^:;]+)\s*:\s*([^;]*);/gs;
  let m;
  while ((m = rx.exec(content)) !== null) {
    statements.push({
      operations: m[1].trim(),
      condition: m[2].trim(),
      line: lineNumberAt(content, m.index),
      raw: m[0].trim().slice(0, 220),
    });
  }
  return statements;
}

export const securityGateRules = [
  // ── 1. P0 blocker ─────────────────────────────────────────────
  {
    id: "use-server-export-auth-required",
    description: "Every export async function inside a 'use server' file must call a verified session/token guard or appear in an explicit public allowlist",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "use-server-export-auth-required")) return [];
      if (!USE_SERVER_RX.test(content)) return [];
      const opts = ruleOptions(ctx, "use-server-export-auth-required");
      const allowlist = new Set(opts.allowlist ?? []);
      const guards = [...DEFAULT_AUTH_GUARD_NAMES, ...(opts.guards ?? [])];
      const guardRx = new RegExp(`\\b(?:${guards.join("|")})\\s*\\(`);

      const findings = [];
      const exportRx = /export\s+async\s+function\s+([A-Za-z_$][\w$]*)\s*\(/g;
      let m;
      while ((m = exportRx.exec(content)) !== null) {
        const fnName = m[1];
        if (allowlist.has(fnName) || allowlist.has(`${rel}#${fnName}`)) continue;
        const braceIdx = content.indexOf("{", m.index);
        if (braceIdx === -1) continue;
        const body = extractBlockBody(content, braceIdx);
        if (guardRx.test(body)) continue;
        findings.push({
          rule: "use-server-export-auth-required",
          severity: "error",
          targetToken: fnName,
          snippet: m[0].trim(),
          recommendation: `Call a verified session/token guard inside server action "${fnName}" or add it to rules["use-server-export-auth-required"].allowlist.`,
          meta: { lineNumber: lineNumberAt(content, m.index), gateSeverity: "P0" },
        });
      }
      return findings;
    },
  },

  // ── 2. P1 blocker ─────────────────────────────────────────────
  {
    id: "no-hardcoded-secret-or-cron-fallback",
    description: "Disallow process.env.<SECRET> || process.env.CRON_SECRET and dev fallback secret literals even when NODE_ENV gated",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "no-hardcoded-secret-or-cron-fallback")) return [];
      const findings = [];
      // Fallback to CRON_SECRET
      findings.push(
        ...scanLines(
          content,
          /process\.env\.([A-Z0-9_]+)\s*(?:\|\||\?\?)\s*process\.env\.CRON_SECRET\b/g,
          (m) => {
            if (m[1] === "CRON_SECRET") return null;
            return {
              rule: "no-hardcoded-secret-or-cron-fallback",
              severity: "error",
              targetToken: m[0],
              recommendation: "Fail closed when the dedicated secret is missing; never fall back to CRON_SECRET.",
              meta: { gateSeverity: "P1" },
            };
          },
          { skipLine: isLineComment }
        )
      );
      // Dev fallback literals
      findings.push(
        ...scanLines(
          content,
          /process\.env\.[A-Z0-9_]+\s*(?:\|\||\?\?)\s*["']((?:dev-local-[^"']*|changeme|test-secret|dev-secret|local-secret|insecure-[^"']*))["']/gi,
          (m) => ({
            rule: "no-hardcoded-secret-or-cron-fallback",
            severity: "error",
            targetToken: m[1],
            recommendation: "Remove hardcoded fallback secret literals (even when gated by NODE_ENV); fail closed when unset.",
            meta: { gateSeverity: "P1" },
          }),
          { skipLine: isLineComment }
        )
      );
      // Standalone known weak dev literal assigned to a secret variable
      findings.push(
        ...scanLines(
          content,
          /\b\w*(?:secret|token|key)\w*\s*[:=]\s*["']((?:dev-local-[^"']*|changeme|test-secret))["']/gi,
          (m) => ({
            rule: "no-hardcoded-secret-or-cron-fallback",
            severity: "error",
            targetToken: m[1],
            recommendation: "Remove dev fallback secret literals; load secrets strictly from environment / secret manager.",
            meta: { gateSeverity: "P1" },
          }),
          { skipLine: isLineComment, oncePerLine: true }
        )
      );
      return findings;
    },
  },

  // ── 3. P1 CI check (global) ───────────────────────────────────
  {
    id: "apphosting-secret-parity",
    global: true,
    description: "Every server process.env.* secret name must be bound in apphosting.yaml or marked optional-fail-closed",
    scan(_content, _rel, ctx) {
      if (!ctx || ctx.ruleOptions?.("apphosting-secret-parity")?.disabled) return [];
      const yaml = readRepoFile(ctx, "apphosting.yaml");
      if (yaml === null) return [];
      const opts = ruleOptions(ctx, "apphosting-secret-parity");
      const optional = new Set(opts.optionalSecrets ?? []);
      const declared = parseAppHostingEnvNames(yaml);
      const findings = [];
      const seen = new Set();

      for (const target of ctx.listTargetFiles()) {
        const rel = ctx.relative(target.file);
        if (ctx.isTestFile?.(rel)) continue;
        const content = ctx.readFile(target.file);
        if (content == null) continue;
        const rx = /\bprocess\.env\.([A-Z][A-Z0-9_]*)\b/g;
        let m;
        while ((m = rx.exec(content)) !== null) {
          const name = m[1];
          if (!SECRET_ENV_NAME_RX.test(name)) continue;
          if (declared.has(name) || optional.has(name) || seen.has(name)) continue;
          seen.add(name);
          findings.push({
            rule: "apphosting-secret-parity",
            severity: "error",
            targetToken: name,
            snippet: `process.env.${name} (${rel}:${lineNumberAt(content, m.index)})`,
            recommendation: `Bind "${name}" in apphosting.yaml (and provision in Secret Manager), or add it to rules["apphosting-secret-parity"].optionalSecrets if optional-fail-closed.`,
            meta: { file: rel, lineNumber: lineNumberAt(content, m.index), gateSeverity: "P1" },
          });
        }
      }
      return findings;
    },
  },

  // ── 4. P1 blocker ─────────────────────────────────────────────
  {
    id: "no-embed-secret-for-admin-auth",
    description: "Forbid embed JWT secrets in /api/v1/admin/** and operator-session* modules",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "no-embed-secret-for-admin-auth")) return [];
      if (!/(?:^|\/)api\/v\d+\/admin\//i.test(rel) && !/operator-session/i.test(rel)) {
        return [];
      }
      return scanLines(
        content,
        /\b(EMBED_JWT_SECRET|EMBED_SECRET|embedJwtSecret|embedSecret|embed_secret)\b/g,
        (m) => ({
          rule: "no-embed-secret-for-admin-auth",
          severity: "error",
          targetToken: m[1],
          recommendation: "Use a dedicated admin/operator signing secret; never reuse the embed JWT secret for admin or operator auth.",
          meta: { gateSeverity: "P1" },
        }),
        { skipLine: isLineComment, oncePerLine: true }
      );
    },
  },

  // ── 5. P1 rules lint (global) ─────────────────────────────────
  {
    id: "firestore-issued-doc-status-guard",
    global: true,
    description: "Issued-document Firestore rules must protect line/VAT/date fields and prevent status downgrade out of ['Sent', 'Paid']",
    scan(_content, _rel, ctx) {
      if (!ctx || ctx.ruleOptions?.("firestore-issued-doc-status-guard")?.disabled) return [];
      const rules = readRepoFile(ctx, "firestore.rules");
      if (rules === null) return [];
      if (!/['"](?:Sent|Paid)['"]/.test(rules)) return [];

      const findings = [];
      const hasStatusDowngradeGuard =
        /resource\.data\.status\s+in\s+\[[^\]]*['"]Sent['"][^\]]*['"]Paid['"][^\]]*\]/.test(rules) ||
        /resource\.data\.status\s+in\s+\[[^\]]*['"]Paid['"][^\]]*['"]Sent['"][^\]]*\]/.test(rules) ||
        /request\.resource\.data\.status\s*==\s*resource\.data\.status/.test(rules);
      const hasImmutableFieldGuard =
        /affectedKeys\s*\(\s*\)\s*\.hasAny\s*\(/.test(rules) ||
        /diff\s*\(\s*resource\.data\s*\)/.test(rules);

      if (!hasStatusDowngradeGuard) {
        findings.push({
          rule: "firestore-issued-doc-status-guard",
          severity: "error",
          targetToken: "firestore.rules",
          snippet: "Issued document status transition guard missing for ['Sent', 'Paid']",
          recommendation: "Add an update guard preventing status downgrade out of ['Sent', 'Paid'] in firestore.rules.",
          meta: { gateSeverity: "P1" },
        });
      }
      if (!hasImmutableFieldGuard) {
        findings.push({
          rule: "firestore-issued-doc-status-guard",
          severity: "error",
          targetToken: "firestore.rules",
          snippet: "Issued document immutable field guard (diff().affectedKeys()) missing",
          recommendation: "Protect line, VAT, and date fields on issued documents using diff(resource.data).affectedKeys().",
          meta: { gateSeverity: "P1" },
        });
      }
      return findings;
    },
  },

  // ── 6. P1 rules lint (global) ─────────────────────────────────
  {
    id: "storage-rules/write-with-request-resource",
    global: true,
    description: "Flag Storage allow write: rules referencing request.resource (must split create, update vs delete)",
    scan(_content, _rel, ctx) {
      if (!ctx || ctx.ruleOptions?.("storage-rules/write-with-request-resource")?.disabled) return [];
      const rules = readRepoFile(ctx, "storage.rules");
      if (rules === null) return [];
      const findings = [];
      for (const stmt of parseAllowStatements(rules)) {
        if (/\bwrite\b/.test(stmt.operations) && /\brequest\.resource\b/.test(stmt.condition)) {
          findings.push({
            rule: "storage-rules/write-with-request-resource",
            severity: "error",
            targetToken: "storage.rules",
            snippet: stmt.raw,
            recommendation: "Split `allow write:` into `allow create, update:` (where request.resource exists) and `allow delete:` (where request.resource is null).",
            meta: { lineNumber: stmt.line, gateSeverity: "P1" },
          });
        }
      }
      return findings;
    },
  },

  // ── 7. P2 rules lint (global) ─────────────────────────────────
  {
    id: "storage-rules/missing-size-gt-zero",
    global: true,
    description: "Flag request.resource.size upper-bound checks without a > 0 check",
    scan(_content, _rel, ctx) {
      if (!ctx || ctx.ruleOptions?.("storage-rules/missing-size-gt-zero")?.disabled) return [];
      const rules = readRepoFile(ctx, "storage.rules");
      if (rules === null) return [];
      const findings = [];
      for (const stmt of parseAllowStatements(rules)) {
        if (/request\.resource\.size\s*<=?/.test(stmt.condition) && !/request\.resource\.size\s*>\s*0/.test(stmt.condition)) {
          findings.push({
            rule: "storage-rules/missing-size-gt-zero",
            severity: "warn",
            targetToken: "storage.rules",
            snippet: stmt.raw,
            recommendation: "Add `request.resource.size > 0` alongside upper-bound size checks to reject empty uploads.",
            meta: { lineNumber: stmt.line, gateSeverity: "P2" },
          });
        }
      }
      return findings;
    },
  },

  // ── 8. P2 ─────────────────────────────────────────────────────
  {
    id: "webhooks/billing-replay-guard",
    description: "Flag unconditional billing_status / plan_tier writes outside an isNewest / monotonic timestamp guard",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "webhooks/billing-replay-guard")) return [];
      if (!/webhook/i.test(rel)) return [];
      if (!/\b(?:billing_status|plan_tier)\b/.test(content)) return [];
      if (/\b(?:isNewest|lastEventAt|eventTimestamp|webhook_?timestamp|occurredAt)\b/.test(content)) {
        return [];
      }
      return scanLines(
        content,
        /\b(billing_status|plan_tier)\s*:/g,
        (m) => ({
          rule: "webhooks/billing-replay-guard",
          severity: "warn",
          targetToken: m[1],
          recommendation: "Guard billing_status/plan_tier mutations with an isNewest / monotonic timestamp check to prevent webhook replay downgrades.",
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment, oncePerLine: true }
      );
    },
  },

  // ── 9. P2 ─────────────────────────────────────────────────────
  {
    id: "webhooks/strict-subaccount-check",
    description: "Flag truthy-guarded payment verification checks (if (verified.currency && ...) / subaccountCode)",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "webhooks/strict-subaccount-check")) return [];
      if (!/webhook|payment/i.test(rel)) return [];
      return scanLines(
        content,
        /\bif\s*\(\s*verified\.(currency|subaccountCode)\s*&&/g,
        (m) => ({
          rule: "webhooks/strict-subaccount-check",
          severity: "warn",
          targetToken: `verified.${m[1]}`,
          recommendation: `Validate verified.${m[1]} unconditionally (reject missing/empty values) instead of truthy-guarding the comparison.`,
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment }
      );
    },
  },

  // ── 10. P2 ────────────────────────────────────────────────────
  {
    id: "firestore/doc-id-from-external",
    description: "Flag .doc(<var>) in webhook handlers/services lacking '/' and length guards",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "firestore/doc-id-from-external")) return [];
      if (!/webhook/i.test(rel)) return [];
      const hasSlashGuard = /\.includes\s*\(\s*["']\/["']\s*\)|\/\\\/|\bencodeURIComponent\b|sanitizeDocId/.test(content);
      const hasLengthGuard = /\.length\s*[<>]=?\s*\d+/.test(content);
      if (hasSlashGuard && hasLengthGuard) return [];
      return scanLines(
        content,
        /\.doc\s*\(\s*([A-Za-z_$][\w$.]*)\s*\)/g,
        (m) => ({
          rule: "firestore/doc-id-from-external",
          severity: "warn",
          targetToken: m[1],
          recommendation: "Validate external Firestore document IDs against '/' path traversal and max length before passing them to .doc(...).",
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment }
      );
    },
  },

  // ── 11. P2 ────────────────────────────────────────────────────
  {
    id: "cron/missing-atomic-claim",
    description: "Flag batch cron drain loops querying queued/pending without a per-item transaction or .create() claim",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "cron/missing-atomic-claim")) return [];
      if (!/(?:^|\/)crons?(?:\/|$|\.)|(?:^|[-_.])cron(?:[-_.]|$)/i.test(rel)) return [];
      if (!/["'](?:queued|pending)["']/.test(content)) return [];
      if (/\b(?:runTransaction|\.create\s*\()/.test(content)) return [];
      return scanLines(
        content,
        /["'](queued|pending)["']/g,
        (m) => ({
          rule: "cron/missing-atomic-claim",
          severity: "warn",
          targetToken: m[1],
          recommendation: "Claim each queued/pending item atomically via runTransaction or .create() before processing to avoid duplicate execution.",
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment, oncePerLine: true }
      );
    },
  },

  // ── 12. P2 ────────────────────────────────────────────────────
  {
    id: "public-serializer/denylist-block",
    description: "Block sensitive fields (payment_token, pin_attempts, pin_locked) and flag broad prefix allowlists in public/logged-out serializers",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "public-serializer/denylist-block")) return [];
      if (!/public|serializ/i.test(rel)) return [];
      const findings = [];
      findings.push(
        ...scanLines(
          content,
          /\b(payment_token|pin_attempts|pin_locked)\b/g,
          (m) => ({
            rule: "public-serializer/denylist-block",
            severity: "warn",
            targetToken: m[1],
            recommendation: `Never expose "${m[1]}" in a public/logged-out serializer.`,
            meta: { gateSeverity: "P2" },
          }),
          { skipLine: isLineComment, oncePerLine: true }
        )
      );
      findings.push(
        ...scanLines(
          content,
          /(?:\.startsWith\s*\(\s*["'](business_|default_|enable_)["']\s*\)|["'](business_|default_|enable_)["'])/g,
          (m) => ({
            rule: "public-serializer/denylist-block",
            severity: "warn",
            targetToken: m[1] || m[2],
            recommendation: "Replace broad prefix allowlists with explicit per-field allowlisting in public serializers.",
            meta: { gateSeverity: "P2" },
          }),
          { skipLine: isLineComment, oncePerLine: true }
        )
      );
      return findings;
    },
  },

  // ── 13. P2 ────────────────────────────────────────────────────
  {
    id: "cookie-maxage-seconds",
    description: "Flag cookies.set(..., { maxAge: <expr> }) where <expr> references Ms/expiresIn or multiplies by 1000",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "cookie-maxage-seconds")) return [];
      if (!/cookies\.set\s*\(/.test(content)) return [];
      return scanLines(
        content,
        /\bmaxAge\s*:\s*([^,}\n]+)/g,
        (m) => {
          const expr = m[1];
          if (!/(?:Ms\b|expiresIn|\*\s*1000\b|1000\s*\*)/.test(expr)) return null;
          return {
            rule: "cookie-maxage-seconds",
            severity: "warn",
            targetToken: expr.trim(),
            recommendation: "HTTP cookie maxAge expects seconds, not milliseconds. Convert ms values by dividing by 1000.",
            meta: { gateSeverity: "P2" },
          };
        },
        { skipLine: isLineComment }
      );
    },
  },

  // ── 14. P2 ────────────────────────────────────────────────────
  {
    id: "cookie-delete-matches-path",
    description: "Flag cookies.delete(name) when cookies.set(name, ..., { path }) uses a non-root path",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "cookie-delete-matches-path")) return [];
      if (!/cookies\.set\s*\(/.test(content) || !/cookies\.delete\s*\(/.test(content)) return [];
      const nonRootPaths = new Map();
      const setRx = /cookies\.set\s*\(\s*["']([^"']+)["'][^)]*\{[^}]*\bpath\s*:\s*["']([^"']+)["']/gs;
      let m;
      while ((m = setRx.exec(content)) !== null) {
        if (m[2] !== "/") nonRootPaths.set(m[1], m[2]);
      }
      if (nonRootPaths.size === 0) return [];
      const findings = [];
      const delRx = /cookies\.delete\s*\(\s*["']([^"']+)["']\s*\)/g;
      while ((m = delRx.exec(content)) !== null) {
        const expectedPath = nonRootPaths.get(m[1]);
        if (!expectedPath) continue;
        findings.push({
          rule: "cookie-delete-matches-path",
          severity: "warn",
          targetToken: m[1],
          snippet: m[0],
          recommendation: `Pass { name: "${m[1]}", path: "${expectedPath}" } to cookies.delete() so it matches cookies.set()'s non-root path.`,
          meta: { lineNumber: lineNumberAt(content, m.index), gateSeverity: "P2" },
        });
      }
      return findings;
    },
  },

  // ── 15. P2 ────────────────────────────────────────────────────
  {
    id: "multipart-magic-byte-sniff",
    description: "Flag formData() upload handlers validating file type only via file.type / extension",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "multipart-magic-byte-sniff")) return [];
      if (!/\.formData\s*\(/.test(content)) return [];
      const validatesClientMime = /\.(?:type)\b|\.(?:name)\s*\.(?:endsWith|split|match)\b/.test(content);
      if (!validatesClientMime) return [];
      const hasMagicSniff = /\b(?:magic|sniff|fileTypeFromBuffer|detectMime|signature)\b|\.(?:subarray|slice)\s*\(\s*0\s*,|readUInt/.test(content);
      if (hasMagicSniff) return [];
      return scanLines(
        content,
        /\.formData\s*\(\s*\)/g,
        (m) => ({
          rule: "multipart-magic-byte-sniff",
          severity: "warn",
          targetToken: m[0],
          recommendation: "Sniff file magic bytes on the server instead of trusting client-supplied file.type or filename extensions.",
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment, oncePerLine: true }
      );
    },
  },

  // ── 16. P2 ────────────────────────────────────────────────────
  {
    id: "no-raw-error-in-http-response",
    description: "Flag toErrorMessage(err) / err.message in 5xx HTTP responses",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "no-raw-error-in-http-response")) return [];
      const rx = /(?:toErrorMessage\s*\(\s*\w+\s*\)|\b(?:err|error)\.message\b)/;
      const findings = [];
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (isLineComment(line)) continue;
        if (!rx.test(line)) continue;
        const window = lines.slice(i, Math.min(lines.length, i + 4)).join(" ");
        if (/\bstatus\s*:\s*5\d\d\b/.test(window)) {
          findings.push({
            rule: "no-raw-error-in-http-response",
            severity: "warn",
            targetToken: line.match(rx)[0],
            snippet: line.trim().slice(0, 240),
            recommendation: "Return a generic error message (plus correlationId) in 5xx HTTP responses; log raw error details server-side.",
            meta: { lineNumber: i + 1, gateSeverity: "P2" },
          });
        }
      }
      return findings;
    },
  },

  // ── 17. P2 ────────────────────────────────────────────────────
  {
    id: "cors-no-wildcard-with-credentials",
    description: "Flag CORS helpers returning Access-Control-Allow-Credentials: true alongside wildcard '*' origin matching",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "cors-no-wildcard-with-credentials")) return [];
      if (!/Access-Control-Allow-Credentials["'\]]*\s*[:=]\s*["']?true/i.test(content)) return [];
      if (!/Access-Control-Allow-Origin["'\]]*\s*[:=]\s*["']\*["']|origin\s*===?\s*["']\*["']/.test(content)) {
        return [];
      }
      return scanLines(
        content,
        /Access-Control-Allow-Credentials/gi,
        (m) => ({
          rule: "cors-no-wildcard-with-credentials",
          severity: "warn",
          targetToken: m[0],
          recommendation: "Never combine Access-Control-Allow-Credentials: true with wildcard '*' origin matching; use an explicit origin allowlist.",
          meta: { gateSeverity: "P2" },
        }),
        { skipLine: isLineComment, oncePerLine: true }
      );
    },
  },

  // ── 18. P2 ────────────────────────────────────────────────────
  {
    id: "firebase-verifyidtoken-check-revoked",
    description: "Require verifyIdToken(token, true) on privileged API routes",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "firebase-verifyidtoken-check-revoked")) return [];
      if (!/(?:^|\/)api\//.test(rel)) return [];
      return scanLines(
        content,
        /\bverifyIdToken\s*\(([^)]+)\)/g,
        (m) => {
          const args = m[1].split(",").map((s) => s.trim()).filter(Boolean);
          if (args.length >= 2 && args[1] === "true") return null;
          return {
            rule: "firebase-verifyidtoken-check-revoked",
            severity: "warn",
            targetToken: m[0],
            recommendation: "Pass `true` as the second argument (`verifyIdToken(token, true)`) to enforce revoked-token checks on privileged API routes.",
            meta: { gateSeverity: "P2" },
          };
        },
        { skipLine: isLineComment }
      );
    },
  },
];

export default securityGateRules;
