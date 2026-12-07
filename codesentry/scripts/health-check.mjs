#!/usr/bin/env node
// CodeSentry — Health-Check CLI
// -------------------------------------------------------------
// Verifies the engine's rule-pack tree is aligned with the canonical
// CATEGORIES contract and that every pack loads cleanly:
//
//   • drift        : physical `<cat>/<cat>.rules.mjs` packs vs CATEGORIES
//   • missing      : categories with no pack on disk
//   • orphans      : rule files under rules/ for an unregistered category
//   • invalidRules : rules missing `id` / `description` / `scan()`
//   • duplicateIds : rule ids registered by more than one rule
//
// Usage:
//   npx codesentry health [--strict] [--json]
//   node codesentry/scripts/health-check.mjs [--strict] [--json]

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { CATEGORIES } from "../config/codesentry.config.mjs";
import { isValidRule, tryLoadPack } from "../src/core/scanner.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RULES_ROOT = path.resolve(__dirname, "..", "rules");

const HELP = `
CodeSentry — Health-Check

Usage:
  npx codesentry health [options]

Options:
  --strict        Exit non-zero on drift or any invalid / duplicate rule
  --tolerant      Always exit zero (default)
  --json          Emit a JSON summary instead of plain text
  --help, -h      Show this help text
`;

export function parseArgs(argv) {
  const opts = { strict: false, json: false, help: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--strict") opts.strict = true;
    else if (arg === "--tolerant") opts.strict = false;
    else if (arg === "--json") opts.json = true;
  }
  return opts;
}

const isRuleFile = (f) => f.endsWith(".rules.mjs") || f.endsWith(".rules.js");

/**
 * Compare the canonical CATEGORIES against physical packs on disk.
 * @param {string} [rulesRoot]
 */
export function computeDrift(rulesRoot = RULES_ROOT) {
  const physical = [];
  const missing = [];
  for (const cat of CATEGORIES) {
    const catDir = path.join(rulesRoot, cat);
    const files = fs.existsSync(catDir) ? fs.readdirSync(catDir).filter(isRuleFile) : [];
    if (files.length === 0) missing.push(cat);
    physical.push(...files.map((f) => `${cat}/${f}`));
  }
  const orphans = fs.existsSync(rulesRoot)
    ? fs
        .readdirSync(rulesRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !CATEGORIES.includes(d.name))
        .flatMap((d) => fs.readdirSync(path.join(rulesRoot, d.name)).filter(isRuleFile).map((f) => `${d.name}/${f}`))
    : [];
  return {
    totalExpected: CATEGORIES.length,
    totalPhysical: physical.length,
    drift: physical.length - CATEGORIES.length,
    missing,
    orphans,
  };
}

/**
 * Load every category pack and validate the rule contract.
 * @param {string} [rulesRoot]
 */
export async function validatePacks(rulesRoot = RULES_ROOT) {
  const invalidRules = [];
  const seen = new Map();
  let ruleCount = 0;
  for (const cat of CATEGORIES) {
    const pack = await tryLoadPack(rulesRoot, cat);
    if (!pack) {
      invalidRules.push({ category: cat, id: null, reason: "pack index.mjs missing or failed to load" });
      continue;
    }
    for (const rule of pack) {
      if (!isValidRule(rule)) {
        invalidRules.push({ category: cat, id: rule?.id ?? null, reason: "rule must define id, description, scan()" });
        continue;
      }
      ruleCount++;
      seen.set(rule.id, [...(seen.get(rule.id) ?? []), cat]);
    }
  }
  const duplicateIds = [...seen].filter(([, cats]) => cats.length > 1).map(([id]) => id);
  return { invalidRules, duplicateIds, ruleCount };
}

function printReport(r) {
  const aligned = r.drift === 0 && r.missing.length === 0;
  console.log("=================================================");
  console.log("🏛️  CODESENTRY HEALTH CHECK (CATEGORIES)");
  console.log(`📜 Registry Count: ${r.totalExpected}`);
  console.log(`📁 Physical Packs: ${r.totalPhysical}`);
  console.log(`🧩 Loaded Rules:   ${r.ruleCount}`);
  console.log(
    `⚖️  Drift Status:   ${aligned ? "✅ ALIGNED" : `🚩 MISALIGNED (${r.drift > 0 ? "+" : ""}${r.drift})`}`
  );
  console.log("=================================================");
  const list = (title, items) => {
    if (items.length === 0) return;
    console.log(`\n${title}`);
    for (const i of items) console.log(`   - ${typeof i === "string" ? i : `${i.category}/${i.id ?? "?"}: ${i.reason}`}`);
  };
  list("🚩 MISSING CATEGORY PACKS:", r.missing);
  list("🚩 UNREGISTERED RULE FILES:", r.orphans);
  list("🚩 INVALID RULES:", r.invalidRules);
  list("🚩 DUPLICATE RULE IDS:", r.duplicateIds);
}

/**
 * Entry point — exported for tests.
 * @param {string[]} argv
 * @returns {Promise<number>} exit code
 */
export async function run(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(HELP);
    return 0;
  }
  const result = { ...computeDrift(), ...(await validatePacks()) };
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else printReport(result);

  const unhealthy =
    result.drift !== 0 ||
    result.missing.length > 0 ||
    result.invalidRules.length > 0 ||
    result.duplicateIds.length > 0;
  return opts.strict && unhealthy ? 1 : 0;
}

const ENTRY_URL = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;
if (ENTRY_URL && import.meta.url === ENTRY_URL) {
  run(process.argv.slice(2)).then((code) => process.exit(code));
}
