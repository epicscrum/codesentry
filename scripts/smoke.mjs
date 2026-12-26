#!/usr/bin/env node

/**
 * Smoke test: verifies the package's public ESM entry points import cleanly
 * and the CLI binary executes, without exercising scan/health logic.
 */

import { execFile } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");

const ENTRY_POINTS = [
  "../codesentry/index.mjs",
  "../codesentry/rules/index.mjs",
  "../codesentry/src/core/scanner.mjs",
  "../codesentry/src/core/rule-utils.mjs",
  "../codesentry/config/codesentry.config.mjs",
  "../codesentry/src/core/managed-block.mjs",
];

async function checkImports() {
  for (const entry of ENTRY_POINTS) {
    const specifier = new URL(entry, import.meta.url).href;
    await import(specifier);
    console.log(`  ok  import ${entry}`);
  }
}

function checkCliHelp() {
  return new Promise((resolve, reject) => {
    const cliPath = path.join(PACKAGE_ROOT, "bin", "cli.mjs");
    execFile(process.execPath, [cliPath, "--help"], (error) => {
      if (error) {
        reject(new Error(`bin/cli.mjs --help exited non-zero: ${error.message}`));
        return;
      }
      console.log("  ok  node ./bin/cli.mjs --help");
      resolve();
    });
  });
}

async function main() {
  console.log("CodeSentry smoke test");
  await checkImports();
  await checkCliHelp();
  console.log("Smoke test passed.");
}

main().catch((error) => {
  console.error("Smoke test failed:", error.message);
  process.exitCode = 1;
});
