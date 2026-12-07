// CodeSentry Rule Pack: Utility (Pillar 07 — Defensive Math & Utilities)
// -------------------------------------------------------------
import { appliesTo, ruleOptions, scanLines } from "../../src/core/rule-utils.mjs";

const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const utilityRules = [
  {
    id: "utility_naming_convention",
    description: "Modules in utility directories should carry a .util.ts / .utils.ts suffix",
    scan(_content, rel, ctx) {
      if (!appliesTo(rel, ctx, "utility_naming_convention")) return [];
      const { allowPlainTs = true } = ruleOptions(ctx, "utility_naming_convention");
      const base = rel.split("/").pop();
      if (/\.utils?\.ts$/.test(base) || base.startsWith("index.")) return [];
      if (allowPlainTs && base.endsWith(".ts")) return [];
      return [{
        rule: "utility_naming_convention",
        severity: "info",
        targetToken: base,
        snippet: `Utility file '${base}' does not end with .util.ts`,
        recommendation: "Suffix utility modules with .util.ts or .utils.ts (no JSX in utilities).",
        meta: { file: rel },
      }];
    },
  },
  {
    id: "floating_point_currency",
    description: "Floating-point multiplication on monetary values without integer/rounding guard",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "floating_point_currency")) return [];
      const { identifiers = [] } = ruleOptions(ctx, "floating_point_currency");
      if (identifiers.length === 0) return [];
      const names = identifiers.map(escapeRx).join("|");
      const rx = new RegExp(`\\b\\w*(?:${names})\\w*\\s*[*/]\\s*\\d*\\.\\d+`, "gi");
      return scanLines(
        content,
        rx,
        (m) => ({
          rule: "floating_point_currency",
          severity: "warn",
          targetToken: m[0],
          recommendation: "Compute money in integer cents (or a decimal library) and round explicitly (Math.round).",
        }),
        { skipLine: (line) => /Math\.(round|floor|ceil|trunc)|toFixed\(/.test(line) }
      );
    },
  },
];

export default utilityRules;
