// CodeSentry Rule Pack: Design System (Pillars 04 & 05 — Geometry & Styles)
// -------------------------------------------------------------
import { appliesTo, scanLines } from "../../src/core/rule-utils.mjs";

export const designSystemRules = [
  {
    id: "spacing_tokens",
    description: "Arbitrary Tailwind spacing tokens (e.g. h-3.5, w-2.5) outside the standard scale",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "spacing_tokens")) return [];
      const rx = /\b(h|w|m|p|mt|mb|ml|mr|mx|my|pt|pb|pl|pr|px|py|gap|space-[xy])-(?:3\.5|2\.5|1\.5)\b/g;
      return scanLines(content, rx, (m) => ({
        rule: "spacing_tokens",
        severity: "warn",
        targetToken: m[0],
        recommendation: `Replace arbitrary ${m[0]} with a standard scale token (e.g. ${m[1]}-4 / ${m[1]}-3).`,
      }));
    },
  },
  {
    id: "raw_hex_colors",
    description: "Arbitrary hex colour utilities (e.g. bg-[#...]) instead of design-system tokens",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "raw_hex_colors")) return [];
      const rx = /\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to)-\[#[0-9a-fA-F]{3,8}\]/g;
      return scanLines(content, rx, (m) => ({
        rule: "raw_hex_colors",
        severity: "warn",
        targetToken: m[0],
        recommendation: `Replace arbitrary ${m[0]} with a palette token or CSS variable.`,
      }));
    },
  },
];

export default designSystemRules;
