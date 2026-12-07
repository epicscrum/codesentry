// CodeSentry Rule Pack: Structure (Pillar 01)
// -------------------------------------------------------------
import {
  runOrphanCheck,
  runMislocatedCitizenCheck,
  runMissingRoleSuffixCheck,
} from "../../src/core/scanner.mjs";
import { appliesTo, isLineComment, ruleOptions, scanLines } from "../../src/core/rule-utils.mjs";

export const structureRules = [
  {
    id: "file_gravity_ceiling",
    description: "Files approaching or exceeding the line-count gravity ceiling (default 350, C74)",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "file_gravity_ceiling")) return [];
      const { ceiling = 350, warnAt = 300 } = ruleOptions(ctx, "file_gravity_ceiling");
      const lineCount = content.split(/\r?\n/).length;
      if (lineCount < warnAt) return [];

      const exemption = ctx?.config?.gravityExemptions?.entries?.find(
        (entry) => entry.path === rel
      );
      if (exemption) {
        return [{
          rule: "file_gravity_ceiling",
          severity: "info",
          targetToken: null,
          snippet: `// file has ${lineCount} lines (ceiling: ${ceiling}) — EXEMPT (${exemption.category})`,
          recommendation: `Exempt: ${exemption.reason} Usage: ${exemption.usage} Review when: ${exemption.reviewWhen}`,
          meta: { lineCount, ceiling, exempt: true },
        }];
      }
      const over = lineCount > ceiling;
      return [{
        rule: "file_gravity_ceiling",
        severity: "warn",
        targetToken: null,
        snippet: `// file has ${lineCount} lines (ceiling: ${ceiling})`,
        recommendation: over
          ? "File exceeds the gravity ceiling: split into sub-hooks / sub-components / helpers, or register a gravityExemptions entry."
          : "Approaching the gravity ceiling: plan a split before it is crossed.",
        meta: { lineCount, ceiling, over },
      }];
    },
  },
  {
    id: "orphan_check",
    global: true,
    description: "Source files under srcRoot that are not reachable from any entry point",
    scan(_content, _rel, ctx) {
      return runOrphanCheck(ctx);
    },
  },
  {
    id: "mislocated_citizen",
    description: "File bears a role suffix but lives outside its jurisdictional directory",
    scan(_content, rel, ctx) {
      if (!appliesTo(rel, ctx, "mislocated_citizen")) return [];
      return runMislocatedCitizenCheck(rel, ctx);
    },
  },
  {
    id: "missing_role_suffix",
    description: "File content matches an architectural role but lacks the required role suffix",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "missing_role_suffix")) return [];
      return runMissingRoleSuffixCheck(content, rel, ctx);
    },
  },
  {
    id: "pom_scope_bypass",
    description: "Playwright Page Object calls page.locator() directly instead of scoping through this.scope (L49)",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "pom_scope_bypass")) return [];
      const norm = rel.replace(/\\/g, "/");
      if (!/(?:page-objects|\.page\.ts$)/.test(norm) || /BasePage/.test(norm)) return [];
      return scanLines(
        content,
        /\b(?:this\.)?page\.locator\s*\(/g,
        (m) => {
          if (/page\.locator\s*\(\s*["']main["']\s*\)/.test(m.input ?? "")) return null;
          return {
            rule: "pom_scope_bypass",
            severity: "warn",
            targetToken: m[0].trim(),
            recommendation: "Use `this.scope.locator(...)` (from BasePage `<main>`) instead of `page.locator(...)`.",
          };
        },
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
];

export default structureRules;
