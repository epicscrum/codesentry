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
  {
    id: "zero_drawer_sheet",
    description: "Single-Overlay Law: <Sheet> is reserved for the AppShell mobile navigation sidebar; every other overlay is a centred <Dialog>",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "zero_drawer_sheet")) return [];
      if (
        rel.endsWith("components/ui/sheet.tsx") ||
        rel.endsWith("components/ui/sidebar.tsx") ||
        rel.includes("src/components/layout/")
      ) {
        return [];
      }
      const rx = /from\s+["']@\/components\/ui\/sheet["']|<Sheet(?:Content)?\b/g;
      return scanLines(
        content,
        rx,
        (m) => ({
          rule: "zero_drawer_sheet",
          severity: "error",
          targetToken: m[0],
          recommendation:
            "Replace <Sheet> with a centred <Dialog> modal (@/components/ui/dialog). <Sheet> is reserved for AppShell mobile navigation.",
        }),
        { oncePerLine: true }
      );
    },
  },
  {
    id: "central_date_formatter",
    description: "Raw ISO slicing (toISOString().slice(0, 10)) or toLocaleDateString in UI files outside the central formatters; use formatDate() (DD MMM YYYY)",
    scan(content, rel, ctx) {
      if (!appliesTo(rel, ctx, "central_date_formatter")) return [];
      const inUi = rel.includes("src/app/") || rel.includes("src/components/");
      if (!inUi || /\.(test|spec)\.[tj]sx?$/.test(rel)) return [];
      const lines = content.split(/\r?\n/);
      const rx = /toISOString\(\)\s*\.(?:slice|substring)\(\s*0\s*,\s*10\s*\)|\.toLocaleDateString\b/g;
      return scanLines(
        content,
        rx,
        (m, line, i) => {
          const allowed =
            line.includes("codesentry-allow: iso-date") ||
            (i > 0 && lines[i - 1].includes("codesentry-allow: iso-date"));
          if (allowed) return null;
          return {
            rule: "central_date_formatter",
            severity: "error",
            targetToken: m[0],
            recommendation:
              "Display dates through formatDate() (DD MMM YYYY). For machine values (input defaults, filenames) add `// codesentry-allow: iso-date (reason)`.",
          };
        },
        { oncePerLine: true }
      );
    },
  },
];

export default designSystemRules;
