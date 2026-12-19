// CodeSentry — Attack-Surface Manifest Emitter
// -------------------------------------------------------------
// Emits a deterministic, machine-readable JSON manifest enumerating
// externally reachable entry points and sensitive primitives for
// Phase 4 Layer 2 adversarial audits (security-audit &
// firebase-security-rules-auditor).
//
// Zero external dependencies. Read-only.

import fs from "node:fs";
import path from "node:path";

const HTTP_METHOD_RX = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g;
const SERVER_ACTION_EXPORT_RX = /export\s+async\s+function\s+([A-Za-z_$][\w$]*)\s*\(/g;
const USE_SERVER_RX = /^\s*["']use server["']\s*;?/m;
const AUTH_GUARD_RX = /\b(?:requireAuth|requireSession|requireUser|requireAdmin|requireOperator|requireBusinessAccess|getServerSession|getSession|verifySession|verifyIdToken|verifyCronSecret|verifySignature|assertAuth|assertRole|assertTenant|withAuth|authGuard)\s*\(/;
const CHECK_REVOKED_TRUE_RX = /\bverifyIdToken\s*\([^,]+,\s*true\b/;
const EMBED_SECRET_RX = /\b(?:EMBED_JWT_SECRET|EMBED_SECRET|embedJwtSecret|embedSecret|embed_secret)\b/;
const ENV_REF_RX = /\bprocess\.env\.([A-Z][A-Z0-9_]*)\b/g;
const SECRET_ENV_NAME_RX = /(?:SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|PASSWORD|PASSWD|CREDENTIAL|SIGNING_?KEY|WEBHOOK_?KEY|DSN)/;
const SIGNED_URL_RX = /\b(getSignedUrl|createSignedUrl|createDownloadToken|downloadToken|getDownloadURL|signedUrl)\b/g;
const CRYPTO_OP_RX = /\b(?:createHmac|createHash|createSign|createVerify|timingSafeEqual|jwt\.sign|jwt\.verify|SignJWT|jwtVerify)\s*\(/;
const FALLBACK_SECRET_RX = /process\.env\.[A-Z0-9_]+\s*\|\|\s*(?:process\.env\.CRON_SECRET|["'](?:dev-local-[^"']*|changeme|test-secret|dev-secret|local-secret|insecure-[^"']*)["'])/i;
const REPLAY_GUARD_RX = /\b(?:isNewest|lastEventAt|eventTimestamp|webhook_?timestamp|occurredAt)\b/;
const ATOMIC_CLAIM_RX = /\b(?:runTransaction|\.create\s*\()/;
const EXTERNAL_DOC_ID_RX = /\.doc\s*\(\s*([A-Za-z_$][\w$.]*)\s*\)/;
const SIGNATURE_CHECK_RX = /\b(?:verifySignature|createHmac|timingSafeEqual|signature|svix-signature|x-paystack-signature|stripe-signature)\b/i;

function lineOf(content, index) {
  return content.slice(0, index).split(/\r?\n/).length;
}

function readOptional(absPath) {
  try {
    if (!fs.existsSync(absPath)) return null;
    return fs.readFileSync(absPath, "utf8");
  } catch {
    return null;
  }
}

function extractHttpMethods(content) {
  const methods = [];
  HTTP_METHOD_RX.lastIndex = 0;
  let m;
  while ((m = HTTP_METHOD_RX.exec(content)) !== null) {
    if (!methods.includes(m[1])) methods.push(m[1]);
  }
  return methods;
}

function isRouteFile(rel) {
  return /(?:^|\/)api\/.*\/route\.[jt]sx?$/.test(rel) || /(?:^|\/)pages\/api\/.*\.[jt]sx?$/.test(rel);
}

function isWebhookFile(rel) {
  return /(?:^|\/)webhooks?(?:\/|$|\.)/i.test(rel) || /webhook/i.test(path.basename(rel));
}

function isCronFile(rel) {
  return /(?:^|\/)crons?(?:\/|$|\.)/i.test(rel) || /(?:^|[-_.])cron(?:[-_.]|$)/i.test(path.basename(rel));
}

/**
 * Extract `match <path> { ... allow ...; }` entries from a Firebase
 * Firestore or Storage security rules file.
 *
 * @param {string} content
 * @param {string} rel
 */
export function parseRulesMatches(content, rel) {
  const matches = [];
  const lines = content.split(/\r?\n/);
  const stack = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("//")) continue;

    const matchHit = line.match(/^\s*match\s+([^\s{]+)\s*\{/);
    if (matchHit) {
      const entry = {
        file: rel,
        line: i + 1,
        matchPath: matchHit[1],
        allows: [],
        usesRequestResourceOnWrite: false,
      };
      stack.push({ depth: 1, entry });
      matches.push(entry);
      // Count any closing braces on the same line
      const extraCloses = (line.match(/\}/g) || []).length;
      if (extraCloses > 0) {
        stack[stack.length - 1].depth -= extraCloses;
        if (stack[stack.length - 1].depth <= 0) stack.pop();
      }
      continue;
    }

    if (stack.length > 0) {
      const top = stack[stack.length - 1];
      const allowHit = line.match(/^\s*allow\s+([^:;]+)\s*:/);
      if (allowHit) {
        top.entry.allows.push({
          line: i + 1,
          operations: allowHit[1].trim(),
          snippet: trimmed.slice(0, 180),
        });
        if (/\bwrite\b/.test(allowHit[1]) && /request\.resource\b/.test(line)) {
          top.entry.usesRequestResourceOnWrite = true;
        }
      }
      // Track brace depth for lines inside match blocks
      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;
      top.depth += opens - closes;
      if (top.depth <= 0) stack.pop();
    }
  }

  return matches;
}

/**
 * Build the Phase 4 attack-surface manifest for a repository.
 *
 * @param {import("./context.mjs").AuditContext} ctx
 * @param {{ serverActionAllowlist?: string[] }} [options]
 */
export function buildAttackSurfaceManifest(ctx, options = {}) {
  const allowlist = new Set(
    options.serverActionAllowlist ?? ctx.ruleOptions?.("use-server-export-auth-required")?.allowlist ?? []
  );

  const api_routes = [];
  const server_actions = [];
  const webhooks = [];
  const crons = [];
  const firestore_rules_matches = [];
  const storage_rules_matches = [];
  const crypto_and_secrets = [];
  const signed_urls = [];

  const targetFiles = ctx.listTargetFiles();
  for (const target of targetFiles) {
    const rel = ctx.relative(target.file);
    if (ctx.isTestFile?.(rel)) continue;
    const content = ctx.readFile(target.file);
    if (content == null) continue;

    // 1. API routes
    if (isRouteFile(rel)) {
      const methods = extractHttpMethods(content);
      const isAdmin = /\/api\/v\d+\/admin\b|operator-session/i.test(rel);
      api_routes.push({
        file: rel,
        methods,
        hasAuthGuard: AUTH_GUARD_RX.test(content),
        hasVerifyIdToken: /\bverifyIdToken\s*\(/.test(content),
        checkRevoked: CHECK_REVOKED_TRUE_RX.test(content),
        isAdmin,
        usesEmbedSecret: EMBED_SECRET_RX.test(content),
      });
    }

    // 2. Server actions
    if (USE_SERVER_RX.test(content)) {
      const exports = [];
      SERVER_ACTION_EXPORT_RX.lastIndex = 0;
      let m;
      while ((m = SERVER_ACTION_EXPORT_RX.exec(content)) !== null) {
        const name = m[1];
        exports.push({
          name,
          line: lineOf(content, m.index),
          allowlisted: allowlist.has(name) || allowlist.has(`${rel}#${name}`),
        });
      }
      if (exports.length > 0) {
        server_actions.push({
          file: rel,
          hasAuthGuard: AUTH_GUARD_RX.test(content),
          exports,
        });
      }
    }

    // 3. Webhooks
    if (isWebhookFile(rel)) {
      webhooks.push({
        file: rel,
        methods: extractHttpMethods(content),
        hasSignatureCheck: SIGNATURE_CHECK_RX.test(content),
        hasReplayGuard: REPLAY_GUARD_RX.test(content),
        usesExternalDocId: EXTERNAL_DOC_ID_RX.test(content),
      });
    }

    // 4. Crons
    if (isCronFile(rel)) {
      crons.push({
        file: rel,
        methods: extractHttpMethods(content),
        hasSecretCheck: /\bCRON_SECRET\b/.test(content) || /\bverifyCronSecret\b/.test(content),
        hasAtomicClaim: ATOMIC_CLAIM_RX.test(content),
      });
    }

    // 5. Crypto & secret references
    const envNames = new Set();
    ENV_REF_RX.lastIndex = 0;
    let envMatch;
    while ((envMatch = ENV_REF_RX.exec(content)) !== null) {
      if (SECRET_ENV_NAME_RX.test(envMatch[1])) {
        envNames.add(envMatch[1]);
      }
    }
    const hasCrypto = CRYPTO_OP_RX.test(content);
    const hasFallback = FALLBACK_SECRET_RX.test(content);
    if (envNames.size > 0 || hasCrypto || hasFallback) {
      crypto_and_secrets.push({
        file: rel,
        envSecrets: [...envNames].sort(),
        hasCrypto,
        hasFallbackLiteralOrCron: hasFallback,
      });
    }

    // 6. Signed URLs / download tokens
    SIGNED_URL_RX.lastIndex = 0;
    let sMatch;
    while ((sMatch = SIGNED_URL_RX.exec(content)) !== null) {
      signed_urls.push({
        file: rel,
        line: lineOf(content, sMatch.index),
        api: sMatch[1],
      });
    }
  }

  // 7. Firestore rules
  const firestorePath = path.join(ctx.repoRoot, "firestore.rules");
  const firestoreRules = readOptional(firestorePath);
  if (firestoreRules !== null) {
    firestore_rules_matches.push(...parseRulesMatches(firestoreRules, "firestore.rules"));
  }

  // 8. Storage rules
  const storagePath = path.join(ctx.repoRoot, "storage.rules");
  const storageRules = readOptional(storagePath);
  if (storageRules !== null) {
    storage_rules_matches.push(...parseRulesMatches(storageRules, "storage.rules"));
  }

  return {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    repoRoot: ctx.repoRoot,
    summary: {
      api_routes: api_routes.length,
      server_actions: server_actions.length,
      webhooks: webhooks.length,
      crons: crons.length,
      firestore_rules_matches: firestore_rules_matches.length,
      storage_rules_matches: storage_rules_matches.length,
      crypto_and_secrets: crypto_and_secrets.length,
      signed_urls: signed_urls.length,
    },
    api_routes,
    server_actions,
    webhooks,
    crons,
    firestore_rules_matches,
    storage_rules_matches,
    crypto_and_secrets,
    signed_urls,
  };
}

/**
 * Write the attack-surface manifest to disk.
 * @param {object} manifest
 * @param {string} outputPath
 */
export function writeAttackSurfaceManifest(manifest, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return outputPath;
}

export default buildAttackSurfaceManifest;
