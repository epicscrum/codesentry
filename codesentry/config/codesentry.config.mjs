// CodeSentry — Default (App-Agnostic) Configuration
// -------------------------------------------------------------
// Pure-data module. No side-effects, no filesystem access.
//
// Consumer repositories override any field by placing a
// `codesentry.config.mjs` at their repo root (see
// `templates/codesentry.config.mjs`). Plain objects are deep-merged,
// arrays are REPLACED (so a consumer list fully owns its contents).

/**
 * The 8 rule categories. Each maps 1:1 to a rule pack in
 * `codesentry/rules/<category>/`. `health-check.mjs` reports drift
 * between this list and the packs physically present on disk.
 */
export const CATEGORIES = Object.freeze([
  "structure",
  "designSystem",
  "typeSafety",
  "schemas",
  "localization",
  "security",
  "runtimeSafety",
  "utility",
]);

/** Paths never walked, in any domain. Matched against domain-relative paths. */
export const GLOBAL_IGNORE = Object.freeze([
  "**/node_modules/**",
  "**/.next/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.git/**",
  "**/.codesentry/**",
]);

/** Paths treated as tests and skipped by most rules (repo-relative). */
export const TEST_PATTERNS = Object.freeze([
  "**/tests/**",
  "**/__tests__/**",
  "**/*.test.*",
  "**/*.spec.*",
]);

/**
 * Domain registry. A domain is a named slice of the codebase.
 *   - id         : used on the CLI: --domain=<id>
 *   - root       : repo-relative (or absolute) directory
 *   - globs      : domain-relative file globs (`**`, `*`, `?` supported)
 *   - ignore     : extra domain-relative globs to skip
 *   - categories : subset of CATEGORIES; [] means all
 */
