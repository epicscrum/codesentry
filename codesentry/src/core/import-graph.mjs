// CodeSentry — Import Graph (reachability helpers)
// -------------------------------------------------------------
// Regex-based module graph used by `structure.orphan_check` when
// Knip is unavailable, plus the Knip report loader.
//
// We avoid a TypeScript compiler dependency: reachability is
// decidable from a sweep over three import dialects:
//   1. `import … from "<spec>"` / `export … from "<spec>"`
//   2. `import("<spec>")`
//   3. `require("<spec>")`
// Relative specifiers and configured path aliases are resolved;
// bare (npm) specifiers are external and ignored.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "build", "coverage", ".git"]);

/** Extract every raw module specifier referenced by `content`. */
export function extractImportSpecifiers(content) {
  const stripped = content
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  const out = new Set();
  const patterns = [
    /\b(?:import|export)\b[\s\S]*?\bfrom\s*["']([^"']+)["']|\b(?:import|export)\b\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const rx of patterns) {
    let m;
    while ((m = rx.exec(stripped)) !== null) {
      const spec = m[1] ?? m[2];
      if (spec) out.add(spec);
    }
  }
  return [...out];
}

function toPosixRel(abs, root) {
  return path.relative(root, abs).split(path.sep).join("/");
}

function isSafeUnder(abs, root) {
  const rel = path.relative(root, abs);
  return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Resolve a specifier to a repo-relative POSIX path, or null.
 *
 * @param {string} spec
 * @param {string} importerRel  repo-relative path of the importer
 * @param {{ repoRoot: string, extensions: string[], pathAliases?: Record<string,string> }} opts
 */
export function resolveSpecifier(spec, importerRel, { repoRoot, extensions, pathAliases = {} }) {
  let candidateRel = null;
  if (spec.startsWith("./") || spec.startsWith("../")) {
    candidateRel = path.posix.normalize(path.posix.join(path.posix.dirname(importerRel), spec));
  } else {
    for (const [prefix, target] of Object.entries(pathAliases)) {
      if (spec.startsWith(prefix)) {
        candidateRel = path.posix.join(target, spec.slice(prefix.length));
        break;
      }
    }
  }
  if (!candidateRel) return null;

  const abs = path.resolve(repoRoot, candidateRel);
  if (!isSafeUnder(abs, repoRoot)) return null;
  if (isFile(abs)) return toPosixRel(abs, repoRoot);

  // TS ESM style: "./foo.js" may point at "./foo.ts"
  const noJs = abs.replace(/\.(m|c)?js$/, "");
  for (const ext of extensions) {
    if (isFile(abs + ext)) return toPosixRel(abs + ext, repoRoot);
    if (noJs !== abs && isFile(noJs + ext)) return toPosixRel(noJs + ext, repoRoot);
  }
  if (isDir(abs)) {
    for (const ext of extensions) {
      const idx = path.join(abs, `index${ext}`);
      if (isFile(idx)) return toPosixRel(idx, repoRoot);
    }
  }
  return null;
}

/**
 * Walk the import graph from `seeds` (repo-relative). Cycle-safe.
 * @returns {Set<string>} repo-relative reachable files
 */
export function buildReachableSet(seeds, opts) {
  const reachable = new Set();
  const stack = [...seeds];
  while (stack.length > 0) {
    const rel = stack.pop();
    if (!rel || reachable.has(rel)) continue;
    reachable.add(rel);
    let content;
    try {
      content = fs.readFileSync(path.join(opts.repoRoot, rel), "utf8");
    } catch {
      continue;
    }
    for (const spec of extractImportSpecifiers(content)) {
      const resolved = resolveSpecifier(spec, rel, opts);
      if (resolved && !reachable.has(resolved)) stack.push(resolved);
    }
  }
  return reachable;
}

/**
 * List files under `dirAbs` (recursively) whose basename passes
 * `accept`. Returns repo-relative POSIX paths.
 */
export function listFiles(dirAbs, repoRoot, accept) {
  const out = [];
  function recurse(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) recurse(abs);
      } else if (entry.isFile() && accept(entry.name)) {
        out.push(toPosixRel(abs, repoRoot));
      }
    }
  }
  if (isDir(dirAbs)) recurse(dirAbs);
  return out;
}

/** Extract unused-file paths from a Knip v6 JSON report. */
export function extractKnipUnusedFiles(report) {
  if (!report || !Array.isArray(report.issues)) return [];
  const out = new Set();
  for (const issue of report.issues) {
    if (!Array.isArray(issue.files)) continue;
    for (const f of issue.files) {
      if (f && typeof f.name === "string") out.add(f.name);
    }
  }
  return [...out];
}

/** True when Knip is installed in the consumer repo (never auto-downloaded). */
export function isKnipInstalled(repoRoot) {
  const bin = path.join(repoRoot, "node_modules", ".bin");
  return ["knip", "knip.cmd", "knip.ps1"].some((n) => fs.existsSync(path.join(bin, n)));
}

/**
 * Load Knip's unused-file list. Cache-first from
 * `<reportDir>/knip-report.json`, else a live `npx --no-install knip`
 * whose output is persisted for the next run.
 *
 * @param {string} repoRoot
 * @param {string} reportDir  repo-relative
 * @returns {{ ok: boolean, unusedFiles: string[], error?: string }}
 */
export function loadKnipUnusedFiles(repoRoot, reportDir = ".codesentry") {
  const cachePath = path.join(repoRoot, reportDir, "knip-report.json");
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      return { ok: true, unusedFiles: extractKnipUnusedFiles(cached) };
    } catch (err) {
      console.warn(`[codesentry] knip-report.json unreadable (${err.message}); re-running knip.`);
    }
  }
  if (!isKnipInstalled(repoRoot)) {
    return { ok: false, unusedFiles: [], error: "knip is not installed" };
  }
  const result = spawnSync("npx", ["--no-install", "knip", "--reporter", "json", "--no-progress"], {
    cwd: repoRoot,
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: 120_000,
  });
  if (result.error) return { ok: false, unusedFiles: [], error: result.error.message };
  // knip exits non-zero when it finds issues — the JSON is still on stdout.
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch (err) {
    return { ok: false, unusedFiles: [], error: `knip stdout was not valid JSON: ${err.message}` };
  }
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(parsed, null, 2));
  } catch (err) {
    console.warn(`[codesentry] failed to persist knip cache: ${err.message}`);
  }
  return { ok: true, unusedFiles: extractKnipUnusedFiles(parsed) };
}
