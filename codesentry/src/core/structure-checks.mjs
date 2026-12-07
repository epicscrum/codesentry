// CodeSentry — Structure Checks (core graph & spatial logic)
// -------------------------------------------------------------
// Implementations behind the structure rule pack. Re-exported from
// `scanner.mjs` so external rule packs reuse them without duplication:
//   runOrphanCheck, runMislocatedCitizenCheck, runMissingRoleSuffixCheck

import fs from "node:fs";
import path from "node:path";

import {
  buildReachableSet,
  listFiles,
  loadKnipUnusedFiles,
} from "./import-graph.mjs";

const ORPHAN_RECO =
  "Verify edge-case usage. If dead, prune via git rm. If active, import it from a consumer or register it in orphanCheck.entryPoints / whitelist.";

/**
 * Global rule: flag source files under `orphanCheck.srcRoot` that are
 * unreachable from any entry point. All targetTokens are repo-relative.
 *
 * @param {import("./context.mjs").AuditContext} ctx
 */
export function runOrphanCheck(ctx) {
  const opts = ctx.config.orphanCheck;
  const warn = (snippet, recommendation) => [
    { rule: "orphan_check", severity: "warn", targetToken: null, snippet, recommendation },
  ];
  if (!opts) {
    return warn("orphanCheck config block missing", "Add an `orphanCheck` block to codesentry.config.mjs.");
  }
  const repoRoot = ctx.repoRoot;
  const srcRoot = String(opts.srcRoot ?? "src").replace(/\/+$/, "");
  const srcRootAbs = path.resolve(repoRoot, srcRoot);
  if (!fs.existsSync(srcRootAbs)) {
    return warn(`orphanCheck.srcRoot not found: ${srcRoot}`, "Verify `orphanCheck.srcRoot` in codesentry.config.mjs.");
  }

  const toRepo = (p) => path.posix.normalize(`${srcRoot}/${p}`);
  const whitelist = new Set((opts.whitelist ?? []).map(toRepo));
  const extensions = opts.extensions ?? [".ts", ".tsx"];
  const engine = opts.engine ?? "auto";

  // Primary engine: Knip (AST-based reachability), when available.
  if (engine !== "regex") {
    const knip = loadKnipUnusedFiles(repoRoot, ctx.config.defaults?.reportDir);
    if (knip.ok) {
      return knip.unusedFiles
        .map((f) => path.posix.normalize(f))
        .filter((f) => f.startsWith(srcRoot + "/"))
        .filter((f) => !whitelist.has(f))
        .filter((f) => fs.existsSync(path.join(repoRoot, f)))
        .sort()
        .map((f) => orphanFinding(f, "knip", "Knip (AST graph): file is unreferenced by any active entrypoint"));
    }
    if (engine === "knip") {
      return warn(`orphanCheck.engine is "knip" but Knip failed: ${knip.error}`, "Install knip as a devDependency or set orphanCheck.engine to \"auto\".");
    }
  }

  // Fallback engine: regex graph walker.
  const conventionNames = new Set(opts.conventionEntryNames ?? []);
  const topLevelNames = new Set(opts.topLevelEntryNames ?? []);
  const isSource = (name) => extensions.includes(path.extname(name));

  const seeds = new Set([
    ...(opts.entryPoints ?? []).map(toRepo),
    ...listFiles(srcRootAbs, repoRoot, (n) => conventionNames.has(n)),
    ...(opts.seedDirs ?? []).flatMap((d) => listFiles(path.resolve(srcRootAbs, d), repoRoot, isSource)),
    ...whitelist,
  ]);
  for (const name of topLevelNames) {
    if (fs.existsSync(path.join(srcRootAbs, name))) seeds.add(toRepo(name));
  }

  if (seeds.size === 0) {
    return [{
      rule: "orphan_check",
      severity: "info",
      targetToken: null,
      snippet: "No entry points discovered — orphan sweep skipped",
      recommendation: "Configure orphanCheck.entryPoints (srcRoot-relative) or install knip.",
    }];
  }

  const reachable = buildReachableSet([...seeds], {
    repoRoot,
    extensions,
    pathAliases: opts.pathAliases ?? {},
  });

  return listFiles(srcRootAbs, repoRoot, isSource)
    .filter((rel) => !reachable.has(rel) && !whitelist.has(rel))
    .filter((rel) => !ctx.isTestFile?.(rel) && !rel.endsWith(".d.ts"))
    .sort()
    .map((rel) => orphanFinding(rel, "regex-fallback", "File is unreferenced by any active entrypoint graph (regex fallback)", seeds.size));
}

