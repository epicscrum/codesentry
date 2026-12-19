// CodeSentry — Public programmatic API (`import … from "@colin/codesentry"`)
// -------------------------------------------------------------
export { run as scan, parseArgs as parseScanArgs } from "./src/index.mjs";
export { run as healthCheck, computeDrift, validatePacks } from "./scripts/health-check.mjs";
export { AuditContext, prewarm, globToRegExp, matchesGlob, walkFiles } from "./src/core/context.mjs";
export { loadConfig, loadDefaults, deepMerge } from "./src/core/config-loader.mjs";
export { Reporter, buildFinding } from "./src/core/reporter.mjs";
export {
  Scanner,
  isValidRule,
  runOrphanCheck,
  runMislocatedCitizenCheck,
  runMissingRoleSuffixCheck,
  SMOKE_RULES,
} from "./src/core/scanner.mjs";
export { appliesTo, ruleOptions, scanLines, isLineComment } from "./src/core/rule-utils.mjs";
export {
  buildAttackSurfaceManifest,
  writeAttackSurfaceManifest,
  parseRulesMatches,
} from "./src/core/attack-surface.mjs";
export { allRules } from "./rules/index.mjs";
export { CATEGORIES } from "./config/codesentry.config.mjs";
