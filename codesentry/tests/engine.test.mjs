// CodeSentry — engine unit tests (node:test, zero deps)
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  AuditContext,
  CATEGORIES,
  Reporter,
  Scanner,
  allRules,
  computeDrift,
  deepMerge,
  globToRegExp,
  isValidRule,
  loadConfig,
  parseScanArgs,
  validatePacks,
} from "../index.mjs";

const tmpRoots = [];
after(() => tmpRoots.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

/** Create a throwaway repo from a { relPath: content } map. */
function makeRepo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "codesentry-test-"));
  tmpRoots.push(root);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
  return root;
}

async function scanRepo(root, ruleOverrides = {}) {
  const config = await loadConfig({ repoRoot: root });
  const context = new AuditContext({ config, targetRoot: root, ruleOverrides });
  const reporter = new Reporter({ context });
  await new Scanner({ context, reporter }).run();
  return reporter.render();
}

const byRule = (report, rule) => report.findings.filter((f) => f.rule === rule);

test("globToRegExp supports **/, **, * and ?", () => {
  assert.ok(globToRegExp("**/tests/**").test("tests/a.ts"));
  assert.ok(globToRegExp("**/tests/**").test("src/tests/deep/a.ts"));
  assert.ok(!globToRegExp("**/tests/**").test("src/contests/a.ts"));
  assert.ok(globToRegExp("**/*.test.*").test("src/a.test.tsx"));
  assert.ok(globToRegExp("src/*.ts").test("src/a.ts"));
  assert.ok(!globToRegExp("src/*.ts").test("src/x/a.ts"));
  assert.ok(globToRegExp("file?.ts").test("file1.ts"));
});

test("deepMerge merges objects and replaces arrays", () => {
  const merged = deepMerge({ a: { b: 1, c: [1, 2] }, d: 1 }, { a: { c: [9] }, e: 2 });
  assert.deepEqual(merged, { a: { b: 1, c: [9] }, d: 1, e: 2 });
});

test("health check: zero drift across the 8 categories", async () => {
  const drift = computeDrift();
  assert.equal(drift.totalExpected, 8);
  assert.equal(drift.totalPhysical, 8);
  assert.equal(drift.drift, 0);
  assert.deepEqual(drift.missing, []);
  assert.deepEqual(drift.orphans, []);
  const packs = await validatePacks();
  assert.deepEqual(packs.invalidRules, []);
  assert.deepEqual(packs.duplicateIds, []);
  assert.ok(packs.ruleCount >= 16);
});

test("every rule honours the rule interface contract", () => {
  assert.deepEqual(Object.keys(allRules), [...CATEGORIES]);
  for (const pack of Object.values(allRules)) {
    for (const rule of pack) assert.ok(isValidRule(rule), `invalid rule ${rule?.id}`);
  }
});

test("parseScanArgs parses repeatable and valued flags", () => {
  const o = parseScanArgs(["--category=security", "--category=utility", "--no-write", "--max-warnings=3", "--root=x"]);
  assert.deepEqual(o.categories, ["security", "utility"]);
  assert.equal(o.write, false);
  assert.equal(o.maxWarnings, 3);
  assert.equal(o.root, "x");
});

test("loadConfig without a consumer file returns agnostic defaults", async () => {
  const root = makeRepo({ "src/main.ts": "export {};\n" });
  const cfg = await loadConfig({ repoRoot: root });
  assert.equal(cfg.configSource, null);
  assert.equal(cfg.rules.locale_spelling.dialect, null);
  assert.deepEqual(cfg.orphanCheck.entryPoints, []);
});