export const DOMAINS = Object.freeze([
  {
    id: "00-source",
    root: "src",
    globs: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx", "**/*.mjs"],
    ignore: [],
    categories: [],
  },
]);

/**
 * Graph-reachability options for `structure.orphan_check`.
 * `entryPoints`, `whitelist` and `seedDirs` are srcRoot-relative POSIX paths.
 */
export const ORPHAN_CHECK = Object.freeze({
  srcRoot: "src",
  extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs"],
  /** Module-specifier aliases → repo-relative directory (tsconfig `paths`). */
  pathAliases: { "@/": "src/" },
  /** "auto" = Knip when installed locally, else regex walker; "knip" | "regex" force one. */
  engine: "auto",
  entryPoints: [],
  /** Filenames treated as entry points anywhere under srcRoot (framework conventions). */
  conventionEntryNames: [
    "page.tsx", "page.jsx", "page.ts", "page.js",
    "route.ts", "route.js",
    "layout.tsx", "layout.jsx",
    "loading.tsx", "error.tsx", "not-found.tsx", "global-error.tsx",
    "template.tsx", "default.tsx",
  ],
  /** Filenames treated as entry points only directly inside srcRoot. */
  topLevelEntryNames: [
    "main.ts", "main.tsx", "main.js", "main.jsx",
    "index.ts", "index.tsx", "index.js", "index.jsx",
    "middleware.ts", "instrumentation.ts",
  ],
  /** Directories whose every file is a seed (e.g. "components/ui" for shadcn). */
  seedDirs: [],
  whitelist: [],
});

/**
 * Spatial Jurisdiction — role suffix → sanctioned directories.
 * A file bearing a suffix outside its `allowedDirs` is a
 * "mislocated citizen" (`structure.mislocated_citizen`).
 */
export const SPATIAL_JURISDICTION = Object.freeze({
  rules: [
    { suffix: ".view.tsx", description: "Top-level viewport / page wrapper component", casing: "PascalCase", allowedDirs: ["src/components", "src/app"] },
    { suffix: ".component.tsx", description: "Atomic UI component", casing: "PascalCase | kebab-case", allowedDirs: ["src/components", "src/app"] },
    { suffix: ".part.tsx", description: "Sub-component part of a larger feature", casing: "PascalCase", allowedDirs: ["src/components", "src/app"] },
    { suffix: ".hook.ts", description: "React hook (no JSX)", casing: "kebab-case", allowedDirs: ["src/hooks", "src/lib", "src/components", "src/app"] },
    { suffix: ".hook.tsx", description: "React hook that renders JSX (rare)", casing: "kebab-case", allowedDirs: ["src/hooks", "src/components", "src/app"] },
    { suffix: ".util.ts", description: "Pure utility (no JSX)", casing: "kebab-case", allowedDirs: ["src/lib", "src/util", "src/utils", "src/components", "src/app"] },
    { suffix: ".actions.ts", description: "Server-actions module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app"] },
    { suffix: ".constants.ts", description: "Lexicon / design-tokens module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app"] },
    { suffix: ".schema.ts", description: "Zod schema module", casing: "kebab-case", allowedDirs: ["src/lib", "src/util", "src/components", "src/app"] },
    { suffix: ".types.ts", description: "Types-only module", casing: "kebab-case", allowedDirs: ["src/lib", "src/types", "src/components", "src/app"] },
  ],
});

/** Role-suffix conventions used by `structure.missing_role_suffix`. */
export const ROLE_SUFFIXES = Object.freeze({
  known: [
    ".view.tsx", ".component.tsx", ".part.tsx", ".hook.ts", ".hook.tsx",
    ".actions.ts", ".actions.extras.ts", ".action.ts", ".constants.ts",
    ".schema.ts", ".schemas.ts", ".types.ts", "-types.ts", ".util.ts",
    ".utils.ts", ".service.ts", ".helpers.ts", ".helpers.tsx",
    ".template.tsx", ".conductor.tsx", ".dispatch.ts", ".config.ts",
    ".config.mjs", ".setup.ts", ".teardown.ts", ".page.ts",
  ],
  /** Framework-reserved filenames that must never be renamed. */
  canonicalNames: [
    "page.tsx", "layout.tsx", "route.ts", "error.tsx", "loading.tsx",
    "not-found.tsx", "template.tsx", "default.tsx", "middleware.ts",
    "global-error.tsx", "instrumentation.ts",
  ],
  constantsDirs: ["src/lib/constants"],
  schemasDirs: ["src/lib/schemas"],
});

/**
 * File Gravity Ceiling exemptions. An exempt file is still reported,
 * as `info`, with its reason. Each entry: { path, category, reason,
 * usage, reviewWhen, registered } — `path` is repo-relative POSIX.
 */
export const GRAVITY_EXEMPTIONS = Object.freeze({ entries: [] });

/**
 * Per-rule options. Every rule also honours the generic keys:
 *   disabled: boolean, severity: "error"|"warn"|"info", exclude: string[] (globs)
 */
export const RULES = Object.freeze({
  file_gravity_ceiling: { ceiling: 350, warnAt: 300 },
  raw_hex_colors: {
    exclude: ["**/tailwind.config.*", "**/*styles.constants.ts"],
  },
  locale_spelling: {
    // null = rule inactive. Presets: "en-GB" | "en-ZA" | "en-AU" | "en-NZ" | "en-US"
    dialect: null,
    extraReplacements: {},
  },
  direct_currency_formatting: {
    // [] = rule inactive. e.g. ["en-ZA"] flags `.toLocaleString("en-ZA")`.
    locales: [],
    include: ["src/components/**", "src/app/**"],
    exclude: ["**/formatters.*"],
    formatterHint: "the project's central currency formatter",
  },
  action_resilience_armor: {
    responseHint: "a typed result object (e.g. { success, data, error })",
  },
  console_log_in_actions: {
    include: ["**/lib/actions/**", "**/lib/services/**", "**/*.actions.ts", "**/*.action.ts"],
    loggerHint: "the project's structured logger",
  },
  utility_naming_convention: {
    include: ["**/lib/utils/**", "**/util/**", "**/utils/**"],
    // true = plain `.ts` modules in util dirs are accepted (only non-.ts flagged)
    allowPlainTs: true,
  },
  floating_point_currency: {
    include: ["**/lib/data/**", "**/lib/services/**", "**/lib/utils/**"],
    identifiers: ["amount", "total", "vat", "tax", "subtotal", "price"],
  },
});

/** Runtime defaults. The CLI can override every key. */
export const DEFAULTS = Object.freeze({
  reportDir: ".codesentry",
  reportFile: "report.json",
  tolerateFileErrors: true,
  maxSnippetChars: 240,
  /** Domain id attached to findings emitted by global (repo-wide) rules. */
  globalDomain: "global",
  /** Optional repo-relative dir holding consumer rule packs: <dir>/<category>/index.mjs */
  customRulesDir: null,
});

const codesentryConfig = Object.freeze({
  version: "2.2.0",
  categories: CATEGORIES,
  ignore: GLOBAL_IGNORE,
  testPatterns: TEST_PATTERNS,
  domains: DOMAINS,
  orphanCheck: ORPHAN_CHECK,
  spatialJurisdiction: SPATIAL_JURISDICTION,
  roleSuffixes: ROLE_SUFFIXES,
  gravityExemptions: GRAVITY_EXEMPTIONS,
  rules: RULES,
  defaults: DEFAULTS,
});

export default codesentryConfig;
