---
name: ts-resilience-contracts
description: Dual ESM/CJS TypeScript package rules, explicit .js relative imports, dist smoke checks, and RFC-7807 HTTP contracts.
---

# TypeScript Resilience & Contracts

1. **Explicit `.js` Extensions in ESM:** Every relative `import`/`export` in `src/*.ts(x)` must use `.js` (e.g. `./types.js`) so Node native ESM (`dist/esm/`) resolves cleanly.
2. **Built-Output Smoke Check:** Every package CI & `prepublishOnly` must import `./dist/esm/index.js` directly in Node (`npm run smoke`).
3. **Cross-Boundary HTTP Contracts:** Pass `x-correlation-id`, `app_id`, and `business_id` on `/api/v1/*` calls and return RFC-7807 Problem Details on errors.