test("scan detects core violations in a fixture repo", async () => {
  const root = makeRepo({
    "src/main.ts": 'import { helper } from "./lib/helper";\nhelper();\n',
    "src/lib/helper.ts": [
      "export function helper(x: any) { return x; }",
      'const apiKey = "abcdefghijklmnop1234";',
      'eval("1+1");',
      "// @ts-ignore",
      "try { helper(1); } catch {}",
    ].join("\n"),
    "src/lost.ts": "export const lonely = 1;\n",
    "src/components/Box.tsx": 'export const Box = () => <div className="h-3.5 bg-[#ff0000]" />;\n',
    "src/lib/user.schema.ts": 'import { z } from "zod";\nexport const user = z.object({});\n',
    "src/tests/ignored.test.ts": "const x: any = 1;\n",
  });
  const report = await scanRepo(root);

  assert.equal(byRule(report, "explicit_any").length, 1, "test files must be skipped");
  assert.equal(byRule(report, "hardcoded_secret")[0].severity, "error");
  assert.ok(!JSON.stringify(report).includes("abcdefghijklmnop1234"), "secrets must be redacted");
  assert.equal(byRule(report, "eval_prohibition").length, 1);
  assert.equal(byRule(report, "ts_suppression").length, 1);
  assert.equal(byRule(report, "empty_catch").length, 1);
  assert.equal(byRule(report, "spacing_tokens")[0].targetToken, "h-3.5");
  assert.equal(byRule(report, "raw_hex_colors").length, 1);
  assert.equal(byRule(report, "zod_schema_convention")[0].meta.suggested, "UserSchema");

  const orphans = byRule(report, "orphan_check").map((f) => f.targetToken);
  assert.ok(orphans.includes("src/lost.ts"));
  assert.ok(!orphans.includes("src/lib/helper.ts"));
  assert.ok(!orphans.includes("src/main.ts"));
});

test("opt-in localization rules activate only when configured", async () => {
  const files = {
    "src/main.ts": 'export const label = "Organize your organization";\nexport const p = (n: number) => n.toLocaleString("en-ZA");\n',
  };
  const off = await scanRepo(makeRepo(files));
  assert.equal(byRule(off, "locale_spelling").length, 0);
  assert.equal(byRule(off, "direct_currency_formatting").length, 0);

  const root = makeRepo({
    ...files,
    "codesentry.config.mjs": `export default {
      rules: {
        locale_spelling: { dialect: "en-GB" },
        direct_currency_formatting: { locales: ["en-ZA"], include: [] },
      },
    };`,
  });
  const on = await scanRepo(root);
  assert.equal(byRule(on, "locale_spelling")[0].meta.suggested, "Organise");
  assert.equal(byRule(on, "direct_currency_formatting").length, 1);
});

test("rule overrides: disabled, severity and exclude", async () => {
  const root = makeRepo({
    "src/main.ts": "export const f = (x: any) => x;\n",
    "src/legacy/old.ts": "export const g = (x: any) => x;\n",
  });
  const report = await scanRepo(root, {
    explicit_any: { severity: "error", exclude: ["src/legacy/**"] },
    orphan_check: { disabled: true },
  });
  const anys = byRule(report, "explicit_any");
  assert.equal(anys.length, 1);
  assert.equal(anys[0].severity, "error");
  assert.equal(anys[0].file, "src/main.ts");
  assert.equal(byRule(report, "orphan_check").length, 0);
});

test("gravity ceiling honours exemptions", async () => {
  const big = Array.from({ length: 360 }, (_, i) => `export const v${i} = ${i};`).join("\n");
  const root = makeRepo({
    "src/main.ts": big,
    "src/data.constants.ts": big,
    "codesentry.config.mjs": `export default { gravityExemptions: { entries: [
      { path: "src/data.constants.ts", category: "data", reason: "r", usage: "u", reviewWhen: "w", registered: "2026-11-12" },
    ] } };`,
  });
  const report = await scanRepo(root);
  const g = byRule(report, "file_gravity_ceiling");
  assert.equal(g.find((f) => f.file === "src/main.ts").severity, "warn");
  assert.equal(g.find((f) => f.file === "src/data.constants.ts").severity, "info");
});

test("customRulesDir loads consumer rule packs", async () => {
  const root = makeRepo({
    "src/main.ts": "// TODO: remove\nexport {};\n",
    "rules-ext/utility/index.mjs": `export default [{
      id: "no_todo", description: "No TODO comments",
      scan: (c) => c.includes("TODO") ? [{ rule: "no_todo", severity: "info", targetToken: "TODO", snippet: "TODO", recommendation: "Resolve it." }] : [],
    }];`,
    "codesentry.config.mjs": 'export default { defaults: { customRulesDir: "rules-ext" } };',
  });
  const report = await scanRepo(root);
  assert.equal(byRule(report, "no_todo").length, 1);
});
