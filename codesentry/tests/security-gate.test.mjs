import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { AuditContext } from "../src/core/context.mjs";
import { loadConfig } from "../src/core/config-loader.mjs";
import { buildAttackSurfaceManifest } from "../src/core/attack-surface.mjs";
import { securityGateRules } from "../rules/security/security-gate.mjs";
import { parseArgs } from "../src/index.mjs";

const rule = (id) => {
  const found = securityGateRules.find((r) => r.id === id);
  assert.ok(found, `Missing security gate rule: ${id}`);
  return found;
};

function makeTempRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "codesentry-secgate-"));
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  return dir;
}

async function makeCtx(repoRoot, ruleOverrides = {}) {
  const config = await loadConfig({ repoRoot });
  return new AuditContext({ config, targetRoot: repoRoot, ruleOverrides });
}

test("securityGateRules registers all 18 rules with valid metadata", () => {
  assert.equal(securityGateRules.length, 18);
  const ids = new Set(securityGateRules.map((r) => r.id));
  assert.equal(ids.size, 18);
});

test("1. use-server-export-auth-required flags unguarded action and passes guarded/allowlisted", () => {
  const r = rule("use-server-export-auth-required");
  const bad = `"use server";\nexport async function deleteInvoice(id: string) { return db.del(id); }`;
  const good = `"use server";\nexport async function deleteInvoice(id: string) { await requireSession(); return db.del(id); }`;
  assert.equal(r.scan(bad, "src/lib/invoices.actions.ts", null).length, 1);
  assert.equal(r.scan(bad, "src/lib/invoices.actions.ts", null)[0].meta.gateSeverity, "P0");
  assert.equal(r.scan(good, "src/lib/invoices.actions.ts", null).length, 0);
  const allowCtx = { ruleOptions: () => ({ allowlist: ["deleteInvoice"] }) };
  assert.equal(r.scan(bad, "src/lib/invoices.actions.ts", allowCtx).length, 0);
});

test("2. no-hardcoded-secret-or-cron-fallback flags CRON_SECRET fallback and dev literals", () => {
  const r = rule("no-hardcoded-secret-or-cron-fallback");
  assert.equal(r.scan(`const s = process.env.WEBHOOK_SECRET || process.env.CRON_SECRET;`, "src/a.ts", null).length, 1);
  assert.equal(r.scan(`const s = process.env.JWT_SECRET || "dev-local-secret";`, "src/a.ts", null).length, 1);
  assert.equal(r.scan(`const s = process.env.JWT_SECRET || "changeme";`, "src/a.ts", null).length, 1);
  assert.equal(r.scan(`const s = process.env.CRON_SECRET || process.env.CRON_SECRET;`, "src/a.ts", null).length, 0);
});

