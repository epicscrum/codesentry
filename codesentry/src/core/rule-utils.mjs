// CodeSentry — Rule Authoring Utilities
// -------------------------------------------------------------
// Shared helpers so rule packs stay small and consistent. Consumer
// rule packs may import these via `@colin/codesentry/rule-utils`.

import { matchesGlob } from "./context.mjs";

/**
 * Standard pre-flight for a per-file rule. Returns false when the
 * file should be skipped because it is a test, is excluded by the
 * rule's `exclude` globs, or falls outside its `include` globs.
 *
 * @param {string} rel  repo-relative POSIX path
 * @param {import("./context.mjs").AuditContext} ctx
 * @param {string} ruleId
 * @param {{ skipTests?: boolean, skipDeclarations?: boolean }} [flags]
 */
export function appliesTo(rel, ctx, ruleId, flags = {}) {
  const { skipTests = true, skipDeclarations = true } = flags;
  if (skipTests && ctx?.isTestFile?.(rel)) return false;
  if (skipDeclarations && rel.endsWith(".d.ts")) return false;
  const opts = ruleOptions(ctx, ruleId);
  if (Array.isArray(opts.include) && opts.include.length > 0) {
    if (!matchesGlob(rel, opts.include)) return false;
  }
  if (Array.isArray(opts.exclude) && matchesGlob(rel, opts.exclude)) {
    return false;
  }
  return true;
}

/** Options for a rule, tolerant of a missing context (unit tests). */
export function ruleOptions(ctx, ruleId) {
  return ctx?.ruleOptions?.(ruleId) ?? {};
}

/**
 * Run a global-flag RegExp over each line and build one finding per
 * match. `build(match, line, lineIndex)` returns the finding fields
 * (rule/severity/targetToken/recommendation); snippet + lineNumber
 * are filled in automatically. Return null from `build` to skip.
 *
 * @param {string} content
 * @param {RegExp} rx                  MUST have the `g` flag
 * @param {(m: RegExpExecArray, line: string, i: number) => object | null} build
 * @param {{ skipLine?: (line: string) => boolean, oncePerLine?: boolean }} [opts]
 */
export function scanLines(content, rx, build, opts = {}) {
  const findings = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (opts.skipLine?.(line)) continue;
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(line)) !== null) {
      const f = build(m, line, i);
      if (f) {
        findings.push({
          snippet: line.trim().slice(0, 240),
          ...f,
          meta: { lineNumber: i + 1, ...(f.meta ?? {}) },
        });
      }
      if (opts.oncePerLine) break;
      if (m[0].length === 0) rx.lastIndex++;
    }
  }
  return findings;
}

/** True for `//` comment lines. */
export const isLineComment = (line) => /^\s*\/\//.test(line);
