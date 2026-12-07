## C39 — Use the Org Wizard Route, Not the Bare UnifiedWizardConductor

### Date

2026-08-18

### Incident

After auto-routing a freshly-registered user to `/template` (the Org
Wizard route) via the `?onboarding=true` flag, the screenshot showed
an empty wizard body — just the "PROFILE SETUP" header + the user
avatar, with no step components rendered.

### Root Cause

The previous `app-shell.tsx::OnboardingTree` overlay mounted the
`UnifiedWizardConductor` directly with the `ORG_WIZARD_BLUEPRINT`:

```tsx
<UnifiedWizardConductor<Business>
  blueprint={ORG_WIZARD_BLUEPRINT}
  initialData={businessProfile}
  ...
/>
```

But `UnifiedWizardConductor` is a SLOTTED layout component — it renders
the blueprint's steps as `{children}` inside a "sovereign card"
container:

```tsx
<div className={s.frame_sovereignCard}>{children}</div>
```

The `app-shell.tsx::OnboardingTree` never passed the active step
component as `children`, so the conductor rendered an empty card. The
proper component to mount is `OrganisationWizard` (which wraps the
conductor + provides the active step component as `children`).

The Turn 1 fix was to use `OrganisationWizard` directly. But the
cleaner fix (per the user's guidance) is to DROP the `OnboardingTree`
overlay entirely and use the `/template` route which already renders
`OrganisationWizard` correctly.

### The Law

**When embedding the Org Wizard in the app shell, do NOT mount the
bare `UnifiedWizardConductor` with the `ORG_WIZARD_BLUEPRINT`.**

Use EITHER:

1. The canonical `/template` route (which renders `OrganisationWizard`
   directly — the simplest path), OR
2. The `OrganisationWizard` component (which wraps the conductor +
   provides the active step as `children`).

The bare `UnifiedWizardConductor` is for SLOTTED HOSTS only — the
parent component is responsible for choosing the active step
component from the blueprint and passing it as `children`.

### The Fix (this build)

1. **Dropped the `OnboardingTree` overlay entirely** from
   `src/app/app-shell.tsx`. The previous implementation
   bypassed the `OrganisationWizard` component and used the bare
   conductor — that's the root cause of the empty wizard body.

2. **Added a `showOnboarding` re-route effect** that auto-redirects
   the user to `/template` whenever they land on ANY non-public
   route with an incomplete business profile. The user menu stays
   accessible (logout / theme / bug-report) because the navbar is
   separate from the sidebar.

3. **Kept the `?onboarding=true` flag** on the registration redirect
   so the newly-registered user lands on the Org Wizard on first
   login.

4. **Removed the now-unused imports** (`UnifiedWizardConductor`,
   `executeUnifiedWizardSave`, `ORG_WIZARD_BLUEPRINT`, `Business`,
   `UserNav`, `InvoiceManagerLogo`) from `app-shell.tsx`.

### Diagnostic Pattern

When the wizard body is empty (just the header + avatar):

1. Check if the host is mounting `UnifiedWizardConductor` directly
   with `blueprint` + `initialData` but no `children`.
2. If yes, switch to `<OrganisationWizard initialProfile={...}
onUpdateProfile={...} />` OR redirect to `/template` (the canonical
   route) and let the wire it up via the existing `src/app/template/page.tsx`.

### Files Affected

- [`src/app/app-shell.tsx`](src/app/app-shell.tsx:1) — `OnboardingTree` removed; `showOnboarding` re-route effect added.
- [`src/app/template/page.tsx`](src/app/template/page.tsx:1) — canonical Org Wizard route (UNCHANGED — was already correct).
- [`src/components/unified-wizard/shared/steps/org/Organisation.wizard.tsx`](src/components/unified-wizard/shared/steps/org/Organisation.wizard.tsx:1) — the proper wrapper component (UNCHANGED).
