## C34 — Admin Action Status Unions Must Be Re-Exported, Not Just Imported

### Date

2026-08-18

### Incident

During the Landing Lead Capture & Super Admin Leads Hub (Turn 1) build, the
IDE surfaced `TS2459: Module "@/lib/actions/lead.admin.actions" declares
'LeadStatus' locally, but it is not exported.` when the admin page
(`src/app/admin/leads/page.tsx`) imported `LeadStatus` from the admin
actions file.

The status union was defined in `src/lib/actions/lead.actions.ts` (the
public-facing create action) and `import type`-ed into `lead.admin.actions.ts`
for the update-action's status field. The admin page imported both
`LeadRecord` and `LeadStatus` from the admin file — but the admin file
never re-exported the union, so consumers couldn't pull it from the
single canonical surface.

### Root Cause

The PKG-04 sibling-file pattern (`<feature>.actions.ts` +
`<feature>.admin.actions.ts`) was lifted from the support-ticket module
(`support-ticket.actions.ts` + `support-ticket.admin.actions.ts`). The
support-ticket module explicitly re-exports both `SupportTicketStatus`
and `SupportTicketType` from the admin file via:

```ts
export type {
  SupportTicketStatus,
  SupportTicketType,
} from "./support-ticket.actions";
```

(The `import type` line above is load-bearing — local code uses the
status union for the `allowed` array.)

The lead module was authored before the re-export line was added, so
the admin union was locally scoped — invisible to consumers.

### The Law

**When a `<feature>.actions.ts` file defines a status union (or any
shared type) that the sibling `<feature>.admin.actions.ts` file
consumes internally, the admin file MUST also re-export the union as a
public surface.** The import-then-use-re-export pattern is the
canonical contract — never rely on `import type` to make the union
visible to third-party consumers.

### The Fix

Add a re-export block immediately after the `import type` line in the
admin file:

```ts
import type { LeadStatus } from "./lead.actions";

// Re-export the canonical `LeadStatus` union so admin consumers can
// import both the status union + the admin record types from this file
// in a single import statement (mirrors the support-ticket pattern at
// [`support-ticket.admin.actions.ts`](src/lib/actions/support-ticket.admin.actions.ts:38)).
export type { LeadStatus } from "./lead.actions";
```

Then update the consumer to import the union from the admin file:

```ts
import type { LeadRecord, LeadStatus } from "@/lib/actions/lead.admin.actions";
```

### Diagnostic Pattern

When the IDE reports `TS2459` on a `import type { X } from
"@/lib/actions/<feature>.admin.actions"` AND `X` is referenced as a
type in the admin file's own declarations, check for a missing
re-export line. The TS2459 message is precise: the module declares the
type locally (via `import type`) but never `export`s it.

### Files Affected

- [`src/lib/actions/lead.actions.ts`](src/lib/actions/lead.actions.ts) — defines `LeadStatus`
- [`src/lib/actions/lead.admin.actions.ts`](src/lib/actions/lead.admin.actions.ts) — re-exports `LeadStatus`
- [`src/app/admin/leads/page.tsx`](src/app/admin/leads/page.tsx) — imports both from the admin file
- Reference pattern: [`src/lib/actions/support-ticket.admin.actions.ts`](src/lib/actions/support-ticket.admin.actions.ts:38)
