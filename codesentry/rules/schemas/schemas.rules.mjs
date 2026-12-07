// CodeSentry Rule Pack: Schemas (Pillar 02 — Schemas)
// -------------------------------------------------------------
import { appliesTo, scanLines } from "../../src/core/rule-utils.mjs";

const isSchemaFile = (rel) => /\.schemas?\.ts$/.test(rel);

export const schemasRules = [
  {
    id: "zod_schema_convention",
    description: "Exported Zod schemas in .schema.ts files must follow the PascalCaseSchema naming convention",
    scan(content, rel, ctx) {
      if (!isSchemaFile(rel) || !appliesTo(rel, ctx, "zod_schema_convention")) return [];
      const rx = /export\s+const\s+([A-Za-z0-9_]+)\s*=\s*z\./g;
      return scanLines(content, rx, (m) => {
        const identifier = m[1];
        if (/^[A-Z][A-Za-z0-9]*Schema$/.test(identifier)) return null;
        const suggested = identifier.charAt(0).toUpperCase() + identifier.slice(1).replace(/Schema$/i, "") + "Schema";
        return {
          rule: "zod_schema_convention",
          severity: "warn",
          targetToken: identifier,
          recommendation: `Rename schema constant '${identifier}' to '${suggested}' (Pillar 02).`,
          meta: { identifier, suggested },
        };
      });
    },
  },
  {
    id: "schema_zod_presence",
    description: "Files with a .schema.ts suffix must import Zod for their validation contracts",
    scan(content, rel, ctx) {
      if (!isSchemaFile(rel) || !appliesTo(rel, ctx, "schema_zod_presence")) return [];
      if (/from\s+["']zod(?:\/[^"']*)?["']/.test(content)) return [];
      return [{
        rule: "schema_zod_presence",
        severity: "warn",
        targetToken: null,
        snippet: content.split(/\r?\n/)[0]?.slice(0, 100) ?? "",
        recommendation: "Import Zod and express the contract as a Zod schema, or drop the .schema.ts suffix.",
        meta: { file: rel },
      }];
    },
  },
];

export default schemasRules;
