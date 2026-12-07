import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config-loader.mjs";
import { structureRules } from "../rules/structure/structure.rules.mjs";
import { securityRules } from "../rules/security/security.rules.mjs";

test("pom_scope_bypass flags page.locator inside *.page.ts", () => {
  const cfg = loadConfig(process.cwd());
  const rule = structureRules.find((r) => r.id === "pom_scope_bypass");
  const findings = rule.scan(
    `export class ClientsPage { async open() { return this.page.locator(".row"); } }`,
    "src/tests/e2e/page-objects/ClientsPage.page.ts",
    { config: cfg }
  );
  assert.ok(findings.some((f) => f.rule === "pom_scope_bypass"));
});

test("popia_pii_log flags logging of raw PII fields", () => {
  const cfg = loadConfig(process.cwd());
  const rule = securityRules.find((r) => r.id === "popia_pii_log");
  const findings = rule.scan(
    `console.log("User login:", email, phone);`,
    "src/app/api/auth/route.ts",
    { config: cfg }
  );
  assert.ok(findings.some((f) => f.rule === "popia_pii_log"));
});
