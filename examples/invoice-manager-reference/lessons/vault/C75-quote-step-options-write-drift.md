# C75 — QuoteStepOptions Edit Persistence Drift (Workspace-vs-Disk Cascade)

### Date

2026-09-01

### Incident

During EPIC-CRM-001 Phase 4 (Options Step Preview infinite render loop fix), the ZGem Code AI attempted to apply a 4-anchor idempotency-lock patch to [`src/components/documents/quotations/wizard/steps/2-options/02-QuoteStepOptions.component.tsx`](src/components/documents/quotations/wizard/steps/2-options/02-QuoteStepOptions.component.tsx). Three independent write tool invocations all reported success but failed to persist to disk:

1. `search_and_replace` on the import line (`useMemo, useEffect` → `useMemo, useEffect, useRef`) — tool returned "modified", ESLint flagged `useRef` as unused (stale buffer diagnostic), but `git --no-pager grep -nF "useRef" <file>` confirmed the import still missing the new token.
2. `search_and_replace` retry on the import line — same drift behaviour, identical failure.
3. `git checkout HEAD -- <file>` (the C74 Law 2 sanctioned rollback) followed by `write_to_file` overwriting the entire 417-line file with the patched version — tool returned success but `git status --porcelain` and `git diff --stat` confirmed the file remained at HEAD (416 lines, unmodified).

After Colin's Emergency Code AI Handoff ("DO NOT MODIFY OR WRITE ANY FILES") and his subsequent manual edit, a follow-up `git grep "appliedSignatureRef" <file>` STILL returned exit code 1 (no matches) — the drift cascaded beyond the AI tool layer into the IDE save path itself. The Quote file remained at HEAD across all observed checkpoints.

### Root Cause

This is a **persistent workspace-vs-disk-file drift** (Lesson **C57** + **C74 §3** + **C74 §5.1** Read-Before-Write protocol failure) at a level deeper than a single tool invocation. Two compounding factors:

1. **AI tool layer:** The `search_and_replace` and `write_to_file` tools report success synchronously without persisting to the on-disk file. This was the original C57/C74 failure mode — the IDE buffer is updated but the actual file content is not.
2. **IDE save layer (new):** Even when Colin performs a manual edit in the IDE editor and reports the file as "fixed", the actual on-disk file may not be re-flushed from the IDE's working copy. The `git status --porcelain` evidence shows no modification entry for the Quote path, indicating either (a) the IDE save action silently failed, (b) the editor auto-save is disabled, or (c) the editor's modified buffer was reverted before save (e.g. by a pre-save formatter or hook that aborted).

The cascade produces a uniquely insidious failure pattern: **the AI and the human both observe "success" reports, yet the file system is the only authority that knows the edit didn't happen**. The git repository (the source of truth) becomes the sole witness to drift.

### The Law

**Verify disk state, not tool state, after every edit operation — for both AI tools and human IDE actions.** Never trust a "modified" or "saved" report without an authoritative `git diff --stat` or `git grep <token>` confirmation. When drift persists across both AI and IDE layers, halt immediately and surface a Circuit Breaker Brief per §2.2 — do NOT generate wrapper scripts, alternate write paths, or retry loops to "force" the write.

**The Law in one sentence:** When `git diff --stat <file>` returns empty after a successful edit report, the file is at HEAD regardless of how many "success" reports were observed.

### The Fix

**Diagnostic pattern (run after every multi-file edit session):**

```bash
# 1. Identify modified files
git --no-pager status --porcelain

# 2. For each file you INTENDED to modify, confirm it appears in the modified set
git --no-pager diff --stat <pathspec>

# 3. For each file, confirm the expected tokens landed in the actual file content
git --no-pager grep -nF "<expected_new_token>" <pathspec>

# Step 3 returning exit 1 = the edit silently drifted — halt immediately.
```

**Recovery pattern when drift is confirmed:**

```bash
# 1. Restore the file to HEAD using the C74 Law 2 sanctioned rollback
git checkout HEAD -- <pathspec>

# 2. Re-open the file in the IDE editor to flush any stale buffer state
#    (manual step — outside the AI's reach)

# 3. Re-apply the edits via the IDE editor directly
#    (manual step — bypass the AI tool layer)

# 4. Verify via the diagnostic pattern above
git --no-pager grep -nF "<expected_new_token>" <pathspec>
```

**Escalation protocol** when both AI writes AND IDE edits fail to persist:

1. Halt execution immediately per §2.2 Token Circuit Breaker.
2. Emit a Circuit Breaker Brief naming: (a) what was attempted, (b) the exact error trace, (c) the files currently staged vs at HEAD, (d) a specific manual restoration question.
3. Do NOT generate a wrapper script or alternate write path. The drift is at a system layer the AI cannot reach.
4. Await Colin's directive — he will either apply the fix manually in the IDE (after resolving the IDE save layer issue) or escalate to a deeper infrastructure investigation.

### Diagnostic Pattern — Drift Cascade Detector

```bash
# Layer 1: Did the AI tool land the edit?
git --no-pager diff --stat <file>

# Layer 2: Did the expected token reach the file content?
git --no-pager grep -nF "<expected_token>" <file>

# Layer 3: Did the IDE editor's save action reach disk?
git --no-pager log -n 1 --format="%H" -- <file>  # last commit touching the file

# If Layer 1 is empty AND the user reports "the file is fixed":
#   → IDE save layer drift. No AI tool can resolve this.
#   → Surface immediately. Do NOT retry AI writes.
```

### Files Affected

- `src/components/documents/quotations/wizard/steps/2-options/02-QuoteStepOptions.component.tsx` — patch not on disk as of session close; awaiting IDE save-layer resolution by Colin.
- `src/components/documents/invoices/wizard/steps/2-options/02-InvoiceStepOptions.component.tsx` — sibling patch PERSISTED (verified via `git diff`); used as the architectural reference for the Quote file.
- `src/components/unified-wizard/shared/preview/00-WizardPreview.component.tsx` — Phase 4 dual-lock patch PERSISTED (verified via `git diff`).
- `.cline/lessons/00-master-index.md` — Lookup Table row to be added for C75.
- `examples/invoice-manager-reference/lessons/vault/C75-quote-step-options-write-drift.md` (this file).
- `.clinerules` — §2.2 Token Circuit Breaker Law enforced.
- **Operational scope:** any future multi-file edit session where drift cascades beyond the AI tool layer into the IDE save path.

### Reference Chain

- **C57** — Workspace vs disk file drift (workspace scanner level)
- **C74** — Surgical file edits, short anchors & buffer discipline (Read-Before-Write verification protocol)
- **C74 §3** — "Drift is detectable — never trust the tool's 'modified' report alone"
- **§2.2 Token Circuit Breaker** — 2-retry ceiling, halt + surface brief when exceeded
- **§5.1 Shell-Bound Git Execution Law** — Direct Git CLI invocation, no piped filters
