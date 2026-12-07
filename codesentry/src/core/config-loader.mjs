// CodeSentry — Config Loader
// -------------------------------------------------------------
// Loads the bundled app-agnostic defaults and deep-merges the
// consumer's `codesentry.config.mjs` (if any) on top.
//
// Merge semantics:
//   - plain objects  → merged key by key (recursively)
//   - arrays/scalars → consumer value REPLACES the default
//
// A consumer config may export either an object, or a function
// `(defaults) => object` for full programmatic control.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Engine root: `<package>/codesentry`. */
export const ENGINE_ROOT = path.resolve(__dirname, "..", "..");

/** Config filenames searched (in order) at the consumer repo root. */
export const CONFIG_FILENAMES = Object.freeze([
  "codesentry.config.mjs",
  "codesentry.config.js",
]);

function isPlainObject(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

/**
 * Deep-merge `override` onto `base`. Returns a new object; inputs are
 * never mutated (safe with frozen defaults).
 *
 * @param {object} base
 * @param {object} override
 */
export function deepMerge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override === undefined ? base : override;
  }
  const out = { ...base };
  for (const key of Object.keys(override)) {
    const o = override[key];
    if (o === undefined) continue;
    out[key] = isPlainObject(base[key]) && isPlainObject(o)
      ? deepMerge(base[key], o)
      : o;
  }
  return out;
}

/** Load the bundled default config. */
export async function loadDefaults() {
  const p = path.join(ENGINE_ROOT, "config", "codesentry.config.mjs");
  const mod = await import(pathToFileURL(p).href);
  return mod.default ?? mod;
}

/**
 * Find the consumer config path, or null.
 *
 * @param {string} repoRoot
 * @param {string} [explicitPath]  repo-relative or absolute
 */
export function findConsumerConfig(repoRoot, explicitPath) {
  if (explicitPath) {
    const abs = path.resolve(repoRoot, explicitPath);
    if (!fs.existsSync(abs)) {
      throw new Error(`config file not found: ${abs}`);
    }
    return abs;
  }
  for (const name of CONFIG_FILENAMES) {
    const abs = path.join(repoRoot, name);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

/**
 * Resolve the effective config for `repoRoot`.
 *
 * @param {object} [opts]
 * @param {string} [opts.repoRoot]    defaults to process.cwd()
 * @param {string} [opts.configPath]  explicit consumer config path
 * @returns {Promise<object & { configSource: string | null }>}
 */
export async function loadConfig({ repoRoot = process.cwd(), configPath } = {}) {
  const defaults = await loadDefaults();
  const consumerPath = findConsumerConfig(repoRoot, configPath);
  if (!consumerPath) return { ...defaults, configSource: null };

  const mod = await import(pathToFileURL(consumerPath).href);
  const exported = mod.default ?? mod;
  const consumer = typeof exported === "function"
    ? await exported(defaults)
    : exported;

  if (!isPlainObject(consumer)) {
    throw new Error(`${consumerPath} must export an object or a function returning one`);
  }
  const merged = deepMerge(defaults, consumer);
  return { ...merged, configSource: consumerPath };
}
