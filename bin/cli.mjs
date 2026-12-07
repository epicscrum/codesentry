#!/usr/bin/env node

/**
 * CodeSentry CLI Engine
 *
 * Distributes sovereign agent governance structures and quality pillars
 * to consumer repositories, and runs the CodeSentry static-analysis
 * engine against them.
 *
 *   npx codesentry init   [target]  sync + config stub + package.json scripts
 *   npx codesentry sync   [target]  inject/refresh .agents/ governance
 *   npx codesentry scan   [flags]   run the 8 rule categories (see `scan --help`)
 *   npx codesentry health [flags]   verify rule-pack integrity
 */

import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import fse from "fs-extra";
import { syncManagedBlockFile } from "../codesentry/src/core/managed-block.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_SOURCE = path.resolve(PACKAGE_ROOT, "templates", ".agents");
const CONFIG_TEMPLATE = path.resolve(PACKAGE_ROOT, "templates", "codesentry.config.mjs");

const args = process.argv.slice(2);
const command = args[0] || "sync";
const positional = args[1] && !args[1].startsWith("-") ? args[1] : null;
const targetBase = positional ? path.resolve(process.cwd(), positional) : process.cwd();
const TARGET_DIR = path.resolve(targetBase, ".agents", "managed", "codesentry");

/** Scripts `init` adds to the consumer package.json (never overwrites existing keys). */
const CONSUMER_SCRIPTS = Object.freeze({
  "codesentry:scan": "codesentry scan",
  "codesentry:health": "codesentry health --strict",
  "codesentry:sync": "codesentry sync",
});

function readVersion() {
  try {
    return fse.readJsonSync(path.join(PACKAGE_ROOT, "package.json")).version;
  } catch {
    return "unknown";
  }
}

function printHelp() {
  console.log(`
🛡️  CodeSentry CLI — Sovereign Agent Loop Governance & Static Analysis

Usage:
  npx codesentry init [target]   Sync governance, create codesentry.config.mjs, add npm scripts
  npx codesentry sync [target]   Inject or synchronize .agents/ governance into consumer repo
  npx codesentry scan [flags]    Scan the repo against the 8 CodeSentry rule categories
  npx codesentry health [flags]  Verify rule-pack integrity (--strict, --json)
  npx codesentry --help          Display this help message
  npx codesentry --version       Display CLI version

Run "npx codesentry scan --help" for scan flags.
`);
}

function isPlainObject(item) {
  return Boolean(item && typeof item === "object" && !Array.isArray(item));
}

function deepMerge(base, override) {
  const result = { ...base };
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override !== undefined ? override : base;
  }

  for (const key of Object.keys(override)) {
    const baseVal = base[key];
    const overrideVal = override[key];

    if (isPlainObject(baseVal) && isPlainObject(overrideVal)) {
      result[key] = deepMerge(baseVal, overrideVal);
    } else if (overrideVal !== undefined) {
      result[key] = overrideVal;
    }
  }

  return result;
}

function formatProjectTitle(rawName) {
  if (!rawName || typeof rawName !== "string") return "CodeSentry Project";
  const unscoped = rawName.includes("/") ? rawName.split("/").pop() : rawName;
  const words = unscoped
    .replace(/[-_]+/g, " ")
    .trim()
    .split(/\s+/);

  const title = words
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return title || "CodeSentry Project";
}

async function resolveProjectTitle(baseDir) {
  try {
    const pkgPath = path.resolve(baseDir, "package.json");
    if (await fse.pathExists(pkgPath)) {
      const pkg = await fse.readJson(pkgPath);
      if (pkg && typeof pkg.name === "string" && pkg.name.trim()) {
        return formatProjectTitle(pkg.name);
      }
    }
  } catch {
    // ignore read/parse errors
  }

  const dirName = path.basename(path.resolve(baseDir));
  return formatProjectTitle(dirName);
}

async function syncRoadmapConfig(baseDir, targetAgentsDir) {
  const templateRoadmapPath = path.resolve(TEMPLATES_SOURCE, "config", "roadmap.json");
  const targetRoadmapPath = path.resolve(targetAgentsDir, "config", "roadmap.json");

  if (!(await fse.pathExists(templateRoadmapPath))) {
    return;
  }

  const templateRoadmap = await fse.readJson(templateRoadmapPath);
  await fse.ensureDir(path.dirname(targetRoadmapPath));

  const targetRoadmapExists = await fse.pathExists(targetRoadmapPath);

  if (targetRoadmapExists) {
    let existingRoadmap = {};
    try {
      existingRoadmap = await fse.readJson(targetRoadmapPath);
    } catch (err) {
      console.warn(`⚠️  Could not parse existing ${targetRoadmapPath}:`, err.message);
    }

    const mergedRoadmap = deepMerge(templateRoadmap, existingRoadmap);

    // Never clobber existing project_title or project_number
    if (existingRoadmap.project_title !== undefined) {
      mergedRoadmap.project_title = existingRoadmap.project_title;
    } else {
      mergedRoadmap.project_title = await resolveProjectTitle(baseDir);
    }

    if (existingRoadmap.project_number !== undefined) {
      mergedRoadmap.project_number = existingRoadmap.project_number;
    } else {
      mergedRoadmap.project_number = null;
    }

    await fse.writeFile(
      targetRoadmapPath,
      JSON.stringify(mergedRoadmap, null, 2) + "\n",
      "utf8"
    );
    console.log("   • config/  -> roadmap.json (preserved local metadata & merged updates)");
  } else {
    const defaultTitle = await resolveProjectTitle(baseDir);
    const greenfieldRoadmap = {
      ...templateRoadmap,
      project_number: null,
      project_title: defaultTitle,
    };

    await fse.writeFile(
      targetRoadmapPath,
      JSON.stringify(greenfieldRoadmap, null, 2) + "\n",
      "utf8"
    );
    console.log(`   • config/  -> roadmap.json initialized (project_title: "${defaultTitle}")`);
  }
}

