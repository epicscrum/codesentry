// CodeSentry Rule Pack: Runtime Safety (Pillar 09 — Error Resilience & Input Safety)
// -------------------------------------------------------------
import { appliesTo, isLineComment, ruleOptions, scanLines } from "../../src/core/rule-utils.mjs";

const isActionFile = (rel, content) =>
  /\.actions?\.(ts|js|mjs)$/.test(rel) || /^\s*['"]use server['"]/m.test(content);

export const runtimeSafetyRules = [
  {
    id: "action_resilience_armor",
    description: "Server actions must wrap async logic in try/catch and return a typed result",
    scan(content, rel, ctx) {
      if (!isActionFile(rel, content) || !appliesTo(rel, ctx, "action_resilience_armor")) return [];
      const hasExportedFn =
        /export\s+(?:default\s+)?(?:async\s+)?function\b/.test(content) ||
        /export\s+const\s+\w+\s*=\s*(?:async\s*)?\(/.test(content);
      if (!hasExportedFn || /\btry\s*\{/.test(content)) return [];
      const { responseHint } = ruleOptions(ctx, "action_resilience_armor");
      return [{
        rule: "action_resilience_armor",
        severity: "warn",
        targetToken: null,
        snippet: "Server action module exports functions without any try/catch block",
        recommendation: `Wrap each action body in try/catch and return ${responseHint ?? "a typed result object"} instead of throwing to the client.`,
        meta: { file: rel },
      }];
    },
  },
  {
    id: "console_log_in_actions",
    description: "Server actions and services should use the structured logger instead of raw console calls",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "console_log_in_actions")) return [];
      const { loggerHint } = ruleOptions(ctx, "console_log_in_actions");
      return scanLines(
        content,
        /\bconsole\.(log|error|warn|info|debug)\s*\(/g,
        (m) => ({
          rule: "console_log_in_actions",
          severity: "info",
          targetToken: `console.${m[1]}`,
          recommendation: `Use ${loggerHint ?? "the project's structured logger"} instead of raw console.${m[1]}.`,
        }),
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
  {
    id: "empty_catch",
    description: "Empty catch blocks / no-op .catch() handlers silently swallow runtime errors",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "empty_catch")) return [];
      return scanLines(
        content,
        /\bcatch\s*(?:\(\s*\w*\s*\))?\s*\{\s*\}|\.catch\s*\(\s*\(\s*\w*\s*\)\s*=>\s*(?:\{\s*\}|null|undefined)\s*\)/g,
        (m) => ({
          rule: "empty_catch",
          severity: "warn",
          targetToken: m[0].replace(/\s+/g, " "),
          recommendation: "Handle or log the error (or add a comment inside the block explaining why ignoring it is safe).",
        }),
        { oncePerLine: true, skipLine: isLineComment }
      );
    },
  },
];

export default runtimeSafetyRules;
