# C74 — Surgical File Edits, Short Anchors & Buffer Discipline

### Date

2026-08-31

### Incident

During the EPIC-CRM-001 Part 2.3 + Part 3 implementation, multiple `search_and_replace` calls reported success but did NOT actually land the edit on disk. Symptom pattern: the `tsc -p ./tsconfig.json` gate or a subsequent `search_files` query revealed the file content was unchanged from the prior state. Worse, one PowerShell `-replace` regex on a multi-line string clobbered an unrelated `const` declaration because the pattern's `\|\|` escape matched a wider character set than intended.

### Root Cause

The codebase's primary editing tool — `search_and_replace` — silently fails to write when:

1. The anchor string contains characters whose byte representation differs between the IDE buffer and the on-disk file (e.g. Unicode `🏛️` em-dash vs hyphen, CRLF vs LF).
2. The anchor spans >10 lines and the tool returns success but only persists a partial match (drift).
3. The anchor is non-unique and the tool replaces a different occurrence than intended.

The downstream failure mode is **workspace-vs-disk drift** — the IDE buffer updates, the disk file doesn't, and subsequent `read_file` calls expose the discrepancy only when the user reads back the actual disk state. This is the same drift pattern documented in lesson **C57** for workspace scans, but at the file-write level.

Additionally, **terminal regex string replacements** (`-replace`, `sed -i`, `awk`) are hazardous on source code files because:

- They silently re-encode line endings (LF → CRLF on Windows; CR → LF on macOS).
- They escape characters unpredictably (`|`, `\`, `"`) and can clobber unrelated declarations.
- They do not validate TypeScript context — a regex that matches in a string literal will still match in code.

### The Law

**Surgical File Edits, Short Anchors & Buffer Discipline** — 4 binding rules for every Code AI file edit:

**Law 1 — Short-Anchor Discipline:**
All `search_and_replace` calls MUST use concise, 2-to-4 line anchors maximum. Never pass 10+ line context blocks as search targets. The anchor MUST be **unique** within the file (verify via `git --no-pager grep -nF "<anchor>" <file>` before invoking the tool).

**Law 2 — Prohibit Terminal Regex on Source Code:**
Terminal regex string replacements (`-replace`, `sed`, `awk`, `perl -i`) are PROHIBITED on source code files. Use `search_and_replace` with a 2-to-4 line literal anchor instead. The ONLY exception is a 1-shot `git checkout HEAD -- <file>` ROLLBACK — never forward edits.

**Law 3 — Read-Before-Write Protocol:**
Before invoking `search_and_replace`, run `read_file` (slice mode with a tight offset) to inspect the exact target lines as they exist on disk. Then invoke `search_and_replace` against that exact content. If the tool returns success, run `search_files` (or `git --no-pager grep -n`) to verify the edit landed. Drift is detectable — never trust the tool's "modified" report alone.

**Law 4 — Modular Sibling Isolation (350-Line Ceiling):**
When a feature extension would push a file past the 350-line gravity ceiling, isolate the new behaviour into a `*.helpers.ts` sibling file (or split the file per the C13 lesson). The current scope of "audit + implement + edit" tasks commonly exceeds 300-line targets per file when monolithic edits are attempted; modular isolation prevents drift cycles caused by over-long anchor strings.

### The Fix

**Law 1 — short anchors in action:**

```ts
// ✅ CORRECT — 3-line unique anchor with full context:
await verifySession(rawBusinessId);
const validation = QuickAddInputSchema.safeParse({
  business_id: rawBusinessId,
  name: rawName,

// ❌ WRONG — 25-line anchor (will silently drift on em-dash boundaries):
export const quickAddClient = async (
  rawBusinessId: string,
  rawName: string,
  rawEmail?: string | null,
  // ... 20 more lines of context ...
  // ... will match or fail unpredictably ...
)
```

**Law 2 — prohibited terminal regex:**

```powershell
# ❌ PROHIBITED — terminal regex on source code:
powershell -NoProfile -Command "(Get-Content 'src/file.tsx') -replace '|| \"Foo\"', '|| \"\"'"
# Even when "successful", the LF/CRLF normalisation + ambiguous escape
# sequences silently corrupt the file.

# ✅ CORRECT — surgical search_and_replace with literal anchor:
search_and_replace(
  file_path: "src/file.tsx",
  old_string: "|| \"Foo\"",
  new_string: "|| \"\"",
  replace_all: false
)
```

**Law 3 — read-before-write verification:**

```ts
// Step 1: read_file to inspect exact on-disk content
const lines = read_file(path: "src/file.tsx", offset: 42, limit: 5)

// Step 2: search_and_replace against the exact content read in step 1
search_and_replace(file_path: "src/file.tsx", old_string: lines[2], new_string: ...)

// Step 3: read_file AGAIN to verify the change landed
const after = read_file(path: "src/file.tsx", offset: 42, limit: 5)
```

**Law 4 — modular sibling isolation:**

```ts
// ✅ CORRECT — extend via sibling helper file when feature would
//    blow past the 350-line ceiling:
src / lib / data / client - types.ts; // core, 200 lines
src / lib / utils / client - status.utils.ts; // NEW, 150 lines, evaluator + resolver
src / lib / utils / client - status.helpers.ts; // NEW, 100 lines, save-time re-eval

// ❌ WRONG — grow the canonical file to 600+ lines:
src / lib / data / client - types.ts; // 600 lines, hits ceiling, drift risk doubles
```

### Diagnostic Pattern — Drift Detector

```bash
# Run this BEFORE and AFTER every multi-file edit session to detect drift:
git --no-pager diff --stat | grep -E "files? changed"
# Expect: same file count before and after your intentional change set.
# If the count differs, you've drifted — run `git checkout HEAD -- <file>` to
# roll back, then re-apply the change with a tighter anchor.
```

### Files Affected

- `examples/invoice-manager-reference/lessons/vault/C74-surgical-file-edits-and-buffer-discipline.md` (this file)
- `.cline/lessons/00-master-index.md` (Lookup Table row added under Code domain)
- `.cline/02-code-ai.md` (§1.1 SURGICAL EDITING & BUFFER DISCIPLINE added)
- `.clinerules` (§5.2 SURGICAL FILE EDITING & BUFFER DISCIPLINE added)
- **Operational scope:** every Code AI file edit across `src/` from this session onward.
