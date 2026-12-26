import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config-loader.mjs";
import { designSystemRules } from "../rules/designSystem/designSystem.rules.mjs";

test("zero_drawer_sheet flags sheet imports and <Sheet> usage outside permitted shell", () => {
  const cfg = loadConfig(process.cwd());
  const rule = designSystemRules.find((r) => r.id === "zero_drawer_sheet");
  assert.ok(rule);

  const sample = [
    `import { Sheet, SheetContent } from "@/components/ui/sheet";`,
    `export function FeatureDrawer() { return <Sheet><SheetContent /></Sheet>; }`,
  ].join("\n");

  const findings = rule.scan(sample, "src/components/invoices/FeatureDrawer.tsx", { config: cfg });
  assert.equal(findings.length, 2);
  assert.ok(findings.every((f) => f.rule === "zero_drawer_sheet" && f.severity === "error"));

  // Permitted layout shell paths must not trigger
  assert.equal(rule.scan(sample, "src/components/ui/sheet.tsx", { config: cfg }).length, 0);
  assert.equal(rule.scan(sample, "src/components/ui/sidebar.tsx", { config: cfg }).length, 0);
  assert.equal(rule.scan(sample, "src/components/layout/MobileNav.tsx", { config: cfg }).length, 0);
});

test("central_date_formatter flags ISO slicing and toLocaleDateString in UI files with opt-out support", () => {
  const cfg = loadConfig(process.cwd());
  const rule = designSystemRules.find((r) => r.id === "central_date_formatter");
  assert.ok(rule);

  const sample = [
    `const a = new Date().toISOString().slice(0, 10);`,
    `const b = new Date().toISOString().substring(0, 10);`,
    `const c = new Date().toLocaleDateString("en-ZA");`,
    `const d = new Date().toISOString().slice(0, 10); // codesentry-allow: iso-date (input default)`,
    `// codesentry-allow: iso-date (filename)`,
    `const e = new Date().toISOString().slice(0, 10);`,
  ].join("\n");

  const findings = rule.scan(sample, "src/components/invoices/InvoiceRow.tsx", { config: cfg });
  assert.equal(findings.length, 3);
  assert.ok(findings.every((f) => f.rule === "central_date_formatter" && f.severity === "error"));
  assert.deepEqual(
    findings.map((f) => f.meta.lineNumber),
    [1, 2, 3]
  );

  // Outside UI files and in tests, must not trigger
  assert.equal(rule.scan(sample, "src/lib/date-utils.ts", { config: cfg }).length, 0);
  assert.equal(rule.scan(sample, "src/components/invoices/InvoiceRow.test.tsx", { config: cfg }).length, 0);
});