function orphanFinding(rel, engine, snippet, entryPointCount) {
  return {
    rule: "orphan_check",
    severity: "warn",
    targetToken: rel,
    snippet,
    recommendation: ORPHAN_RECO,
    meta: { orphanPath: rel, engine, ...(entryPointCount ? { entryPointCount } : {}) },
  };
}

/**
 * Per-file rule: a role-suffixed file outside its `allowedDirs`.
 *
 * @param {string} rel  repo-relative POSIX path
 * @param {import("./context.mjs").AuditContext} ctx
 */
export function runMislocatedCitizenCheck(rel, ctx) {
  const rules = ctx?.config?.spatialJurisdiction?.rules;
  if (!Array.isArray(rules)) return [];
  const srcRoot = ctx.config?.orphanCheck?.srcRoot ?? "src";
  const candidates = rel.startsWith(srcRoot + "/") ? [rel] : [rel, `${srcRoot}/${rel}`];

  const findings = [];
  for (const rule of rules) {
    if (!rel.endsWith(rule.suffix)) continue;
    const allowed = rule.allowedDirs ?? [];
    const ok = allowed.some((dir) => {
      const d = dir.replace(/^[\\/]+/, "").replace(/[\\/]+$/, "");
      return candidates.some((c) => c === d || c.startsWith(d + "/"));
    });
    if (ok) continue;
    findings.push({
      rule: "mislocated_citizen",
      severity: "warn",
      targetToken: rel,
      snippet: `File uses suffix '${rule.suffix}' (${rule.description}) but is not under any allowed directory`,
      recommendation:
        `Relocate to one of: ${allowed.join(", ")}. ` +
        `Suffix '${rule.suffix}' is reserved for ${rule.casing} files in those jurisdictions.`,
      meta: { suffix: rule.suffix, allowedDirs: allowed, description: rule.description },
    });
  }
  return findings;
}

const underAny = (rel, dirs = []) =>
  dirs.some((d) => rel.startsWith(d.replace(/\/+$/, "") + "/"));

/**
 * Per-file rule: a file whose content matches an architectural role
 * (server actions, hook, constants, Zod schema) but lacks its suffix.
 *
 * @param {string} content
 * @param {string} rel  repo-relative POSIX path
 * @param {import("./context.mjs").AuditContext} ctx
 */
export function runMissingRoleSuffixCheck(content, rel, ctx) {
  if (ctx?.isTestFile?.(rel) || rel.endsWith(".d.ts")) return [];
  const cfg = ctx?.config?.roleSuffixes ?? {};
  const base = path.posix.basename(rel);
  if ((cfg.canonicalNames ?? []).includes(base)) return [];
  if ((cfg.known ?? []).some((s) => base.endsWith(s))) return [];
  if (!/\.(ts|tsx)$/.test(base)) return [];

  const finding = (expectedSuffix, detectedRole, what, extra = {}) => [{
    rule: "missing_role_suffix",
    severity: "warn",
    targetToken: base,
    snippet: `File ${what} but lacks '${expectedSuffix}' suffix`,
    recommendation: `Rename '${base}' to end with '${expectedSuffix}'.`,
    meta: { expectedSuffix, detectedRole, ...extra },
  }];

  if (/^\s*['"]use server['"]/m.test(content)) {
    return finding(".actions.ts", "Server Actions", "contains 'use server' directive");
  }

  const hook = content.match(/export\s+(?:function|const)\s+(use[A-Z]\w*)/);
  if (hook && !/export\s+(?:default\s+)?(?:function|const)\s+[A-Z]\w*Provider\b/.test(content)) {
    const ext = rel.endsWith(".tsx") ? ".hook.tsx" : ".hook.ts";
    return finding(ext, "React Hook", `exports React hook '${hook[1]}'`, { hookName: hook[1] });
  }

  const pureConstants =
    /export\s+const\s+[A-Z0-9_]+\s*=\s*(?:\{[^}]*\}|\[[^\]]*\])\s*as\s+const/.test(content) &&
    !/export\s+(?:async\s+)?function/.test(content) &&
    !/<[A-Za-z]/.test(content);
  if (underAny(rel, cfg.constantsDirs) || pureConstants) {
    return finding(".constants.ts", "Constants / Lexicon", "exports constants / design tokens");
  }

  const zodSchema =
    /import\s+.*from\s+['"]zod['"]/.test(content) &&
    /export\s+const\s+\w+Schema\b/.test(content) &&
    !/export\s+(?:async\s+)?function/.test(content);
  if (underAny(rel, cfg.schemasDirs) || zodSchema) {
    return finding(".schema.ts", "Zod Schema", "exports Zod schema contracts");
  }
  return [];
}
