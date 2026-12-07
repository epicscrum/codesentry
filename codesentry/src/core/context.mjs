// CodeSentry — Audit Context
// -------------------------------------------------------------
// A unified runtime context that every scanner, rule, and reporter
// shares. Single source of truth for:
//
//   - where to scan        (repoRoot — the CONSUMER repo, not the engine)
//   - what to scan         (domains + globs)
//   - what NOT to scan     (ignore patterns)
//   - which categories run (categoryFilter)
//   - per-rule options     (ruleOptions → config.rules[id] + overrides)
//   - I/O helpers          (readFile, listTargetFiles, relative)
//
// Zero external deps. All Node built-ins.

import fs from "node:fs";
import path from "node:path";

import { ENGINE_ROOT, deepMerge, loadConfig } from "./config-loader.mjs";

const _globCache = new Map();

/**
 * Convert a glob into an anchored RegExp. Supported tokens:
 *   `**​/`  zero or more directories
 *   `**`   anything (including `/`)
 *   `*`    anything within one segment
 *   `?`    one character within a segment
 *
 * @param {string} glob
 * @returns {RegExp}
 */
export function globToRegExp(glob) {
  const cached = _globCache.get(glob);
  if (cached) return cached;
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          re += "(?:.*/)?";
          i += 2;
        } else {
          re += ".*";
          i += 1;
        }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else if (/[.+^${}()|[\]\\]/.test(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
  }
  const rx = new RegExp(`^${re}$`);
  _globCache.set(glob, rx);
  return rx;
}

/** True when POSIX path `rel` matches any glob. */
export function matchesGlob(rel, globs = []) {
  return globs.some((g) => globToRegExp(g).test(rel));
}

/**
 * Recursively walk a directory, yielding absolute file paths.
 * Symlinks are NOT followed. Directories matching an ignore glob are
 * pruned without being entered.
 *
 * @param {string} rootDir
 * @param {string[]} ignoreGlobs  root-relative globs
 */
export function* walkFiles(rootDir, ignoreGlobs = []) {
  function* recurse(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return; // unreadable directory — skip silently
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(rootDir, abs).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (matchesGlob(rel + "/", ignoreGlobs)) continue;
        yield* recurse(abs);
      } else if (entry.isFile()) {
        if (matchesGlob(rel, ignoreGlobs)) continue;
        yield abs;
      }
    }
  }
  yield* recurse(rootDir);
}

let _cachedConfig = null;

/**
 * Load (and cache) the effective config for a repo. Must be awaited
 * before constructing `AuditContext` without `options.config`.
 *
 * @param {{ repoRoot?: string, configPath?: string, force?: boolean }} [opts]
 */
export async function prewarm(opts = {}) {
  if (_cachedConfig && !opts.force && !opts.configPath && !opts.repoRoot) {
    return _cachedConfig;
  }
  _cachedConfig = await loadConfig(opts);
  return _cachedConfig;
}

export class AuditContext {
  /**
   * @param {object} [options]
   * @param {string[]} [options.domains]        restrict to these domain ids; [] = all
   * @param {string[]} [options.categories]     restrict to these categories; [] = all
   * @param {object}   [options.ruleOverrides]  keyed by rule id; merged over config.rules
   * @param {object}   [options.config]         full config (testing seam)
   * @param {string}   [options.targetRoot]     consumer repo root; defaults to cwd
   */
  constructor(options = {}) {
    const cfg = options.config ?? _cachedConfig;
    if (!cfg) {
      throw new Error(
        "[codesentry] AuditContext: config not loaded. " +
          "Call `await prewarm()` before construction, or pass `options.config`."
      );
    }
    this.config = cfg;
    this.repoRoot = path.resolve(options.targetRoot ?? process.cwd());
    this.engineRoot = ENGINE_ROOT;

    this.domainFilter = new Set(options.domains ?? []);
    this.categoryFilter = new Set(options.categories ?? []);
    this.ruleOverrides = Object.freeze(
      deepMerge(cfg.rules ?? {}, options.ruleOverrides ?? {})
    );

    this.createdAt = new Date().toISOString();
    this.runId = `run_${Date.now().toString(36)}`;
  }

  /** Options for a rule id (config.rules[id] merged with runtime overrides). */
  ruleOptions(ruleId) {
    return this.ruleOverrides[ruleId] ?? {};
  }

  /** True when `rel` (repo-relative) matches the configured test patterns. */
  isTestFile(rel) {
    return matchesGlob(rel, this.config.testPatterns ?? []);
  }

  getActiveDomains() {
    const all = this.config.domains ?? [];
    if (this.domainFilter.size === 0) return all;
    return all.filter((d) => this.domainFilter.has(d.id));
  }

  getActiveCategories() {
    const all = this.config.categories ?? [];
    if (this.categoryFilter.size === 0) return all;
    return all.filter((c) => this.categoryFilter.has(c));
  }

  resolveDomainRoot(domain) {
    return path.isAbsolute(domain.root)
      ? domain.root
      : path.resolve(this.repoRoot, domain.root);
  }

  /**
   * Every absolute file path the scanner should visit.
   * @returns {Array<{ domain: string, file: string, categories: string[] }>}
   */
  listTargetFiles() {
    const out = [];
    const globalIgnore = this.config.ignore ?? [];
    for (const domain of this.getActiveDomains()) {
      const root = this.resolveDomainRoot(domain);
      if (!fs.existsSync(root)) continue;
      const ignore = [...globalIgnore, ...(domain.ignore ?? [])];
      const globs = domain.globs ?? ["**/*"];
      for (const abs of walkFiles(root, ignore)) {
        const rel = path.relative(root, abs).split(path.sep).join("/");
        if (!matchesGlob(rel, globs)) continue;
        out.push({
          domain: domain.id,
          file: abs,
          categories: domain.categories?.length
            ? domain.categories
            : this.getActiveCategories(),
        });
      }
    }
    return out;
  }

  /** Read a file as UTF-8. Returns null on failure in tolerant mode. */
  readFile(absPath) {
    try {
      return fs.readFileSync(absPath, "utf8");
    } catch (err) {
      if (this.config.defaults?.tolerateFileErrors) return null;
      throw err;
    }
  }

  /** Repo-relative POSIX path. */
  relative(absPath) {
    return path.relative(this.repoRoot, absPath).split(path.sep).join("/");
  }
}

export default AuditContext;
