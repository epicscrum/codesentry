// CodeSentry — Invoice-Manager reference configuration
// -------------------------------------------------------------
// Drop this file at the Invoice-Manager repo root as
// `codesentry.config.mjs` to reproduce the EPIC-INFRA-003 setup on
// top of the app-agnostic @colin/codesentry defaults.
//
// Everything app-specific that used to be hard-coded in the rule packs
// (PDF carve-outs, ZAR formatting, South African English, the
// /lib/actions logger rule, document-layout jurisdictions) lives here.

const PDF_LAYOUTS = "app/documents/layouts/pdf";

export default {
  domains: [
    { id: "00-shared-files", root: "src", globs: ["**/*.ts", "**/*.tsx", "**/*.mjs", "**/*.js"], ignore: ["**/*.test.*"], categories: [] },
    { id: "10-ui-system", root: "src/components/ui", globs: ["**/*.tsx"], ignore: ["**/*.test.tsx", "**/*.stories.tsx"], categories: ["designSystem", "structure", "typeSafety"] },
    { id: "20-wizards", root: "src/components/unified-wizard", globs: ["**/*.tsx", "**/*.ts"], ignore: ["**/*.test.tsx"], categories: ["structure", "typeSafety", "schemas", "localization"] },
    { id: "30-actions-and-services", root: "src/lib/actions", globs: ["**/*.ts"], ignore: [], categories: ["schemas", "security", "runtimeSafety", "typeSafety"] },
    { id: "40-data-and-types", root: "src/lib/data", globs: ["**/*.ts"], ignore: [], categories: ["typeSafety", "schemas", "utility"] },
    { id: "50-firebase-layer", root: "src/lib/firebase", globs: ["**/*.ts"], ignore: [], categories: ["security", "runtimeSafety", "typeSafety"] },
  ],

  orphanCheck: {
    srcRoot: "src",
    extensions: [".ts", ".tsx"],
    pathAliases: { "@/": "src/" },
    engine: "auto", // knip is installed in Invoice-Manager (knip.json at repo root)
    seedDirs: ["components/ui", "app/providers"],
    entryPoints: [
      "app/layout.tsx",
      "app/page.tsx",
      "app/root-providers.tsx",
      "app/app-shell.tsx",
      "app/quotations/page.tsx",
      "app/invoices/page.tsx",
      "app/delivery-notes/page.tsx",
      "app/statements/create/page.tsx",
      "app/template/page.tsx",
    ],
    whitelist: [
      // (A) Unified-Wizard preview & PDF layout engine (next/dynamic)
      `${PDF_LAYOUTS}/ClassicLayout.pdf.tsx`,
      `${PDF_LAYOUTS}/DeliveryNoteLayout.pdf.tsx`,
      `${PDF_LAYOUTS}/ModernLayout.pdf.tsx`,
      `${PDF_LAYOUTS}/StatementLayout.pdf.tsx`,
      `${PDF_LAYOUTS}/classic-layout-styles.constants.ts`,
      `${PDF_LAYOUTS}/delivery-note-modern-styles.constants.ts`,
      `${PDF_LAYOUTS}/delivery-note-styles.constants.ts`,
      `${PDF_LAYOUTS}/DeliveryNoteHeader.tsx`,
      `${PDF_LAYOUTS}/DeliveryNoteQuantitiesTable.tsx`,
      `${PDF_LAYOUTS}/modern-layout-styles.constants.ts`,
      `${PDF_LAYOUTS}/shared/PdfBankingCard.component.tsx`,
      `${PDF_LAYOUTS}/shared/PdfFooterStacks.component.tsx`,
      `${PDF_LAYOUTS}/shared/PdfLineItemsTable.component.tsx`,
      `${PDF_LAYOUTS}/shared/PdfStatusStamp.component.tsx`,
      `${PDF_LAYOUTS}/statement-helpers.ts`,
      `${PDF_LAYOUTS}/statement-ledger-styles.constants.ts`,
      `${PDF_LAYOUTS}/statement-page-body.tsx`,
      `${PDF_LAYOUTS}/statement-styles.constants.ts`,
      `${PDF_LAYOUTS}/shared-layout-styles.constants.ts`,
      // (B) /login page
      "components/auth/LoginForm.schema.ts",
      "components/auth/LoginForm.view.tsx",
      // (C) Runtime-dispatched layouts (getLayoutComponent registry)
      "app/documents/layouts/ClassicLayout.tsx",
      "app/documents/layouts/ModernLayout.tsx",
      // (D) Provider chain
      "app/providers/brand-hydrator.tsx",
      // (E/F) Legacy aliases & quotation bridge
      "components/documents/line-item-editor.component.tsx",
      "components/documents/LineItemEditor.tsx",
      "components/documents/product-template-dialog.component.tsx",
      "components/documents/quotations/wizard/Quotation.defaults.ts",
      // Batch 5 restoration safety net
      "lib/services/quotation-service.ts",
      "lib/services/invoice-service.ts",
      "hooks/use-quote-actions.hook.ts",
      "hooks/use-invoice-actions.hook.ts",
      "components/documents/delivery-notes/wizard/steps/00-delivery-note-data-compiler.ts",
    ],
  },

  spatialJurisdiction: {
    rules: [
      { suffix: ".view.tsx", description: "Top-level viewport / page wrapper component", casing: "PascalCase", allowedDirs: ["src/components", "src/app", "src/components/ui/parts"] },
      { suffix: ".component.tsx", description: "Atomic UI component", casing: "PascalCase | kebab-case", allowedDirs: ["src/components", "src/app", "src/components/ui"] },
      { suffix: ".part.tsx", description: "Sub-component part of a larger feature", casing: "PascalCase", allowedDirs: ["src/components", "src/app"] },
      { suffix: ".hook.ts", description: "React hook (no JSX)", casing: "kebab-case", allowedDirs: ["src/hooks", "src/lib", "src/components", "src/app"] },
      { suffix: ".hook.tsx", description: "React hook that renders JSX (rare)", casing: "kebab-case", allowedDirs: ["src/hooks", "src/components", "src/app"] },
      { suffix: ".util.ts", description: "Pure utility (no JSX)", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app", "src/util"] },
      { suffix: ".actions.ts", description: "Server-actions module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app"] },
      { suffix: ".constants.ts", description: "Lexicon / design-tokens module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app", `src/${PDF_LAYOUTS}`] },
      { suffix: ".schema.ts", description: "Zod schema module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app", "src/util"] },
      { suffix: ".types.ts", description: "Types-only module", casing: "kebab-case", allowedDirs: ["src/lib", "src/components", "src/app"] },
    ],
  },

  gravityExemptions: {
    entries: [
      { path: "src/app/admin/lexicon-studio/page.tsx", category: "admin-tool", reason: "Lexicon Studio page shell; super-admin only.", usage: "Rarely: a super admin editing copy a few times a week.", reviewWhen: "The Studio feels slow to open or edit, or the file passes 700 lines.", registered: "2026-10-01" },
      { path: "src/lib/actions/lexicon-listing.action.ts", category: "admin-tool", reason: "Server action that parses constants files for the Studio.", usage: "Rarely: one call when the Studio loads a tab.", reviewWhen: "Listing a tab takes noticeably long, or the file passes 700 lines.", registered: "2026-10-01" },
      { path: "src/lib/actions/lexicon-writer.helpers.ts", category: "admin-tool", reason: "Pure helpers for the Studio's file writer; unit-tested.", usage: "Rarely: one call per saved key.", reviewWhen: "Saves become slow, or a second writer feature is added here.", registered: "2026-10-01" },
      { path: "src/lib/actions/lexicon-writer.action.ts", category: "admin-tool", reason: "Server action that writes constants files for the Studio.", usage: "Rarely: only when a super admin saves.", reviewWhen: "Saves become slow, or the file passes 600 lines.", registered: "2026-10-01" },
      { path: "src/app/admin/lexicon-studio/_components/LexiconKeyValueEditor.component.tsx", category: "admin-tool", reason: "Studio key/value editor component; super-admin only.", usage: "Rarely: only inside the Studio.", reviewWhen: "Typing or scrolling in the editor lags, or the file passes 600 lines.", registered: "2026-10-01" },
      { path: "src/lib/constants/lexicon-registry.constants.ts", category: "data", reason: "Route-to-constants registry: data, not logic.", usage: "Rarely: read when the Studio loads.", reviewWhen: "It passes 600 lines; then split entries into per-area files.", registered: "2026-10-01" },
      { path: "src/lib/constants/lexicon/01-lexicon-copy.constants.ts", category: "data", reason: "Studio copy constants: data, not logic.", usage: "Rarely: Studio only.", reviewWhen: "It passes 600 lines.", registered: "2026-10-01" },
      { path: "src/components/ui/sidebar.tsx", category: "tooling", reason: "Vendored third-party shadcn/ui sidebar primitive.", usage: "Global application navigation frame.", reviewWhen: "Shadcn releases upstream primitive refactor.", registered: "2026-11-08" },
      { path: "src/lib/data/document-types.ts", category: "schema", reason: "Central domain data contracts and document schemas.", usage: "Shared type definitions across all document flows.", reviewWhen: "Modularized into domain-specific schemas.", registered: "2026-11-08" },
    ],
  },

  rules: {
    raw_hex_colors: { exclude: ["**/pdf/**", "**/*.pdf.tsx", "**/*styles.constants.ts", "**/tailwind.config.*"] },
    locale_spelling: { dialect: "en-ZA" },
    direct_currency_formatting: {
      locales: ["en-ZA"],
      formatterHint: "ZAR.format(value) from '@/lib/utils/formatters'",
    },
    action_resilience_armor: { responseHint: "a StandardResponse" },
    console_log_in_actions: {
      include: ["**/lib/actions/**", "**/lib/services/**"],
      loggerHint: "the institutional logger from '@/lib/logger'",
    },
    floating_point_currency: { include: ["**/lib/data/**", "**/lib/services/**"] },
  },

  defaults: {
    globalDomain: "06-remaining-files",
  },
};
