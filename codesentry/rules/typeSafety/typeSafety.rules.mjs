// CodeSentry Rule Pack: Type Safety (Pillar 03 — TypeScript)
// -------------------------------------------------------------
import { appliesTo, isLineComment, scanLines } from "../../src/core/rule-utils.mjs";

const isTs = (rel) => /\.(ts|tsx|mts|cts)$/.test(rel);

export const typeSafetyRules = [
  {
    id: "explicit_any",
    description: "Use of `any` in TypeScript code",
    scan(content, rel, ctx) {
      if (!isTs(rel) || !appliesTo(rel, ctx, "explicit_any")) return [];
      const rx = /(?::\s*any|\bas\s+any|<any>)(?![A-Za-z0-9_])/g;
      return scanLines(
        content,
        rx,
        (m) => ({
          rule: "explicit_any",
          severity: "warn",
          targetToken: m[0].trim(),
          recommendation: "Replace `any` with a precise type or `unknown` plus narrowing.",
        }),
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
  {
    id: "ts_suppression",
    description: "Use of @ts-ignore or @ts-nocheck suppressions",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "ts_suppression", { skipDeclarations: false })) return [];
      return scanLines(
        content,
        /@ts-(?:ignore|nocheck)\b/g,
        (m) => ({
          rule: "ts_suppression",
          severity: "warn",
          targetToken: m[0],
          recommendation:
            "Fix the underlying type error. If unavoidable, prefer `@ts-expect-error <reason>` so the suppression self-expires.",
        }),
        { oncePerLine: true }
      );
    },
  },
];

export default typeSafetyRules;
