// CodeSentry — Reporter
// -------------------------------------------------------------
// Standardized JSON report generator. Every finding flows through
// here so downstream tooling (AI remediation, IDE plugins, CI gates)
// sees a stable contract.
//
// Line numbers are fragile, so findings carry **Snippet Context
// Anchors** — `targetToken` + `snippet` — that an agent can re-locate
// by content-match, robust to edits above the violation.

import fs from "node:fs";
import path from "node:path";

/**
 * @typedef {object} Finding
 * @property {string}  domain
 * @property {string}  category
 * @property {string}  rule
 * @property {"info"|"warn"|"error"} severity
 * @property {string}  file            repo-relative POSIX path
 * @property {string|null} targetToken
 * @property {string|null} snippet
 * @property {string}  recommendation
 * @property {object|null} meta
 */

const SEVERITIES = new Set(["error", "warn", "info"]);

/** Build a validated, frozen Finding. Throws on missing required fields. */
export function buildFinding(input) {
  for (const k of ["domain", "category", "rule", "file", "recommendation"]) {
    if (!input[k] || typeof input[k] !== "string") {
      throw new Error(`[codesentry] Finding missing required field: ${k}`);
    }
  }
  const severity = SEVERITIES.has(input.severity) ? input.severity : "warn";
  return Object.freeze({
    domain: input.domain,
    category: input.category,
    rule: input.rule,
    severity,
    file: input.file,
    targetToken: input.targetToken ?? null,
    snippet: input.snippet ?? null,
    recommendation: input.recommendation,
    meta: input.meta ?? null,
  });
}

export class Reporter {
  /**
   * @param {object} args
   * @param {import("./context.mjs").AuditContext} args.context
   * @param {string} [args.outputDir]   overrides config.defaults.reportDir (repo-relative or absolute)
   * @param {string} [args.outputFile]  overrides config.defaults.reportFile
   */
  constructor({ context, outputDir, outputFile }) {
    this.context = context;
    const defaults = context?.config?.defaults ?? {};
    const dir = outputDir ?? defaults.reportDir ?? ".codesentry";
    this.outputDir = path.resolve(context?.repoRoot ?? process.cwd(), dir);
    this.outputFile = outputFile ?? defaults.reportFile ?? "report.json";
    this.maxSnippetChars = defaults.maxSnippetChars ?? 240;
    /** @type {Finding[]} */
    this.findings = [];
    this._seen = new Set();
    this.startedAt = new Date().toISOString();
  }

  /** Record a finding (deduplicated across overlapping domains). */
  add(input) {
    const f = buildFinding(input);
    const sig = `${f.file}|${f.rule}|${f.severity}|${f.snippet ?? ""}|${f.targetToken ?? ""}|${f.meta?.lineNumber ?? ""}`;
    if (this._seen.has(sig)) return f;
    this._seen.add(sig);
    this.findings.push(f);
    return f;
  }

  count(severity = null) {
    if (!severity) return this.findings.length;
    return this.findings.filter((f) => f.severity === severity).length;
  }

  /** Render the stable report object. */
  render() {
    const bySeverity = { error: 0, warn: 0, info: 0 };
    const byCategory = {};
    const byRule = {};
    for (const f of this.findings) {
      bySeverity[f.severity] += 1;
      byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
      byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
    }
    return {
      version: this.context?.config?.version ?? "0.0.0",
      runId: this.context?.runId ?? `run_${Date.now().toString(36)}`,
      startedAt: this.startedAt,
      endedAt: new Date().toISOString(),
      config: {
        source: this.context?.config?.configSource ?? null,
        domains: (this.context?.getActiveDomains() ?? []).map((d) => d.id),
        categories: this.context?.getActiveCategories() ?? [],
      },
      summary: { total: this.findings.length, bySeverity, byCategory, byRule },
      findings: this.findings.map((f) => this._truncate(f)),
    };
  }

  /** Persist the report. Returns `{ reportPath }`. */
  async flush() {
    const reportPath = path.join(this.outputDir, this.outputFile);
    await fs.promises.mkdir(this.outputDir, { recursive: true });
    await fs.promises.writeFile(reportPath, JSON.stringify(this.render(), null, 2), "utf8");
    return { reportPath };
  }

  /** Clamp the snippet while keeping the target token visible. */
  _truncate(f) {
    if (!f.snippet || f.snippet.length <= this.maxSnippetChars) return { ...f };
    const max = this.maxSnippetChars;
    let snippet = f.snippet;
    if (f.targetToken && snippet.includes(f.targetToken)) {
      const idx = snippet.indexOf(f.targetToken);
      const start = Math.max(0, idx - Math.floor((max - f.targetToken.length) / 2));
      const end = Math.min(snippet.length, start + max);
      snippet = (start > 0 ? "…" : "") + snippet.slice(start, end) + (end < snippet.length ? "…" : "");
    } else {
      snippet = snippet.slice(0, max) + "…";
    }
    return { ...f, snippet };
  }
}

export default Reporter;
