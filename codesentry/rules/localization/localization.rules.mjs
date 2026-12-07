// CodeSentry Rule Pack: Localization (Pillar 06 — Language & Standards)
// -------------------------------------------------------------
// Both rules are OPT-IN: they stay inactive until the consumer sets
// `rules.locale_spelling.dialect` / `rules.direct_currency_formatting.locales`.
import { appliesTo, ruleOptions, scanLines } from "../../src/core/rule-utils.mjs";

/** -ise / -our spellings (Commonwealth English) keyed by the US form. */
const COMMONWEALTH = Object.freeze({
  organize: "organise",
  organized: "organised",
  organization: "organisation",
  organizations: "organisations",
  colorize: "colourise",
  colorized: "colourised",
  customize: "customise",
  customized: "customised",
  customization: "customisation",
  synchronize: "synchronise",
  synchronized: "synchronised",
  authorize: "authorise",
  authorized: "authorised",
  authorization: "authorisation",
  finalize: "finalise",
  finalized: "finalised",
  favorite: "favourite",
  favorites: "favourites",
  cancelation: "cancellation",
});

const US = Object.freeze(
  Object.fromEntries(Object.entries(COMMONWEALTH).map(([us, cw]) => [cw, us]))
);

export const DIALECT_PRESETS = Object.freeze({
  "en-GB": COMMONWEALTH,
  "en-ZA": COMMONWEALTH,
  "en-AU": COMMONWEALTH,
  "en-NZ": COMMONWEALTH,
  "en-US": US,
});

const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function matchCase(source, target) {
  if (source === source.toUpperCase()) return target.toUpperCase();
  if (source[0] === source[0].toUpperCase()) return target[0].toUpperCase() + target.slice(1);
  return target;
}

export const localizationRules = [
  {
    id: "locale_spelling",
    description: "User-facing string literals must use the project's configured English dialect",
    scan(content, rel, ctx) {
      const { dialect, extraReplacements = {} } = ruleOptions(ctx, "locale_spelling");
      if (!dialect || !appliesTo(rel, ctx, "locale_spelling")) return [];
      const map = { ...(DIALECT_PRESETS[dialect] ?? {}), ...extraReplacements };
      const words = Object.keys(map);
      if (words.length === 0) return [];

      const wordRx = new RegExp(`\\b(${words.map(escapeRx).join("|")})\\b`, "gi");
      const stringRx = /(["'`])((?:\\.|(?!\1).)*)\1/g;
      return scanLines(
        content,
        stringRx,
        (m) => {
          const hit = m[2].match(wordRx);
          if (!hit) return null;
          const word = hit[0];
          const suggested = matchCase(word, map[word.toLowerCase()]);
          return {
            rule: "locale_spelling",
            severity: "warn",
            targetToken: word,
            recommendation: `Use ${dialect} spelling '${suggested}' instead of '${word}'.`,
            meta: { word, suggested, dialect },
          };
        },
        { skipLine: (line) => /^\s*(import|export\s+\*|\/\/)/.test(line) }
      );
    },
  },
  {
    id: "direct_currency_formatting",
    description: "UI code must use the central currency formatter instead of raw toLocaleString(<locale>)",
    scan(content, rel, ctx) {
      const { locales = [], formatterHint } = ruleOptions(ctx, "direct_currency_formatting");
      if (locales.length === 0 || !appliesTo(rel, ctx, "direct_currency_formatting")) return [];
      const rx = new RegExp(
        `\\.toLocaleString\\s*\\(\\s*["'](?:${locales.map(escapeRx).join("|")})["']`,
        "g"
      );
      return scanLines(
        content,
        rx,
        (m) => ({
          rule: "direct_currency_formatting",
          severity: "warn",
          targetToken: m[0],
          recommendation: `Use ${formatterHint ?? "the central currency formatter"} instead of direct toLocaleString.`,
        }),
        { oncePerLine: true }
      );
    },
  },
];

export default localizationRules;