test("3. apphosting-secret-parity flags undeclared secrets and honours optionalSecrets", async () => {
  const dir = makeTempRepo({
    "apphosting.yaml": `env:\n  - variable: DECLARED_SECRET\n    secret: DECLARED_SECRET\n`,
    "src/app/api/test/route.ts": `const a = process.env.DECLARED_SECRET;\nconst b = process.env.MISSING_API_KEY;\nconst c = process.env.OPTIONAL_TOKEN;\n`,
  });
  try {
    const r = rule("apphosting-secret-parity");
    const findings = r.scan("", "", await makeCtx(dir, { "apphosting-secret-parity": { optionalSecrets: ["OPTIONAL_TOKEN"] } }));
    assert.deepEqual(findings.map((f) => f.targetToken), ["MISSING_API_KEY"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("4. no-embed-secret-for-admin-auth flags embed secrets in admin and operator-session files", () => {
  const r = rule("no-embed-secret-for-admin-auth");
  assert.equal(r.scan(`const s = process.env.EMBED_JWT_SECRET;`, "src/app/api/v1/admin/users/route.ts", null).length, 1);
  assert.equal(r.scan(`const s = embedSecret;`, "src/lib/operator-session.ts", null).length, 1);
  assert.equal(r.scan(`const s = process.env.EMBED_JWT_SECRET;`, "src/app/api/v1/embed/token/route.ts", null).length, 0);
});

test("5. firestore-issued-doc-status-guard checks status downgrade and immutable field guards", async () => {
  const badDir = makeTempRepo({
    "firestore.rules": `match /invoices/{id} { allow update: if resource.data.status != 'Sent'; }`,
  });
  const goodDir = makeTempRepo({
    "firestore.rules": `match /invoices/{id} { allow update: if !(resource.data.status in ['Sent', 'Paid']) && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['lines', 'vat']); }`,
  });
  try {
    const r = rule("firestore-issued-doc-status-guard");
    assert.equal(r.scan("", "", await makeCtx(badDir)).length, 2);
    assert.equal(r.scan("", "", await makeCtx(goodDir)).length, 0);
  } finally {
    fs.rmSync(badDir, { recursive: true, force: true });
    fs.rmSync(goodDir, { recursive: true, force: true });
  }
});

test("6 & 7. storage rules lints catch write+request.resource and missing size > 0", async () => {
  const badDir = makeTempRepo({
    "storage.rules": `match /uploads/{file} {\n  allow write: if request.resource.size < 5000000;\n}`,
  });
  const goodDir = makeTempRepo({
    "storage.rules": `match /uploads/{file} {\n  allow create, update: if request.resource.size > 0 && request.resource.size < 5000000;\n  allow delete: if request.auth != null;\n}`,
  });
  try {
    assert.equal(rule("storage-rules/write-with-request-resource").scan("", "", await makeCtx(badDir)).length, 1);
    assert.equal(rule("storage-rules/missing-size-gt-zero").scan("", "", await makeCtx(badDir)).length, 1);
    assert.equal(rule("storage-rules/write-with-request-resource").scan("", "", await makeCtx(goodDir)).length, 0);
    assert.equal(rule("storage-rules/missing-size-gt-zero").scan("", "", await makeCtx(goodDir)).length, 0);
  } finally {
    fs.rmSync(badDir, { recursive: true, force: true });
    fs.rmSync(goodDir, { recursive: true, force: true });
  }
});

test("8-18. remaining P2 security gate rules detect target patterns cleanly", () => {
  // 8. billing replay guard
  assert.equal(rule("webhooks/billing-replay-guard").scan(`ref.update({ billing_status: "active", plan_tier: "pro" });`, "src/app/api/webhooks/pay/route.ts", null).length, 1);
  assert.equal(rule("webhooks/billing-replay-guard").scan(`if (isNewest) ref.update({ billing_status: "active" });`, "src/app/api/webhooks/pay/route.ts", null).length, 0);

  // 9. strict subaccount check
  assert.equal(rule("webhooks/strict-subaccount-check").scan(`if (verified.currency && verified.currency !== "ZAR") throw 1;`, "src/app/api/webhooks/pay/route.ts", null).length, 1);

  // 10. external doc id
  assert.equal(rule("firestore/doc-id-from-external").scan(`db.collection("ev").doc(eventId).set({});`, "src/app/api/webhooks/pay/route.ts", null).length, 1);
  assert.equal(rule("firestore/doc-id-from-external").scan(`if (id.includes("/") || id.length > 64) return; db.collection("ev").doc(id).set({});`, "src/app/api/webhooks/pay/route.ts", null).length, 0);

  // 11. cron atomic claim
  assert.equal(rule("cron/missing-atomic-claim").scan(`db.collection("jobs").where("status", "==", "queued").get();`, "src/app/api/cron/drain/route.ts", null).length, 1);
  assert.equal(rule("cron/missing-atomic-claim").scan(`db.runTransaction(async (tx) => tx.get(ref.where("status", "==", "queued")));`, "src/app/api/cron/drain/route.ts", null).length, 0);

  // 12. public serializer denylist & prefix allowlist
  assert.equal(rule("public-serializer/denylist-block").scan(`return { payment_token, ok: key.startsWith("business_") };`, "src/lib/public-serializer.ts", null).length, 2);

  // 13. cookie maxAge seconds
  assert.equal(rule("cookie-maxage-seconds").scan(`cookies.set("sid", tok, { maxAge: expiresInMs });`, "src/lib/session.ts", null).length, 1);
  assert.equal(rule("cookie-maxage-seconds").scan(`cookies.set("sid", tok, { maxAge: 3600 });`, "src/lib/session.ts", null).length, 0);

  // 14. cookie delete matches path
  assert.equal(rule("cookie-delete-matches-path").scan(`cookies.set("sid", tok, { path: "/admin" });\ncookies.delete("sid");`, "src/lib/session.ts", null).length, 1);

  // 15. multipart magic byte sniff
  assert.equal(rule("multipart-magic-byte-sniff").scan(`const fd = await req.formData(); if (file.type === "image/png") {}`, "src/app/api/upload/route.ts", null).length, 1);
  assert.equal(rule("multipart-magic-byte-sniff").scan(`const fd = await req.formData(); if (file.type === "image/png" && buf.subarray(0, 4)) {}`, "src/app/api/upload/route.ts", null).length, 0);

  // 16. raw error in 5xx response
  assert.equal(rule("no-raw-error-in-http-response").scan(`return NextResponse.json({ error: err.message }, { status: 500 });`, "src/app/api/x/route.ts", null).length, 1);

  // 17. CORS wildcard with credentials
  assert.equal(rule("cors-no-wildcard-with-credentials").scan(`headers["Access-Control-Allow-Origin"] = "*";\nheaders["Access-Control-Allow-Credentials"] = "true";`, "src/lib/cors.ts", null).length, 1);

  // 18. verifyIdToken checkRevoked
  assert.equal(rule("firebase-verifyidtoken-check-revoked").scan(`await auth.verifyIdToken(token);`, "src/app/api/v1/admin/route.ts", null).length, 1);
  assert.equal(rule("firebase-verifyidtoken-check-revoked").scan(`await auth.verifyIdToken(token, true);`, "src/app/api/v1/admin/route.ts", null).length, 0);
});

test("buildAttackSurfaceManifest populates all 8 sections and parseArgs handles --manifest", async () => {
  const dir = makeTempRepo({
    "firestore.rules": `match /invoices/{id} {\n  allow read: if request.auth != null;\n}`,
    "storage.rules": `match /files/{id} {\n  allow create, update: if request.resource.size > 0;\n}`,
    "src/app/api/v1/admin/route.ts": `export async function POST() { const s = process.env.ADMIN_SECRET; return getSignedUrl(); }`,
    "src/lib/items.actions.ts": `"use server";\nexport async function saveItem() { await requireSession(); }`,
    "src/app/api/webhooks/pay/route.ts": `export async function POST() { return verifySignature(); }`,
    "src/app/api/cron/drain/route.ts": `export async function GET() { return process.env.CRON_SECRET; }`,
  });
  try {
    const manifest = buildAttackSurfaceManifest(await makeCtx(dir));
    assert.equal(manifest.summary.api_routes, 3);
    assert.equal(manifest.summary.server_actions, 1);
    assert.equal(manifest.summary.webhooks, 1);
    assert.equal(manifest.summary.crons, 1);
    assert.equal(manifest.summary.firestore_rules_matches, 1);
    assert.equal(manifest.summary.storage_rules_matches, 1);
    assert.equal(manifest.summary.signed_urls, 1);
    assert.ok(manifest.summary.crypto_and_secrets >= 2);

    const parsed = parseArgs(["--manifest", "--manifest-path=out/m.json"]);
    assert.equal(parsed.manifest, true);
    assert.equal(parsed.manifestPath, "out/m.json");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
