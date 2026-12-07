// CodeSentry — Scanner (orchestrator)
// -------------------------------------------------------------
// The static-scan orchestrator. It contains NO hard-coded rules:
//
//   1. Iterates the active rule categories from config
//   2. For each category loads the engine pack
//      `codesentry/rules/<category>/index.mjs`, plus an optional
//      consumer pack `<customRulesDir>/<category>/index.mjs`
//   3. Falls back to SMOKE_RULES only if the engine pack is missing
//   4. Runs global rules once, then per-file rules over every target
//      (read-only — never mutates source)
//
// Rule contract:
//   { id, description, global?, scan(content, rel, ctx) => Finding[] }
// Finding contract:
//   { rule, severity: "error"|"warn"|"info", targetToken, snippet, recommendation, meta? }
//
// Per-rule config (`config.rules[id]`): disabled, severity, include, exclude, …

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import {
  runOrphanCheck,
  runMislocatedCitizenCheck,
  runMissingRoleSuffixCheck,
} from "./structure-checks.mjs";

/**
 * Minimal built-in fallback pack, used only when a category's engine
 * pack cannot be loaded. Keeps the engine exercisable end-to-end.
 */
const SMOKE_RULES = Object.freeze({
  structure: [
    { id: "orphan_check", global: true, description: "Unreachable source files", scan: (_c, _r, ctx) => runOrphanCheck(ctx) },
    { id: "mislocated_citizen", description: "Role-suffixed file outside its jurisdiction", scan: (_c, rel, ctx) => runMislocatedCitizenCheck(rel, ctx) },
    { id: "missing_role_suffix", description: "Role content without role suffix", scan: (c, rel, ctx) => runMissingRoleSuffixCheck(c, rel, ctx) },
  ],
  designSystem: [],
  typeSafety: [],
  schemas: [],
  localization: [],
  security: [],
  runtimeSafety: [],
  utility: [],
});

/**
 * Import `<rulesRoot>/<category>/index.mjs`. Returns an array of rules,
 * or null when the pack is absent / fails to load.
 */
async function tryLoadPack(rulesRoot, category) {
  const packPath = path.join(rulesRoot, category, "index.mjs");
  if (!fs.existsSync(packPath)) return null;
  try {
    const mod = await import(pathToFileURL(packPath).href);
    const pack = mod.default ?? mod;
    return Array.isArray(pack) ? pack : null;
  } catch (err) {
    console.warn(`[codesentry] Failed to load rule pack "${packPath}": ${err.message}`);
    return null;
  }
}

/** Backward-compatible alias: load the engine pack for a category. */
async function tryLoadExternalPack(engineRoot, category) {
  return tryLoadPack(path.join(engineRoot, "rules"), category);
}

export class Scanner {
  /**
   * @param {object} args
   * @param {import("./context.mjs").AuditContext} args.context
   * @param {import("./reporter.mjs").Reporter} args.reporter
   */
  constructor({ context, reporter }) {
    this.context = context;
    this.reporter = reporter;
    this.engineRoot = context.engineRoot;
  }

  /** Resolve every rule for a category (engine + consumer packs). */
  async loadCategory(category) {
    const engine =
      (await tryLoadExternalPack(this.engineRoot, category)) ??
      SMOKE_RULES[category] ??
      [];
    const customDir = this.context.config.defaults?.customRulesDir;
    const custom = customDir
      ? (await tryLoadPack(path.resolve(this.context.repoRoot, customDir), category)) ?? []
      : [];
    return [...engine, ...custom].filter(isValidRule);
  }

  /** Run the full scan. Never throws on per-file failures in tolerant mode. */
  async run() {
    const ctx = this.context;
    const tolerant = Boolean(ctx.config.defaults?.tolerateFileErrors);
    const globalDomain = ctx.config.defaults?.globalDomain ?? "global";
    const files = ctx.listTargetFiles();
    const contentCache = new Map();
    const read = (abs) => {
      if (!contentCache.has(abs)) contentCache.set(abs, ctx.readFile(abs));
      return contentCache.get(abs);
    };

    for (const category of ctx.getActiveCategories()) {
      const pack = (await this.loadCategory(category)).filter(
        (rule) => !ctx.ruleOptions(rule.id).disabled
      );

      // Phase 1: global rules — once per category.
      for (const rule of pack.filter((r) => r.global)) {
        const findings = this.safeScan(rule, "", "", tolerant);
        for (const raw of findings) {
          this.emit(rule, category, globalDomain, raw.targetToken ?? "(global)", raw);
        }
      }

      // Phase 2: per-file rules.
      const perFile = pack.filter((r) => !r.global);
      if (perFile.length === 0) continue;
      for (const target of files) {
        if (!target.categories.includes(category)) continue;
        const content = read(target.file);
        if (content == null) continue;
        const rel = ctx.relative(target.file);
        for (const rule of perFile) {
          for (const raw of this.safeScan(rule, content, rel, tolerant)) {
            this.emit(rule, category, target.domain, rel, raw);
          }
        }
      }
    }
    return this.reporter;
  }

  safeScan(rule, content, rel, tolerant) {
    try {
      return rule.scan(content, rel, this.context) ?? [];
    } catch (err) {
      if (!tolerant) throw err;
      console.warn(`[codesentry] rule "${rule.id}" failed${rel ? ` on ${rel}` : ""}: ${err.message}`);
      return [];
    }
  }

  emit(rule, category, domain, file, raw) {
    const severityOverride = this.context.ruleOptions(rule.id).severity;
    this.reporter.add({
      domain,
      category,
      rule: raw.rule ?? rule.id,
      severity: severityOverride ?? raw.severity,
      file,
      targetToken: raw.targetToken ?? null,
      snippet: raw.snippet,
      recommendation: raw.recommendation,
      meta: raw.meta,
    });
  }
}

/** Structural validation of a rule object (used by scanner + health-check). */
export function isValidRule(rule) {
  return Boolean(
    rule &&
      typeof rule.id === "string" &&
      rule.id.length > 0 &&
      typeof rule.description === "string" &&
      typeof rule.scan === "function"
  );
}

export {
  runOrphanCheck,
  runMislocatedCitizenCheck,
  runMissingRoleSuffixCheck,
  SMOKE_RULES,
  tryLoadExternalPack,
  tryLoadPack,
};

export default Scanner;