async function runSync() {
  console.log("\n🛡️  CodeSentry Core Engine — Synchronizing Sovereign Governance...");
  console.log(`   Source : ${TEMPLATES_SOURCE}`);
  console.log(`   Target : ${TARGET_DIR}\n`);

  if (!fse.existsSync(TEMPLATES_SOURCE)) {
    console.error(`❌ FATAL: Template source directory not found at: ${TEMPLATES_SOURCE}`);
    process.exit(1);
  }

  try {
    // Ensure destination exists
    await fse.ensureDir(TARGET_DIR);

    const templateRoadmapPath = path.resolve(TEMPLATES_SOURCE, "config", "roadmap.json");

    // Copy template governance structure (rules, skills, schemas), excluding roadmap.json
    await fse.copy(TEMPLATES_SOURCE, TARGET_DIR, {
      overwrite: true,
      errorOnExist: false,
      filter: (src) => {
        if (path.resolve(src) === templateRoadmapPath) {
          return false;
        }
        return true;
      },
    });

    // Handle .agents/managed/codesentry/config/roadmap.json non-destructively
    await syncRoadmapConfig(targetBase, TARGET_DIR);

    // Upsert Managed Marker Block in AGENTS.md without clobbering app or sibling blocks
    const agentsMdPath = path.resolve(targetBase, "AGENTS.md");
    await syncManagedBlockFile(agentsMdPath, "@epicscrum/codesentry", readVersion(), [
      "- **Static Analysis & 9 Pillars:** Rules & skills synced under `.agents/managed/codesentry/`. Run `npx codesentry scan`.",
    ]);

    console.log("✅ Successfully injected .agents/managed/codesentry/ + AGENTS.md Managed Block:");
    console.log("   • rules/   -> 9 Quality Pillars constitution");
    console.log("   • skills/  -> Core manifests (rules.json, docs.json, architect.json) + catalog");
    console.log("   • schemas/ -> Schema definitions for manifests and catalog index\n");
    console.log("✨ Done. Your repository is now bound to CodeSentry 9 Quality Pillars.\n");
  } catch (error) {
    console.error("❌ Failed to synchronize governance templates:", error);
    process.exit(1);
  }
}

/**
 * `init`: full consumer bootstrap. Idempotent and non-destructive —
 * existing config files, npm scripts and .gitignore lines are kept.
 */
async function runInit() {
  await runSync();

  const configTarget = path.resolve(targetBase, "codesentry.config.mjs");
  if (await fse.pathExists(configTarget)) {
    console.log("   • codesentry.config.mjs already exists (kept)");
  } else {
    await fse.copy(CONFIG_TEMPLATE, configTarget);
    console.log("   • codesentry.config.mjs created");
  }

  const pkgPath = path.resolve(targetBase, "package.json");
  if (await fse.pathExists(pkgPath)) {
    try {
      const pkg = await fse.readJson(pkgPath);
      pkg.scripts = pkg.scripts ?? {};
      const added = [];
      for (const [name, cmd] of Object.entries(CONSUMER_SCRIPTS)) {
        if (pkg.scripts[name] === undefined) {
          pkg.scripts[name] = cmd;
          added.push(name);
        }
      }
      if (added.length > 0) {
        await fse.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
      }
      console.log(`   • package.json scripts: ${added.length ? `added ${added.join(", ")}` : "already present"}`);
    } catch (err) {
      console.warn(`⚠️  Could not update package.json scripts: ${err.message}`);
    }
  }

  const gitignorePath = path.resolve(targetBase, ".gitignore");
  const existing = (await fse.pathExists(gitignorePath))
    ? await fse.readFile(gitignorePath, "utf8")
    : "";
  if (!/^\/?\.codesentry\/?\s*$/m.test(existing)) {
    const sep = existing && !existing.endsWith("\n") ? "\n" : "";
    await fse.writeFile(gitignorePath, `${existing}${sep}\n# CodeSentry reports\n.codesentry/\n`, "utf8");
    console.log("   • .gitignore -> added .codesentry/");
  }

  console.log("\n✨ Next: npx codesentry scan\n");
}

/** Delegate to an engine module's exported `run(argv)` and exit with its code. */
async function runEngine(modulePath, argv) {
  const mod = await import(new URL(modulePath, import.meta.url).href);
  const code = await mod.run(argv);
  process.exit(code);
}

switch (command) {
  case "init":
    await runInit();
    break;
  case "sync":
    await runSync();
    break;
  case "scan":
    await runEngine("../codesentry/src/index.mjs", args.slice(1));
    break;
  case "health":
    await runEngine("../codesentry/scripts/health-check.mjs", args.slice(1));
    break;
  case "-v":
  case "--version":
    console.log(`codesentry v${readVersion()}`);
    break;
  case "-h":
  case "--help":
  case "help":
    printHelp();
    break;
  default:
    console.error(`❌ Unknown command: "${command}".`);
    printHelp();
    process.exit(2);
}
