## C58 — Registration `ContinueWithGoogleButton` Import-Contract Drift

### Date

2026-08-24

### Incident

- `src/app/register/page.tsx:48` imported a non-existent named export:
  ```ts
  import { ContinueWithGoogleButton } from "@/components/auth/RegistrationPresentation.component";
  ```
- TypeScript:
  ```
  error TS2305: Module '"@/components/auth/RegistrationPresentation.component"' has no exported member 'ContinueWithGoogleButton'.
  ```
- `RegistrationPresentation.component.tsx:159` only re-exports `Field` + `ORDivider` (and defines `RegistrationFormView`); no Google CTA surface.
- Secondary bug observed at `src/app/register/page.tsx:241`:
  ```ts
  onClick={() => setShowPassword(true)}
  ```
  Always sets the show flag to `true` — the “Hide password” path was unreachable.

### Root Cause

Two independent regressions stacked on the registration orchestrator:

1. **Import-contract drift.** `RegistrationPresentation.component` had its public surface trimmed to the form-view composition; the page still referenced a `ContinueWithGoogleButton` that no longer existed. The presentation file kept a no-op `void (null as typeof Button | null);` reference to satisfy `no-unused-vars` after the trim, leaking architectural debt.
2. **Toggle symmetry violation.** The password toggle was implemented as `setShowPassword(true)` instead of `setShowPassword((prev) => !prev)`, so once revealed the user could never re-hide the field.

Both defects violate the “Single-Source-of-Truth” UX law (§7.3) and the “Read-Before-Write” tool law (§5) — the import contract was never re-grounded against the presentation file’s actual exports.

### The Law

- A page that imports a named React component MUST verify the named export exists in the target module’s export table before the import statement ships; orphan named imports are TS2305 defects, not style nits.
- When a presentation file loses an export surface, the consuming page owns the replacement CTA locally rather than re-importing a non-existent symbol.
- A toggle affordance (`showPassword`, `showMenu`, `darkMode`) MUST toggle state via the functional updater (`setX(prev => !prev)`); never collapse the boolean to a constant on the hide path.

### The Fix

1. Drop the dead named import from `src/app/register/page.tsx:48`.
2. Add `import { Button } from "@/components/ui/button";` and render a self-contained Google CTA at `src/app/register/page.tsx:131` using the shared `Button` primitive (full-width, brand outline variant, inline Google “G” SVG).
3. Replace `setShowPassword(true)` with `setShowPassword((prev) => !prev)` at `src/app/register/page.tsx:241` so the toggle is symmetric.
4. Run `npx eslint "src/app/register/page.tsx" --fix` and `npx tsc -p tsconfig.json --noEmit` to verify the contract.

### Files Affected

- `src/app/register/page.tsx`
- `src/components/auth/RegistrationPresentation.component.tsx` (kept as-is; orchestrator owns the CTA)
- `.cline/lessons/00-master-index.md` (append lookup row C58)
- `examples/invoice-manager-reference/lessons/vault/C58-registration-google-button-contract-drift.md` (this file)
