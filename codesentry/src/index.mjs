#!/usr/bin/env node
// CodeSentry — Scan entry point
// -------------------------------------------------------------
//   npx codesentry scan [options]           (from a consumer repo)
//   node codesentry/src/index.mjs [options] (from this package)
//
// Exit codes:
//   0  scan completed, no error-severity findings (or --max-warnings respected)
//   1  error-severity findings (or warnings above --max-warnings)
//   2  scan failed (config error, IO error, etc.)

import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

import AuditContext, { prewarm } from "./core/context.mjs";
import Reporter from "./core/reporter.mjs";
import Scanner from "./core/scanner.mjs";
import {
  buildAttackSurfaceManifest,
  writeAttackSurfaceManifest,
} from "./core/attack-surface.mjs";

export const HELP = `
CodeSentry — codebase-agnostic static analysis engine

Usage:
  npx codesentry scan [options]

Options:
  --root=<dir>           Repo to scan (default: current directory)
  --config=<file>        Config file (default: <root>/codesentry.config.mjs if present)
  --domain=<id>          Restrict to one or more domain ids (repeatable)
  --category=<id>        Restrict to one or more rule categories (repeatable)
  --report-dir=<dir>     Override output directory (default: .codesentry)
  --manifest             Emit attack-surface-manifest.json in report directory
  --manifest-path=<file> Emit attack-surface manifest to a custom path
  --no-write             Run the scan but skip writing report.json
  --max-warnings=<n>     Also exit 1 when warnings exceed n
  --quiet                Print only the summary line
  --help, -h             Show this help text

Categories:
  structure, designSystem, typeSafety, schemas,
  localization, security, runtimeSafety, utility
`;

/** Parse CLI args into a typed options object. Pure & testable. */
export function parseArgs(argv) {
  const opts = {
    domains: [],
    categories: [],
    write: true,
    manifest: false,
    manifestPath: undefined,
    help: false,
    quiet: false,
    maxWarnings: null,
    root: undefined,
    configPath: undefined,
    reportDir: undefined,
  };
  const value = (arg, flag) => arg.slice(flag.length).trim();
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--no-write") opts.write = false;
    else if (arg === "--manifest") opts.manifest = true;
    else if (arg === "--quiet") opts.quiet = true;
    else if (arg.startsWith("--domain=")) value(arg, "--domain=") && opts.domains.push(value(arg, "--domain="));
    else if (arg.startsWith("--category=")) value(arg, "--category=") && opts.categories.push(value(arg, "--category="));
    else if (arg.startsWith("--report-dir=")) opts.reportDir = value(arg, "--report-dir=");
    else if (arg.startsWith("--manifest-path=")) {
      opts.manifest = true;
      opts.manifestPath = value(arg, "--manifest-path=");
    } else if (arg.startsWith("--root=")) opts.root = value(arg, "--root=");
    else if (arg.startsWith("--config=")) opts.configPath = value(arg, "--config=");
    else if (arg.startsWith("--max-warnings=")) {
      const n = Number(value(arg, "--max-warnings="));
      if (Number.isInteger(n) && n >= 0) opts.maxWarnings = n;
    } else if (arg.startsWith("--")) {
      console.warn(`[codesentry] Unknown flag ignored: ${arg}`);
    }
  }
  return opts;
}

function printFindings(findings) {
  const icon = { error: "✖", warn: "⚠", info: "ℹ" };
  for (const f of findings) {
    const line = f.meta?.lineNumber ? `:${f.meta.lineNumber}` : "";
    process.stdout.write(`  ${icon[f.severity]} [${f.category}/${f.rule}] ${f.file}${line}\n`);
    process.stdout.write(`      ${f.recommendation}\n`);
  }
}

/**
 * Main scan orchestration. Exported for testability.
 * @param {string[]} argv
 * @returns {Promise<number>} exit code
 */
export async function run(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }

  const repoRoot = path.resolve(opts.root ?? process.cwd());
  let config;
  try {
    config = await prewarm({ repoRoot, configPath: opts.configPath, force: true });
  } catch (err) {
    console.error(`[codesentry] failed to load config: ${err.message}`);
    return 2;
  }

  const unknown = opts.categories.filter((c) => !config.categories.includes(c));
  if (unknown.length > 0) {
    console.error(`[codesentry] unknown category: ${unknown.join(", ")}`);
    return 2;
  }

  const context = new AuditContext({
    config,
    targetRoot: repoRoot,
    domains: opts.domains,
    categories: opts.categories,
  });
  const reporter = new Reporter({ context, outputDir: opts.reportDir });

  try {
    await new Scanner({ context, reporter }).run();
  } catch (err) {
    console.error(`[codesentry] scan failed: ${err.message}`);
    return 2;
  }

  const report = reporter.render();
  if (!opts.quiet) {
    printFindings(report.findings.filter((f) => f.severity !== "info"));
  }
  const { total, bySeverity } = report.summary;
  process.stdout.write(
    `[codesentry] scan complete — ${total} findings ` +
      `(errors=${bySeverity.error}, warns=${bySeverity.warn}, info=${bySeverity.info})\n`
  );

  if (opts.write) {
    const { reportPath } = await reporter.flush();
    process.stdout.write(`[codesentry] report written: ${reportPath}\n`);
  }

  if (opts.manifest) {
    const manifest = buildAttackSurfaceManifest(context);
    const outDir = opts.reportDir
      ? path.resolve(opts.reportDir)
      : path.resolve(repoRoot, config.defaults?.reportDir ?? ".codesentry");
    const targetPath = opts.manifestPath
      ? path.resolve(opts.manifestPath)
      : path.join(outDir, "attack-surface-manifest.json");
    writeAttackSurfaceManifest(manifest, targetPath);
    process.stdout.write(`[codesentry] attack-surface manifest written: ${targetPath}\n`);
  }

  if (bySeverity.error > 0) return 1;
  if (opts.maxWarnings !== null && bySeverity.warn > opts.maxWarnings) return 1;
  return 0;
}

// Auto-execute only when invoked directly (not when imported by tests).
const entryUrl = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;
if (entryUrl && import.meta.url === entryUrl) {
  run(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`[codesentry] fatal: ${err.stack ?? err.message}`);
      process.exit(2);
    });
}
