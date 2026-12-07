## C92 — Governance: Token Breadcrumb Protocol for Rapid Code AI Execution & Rules AI Extraction

### Date

2026-09-04

### Incident

- Code AI halted feature implementation during mobile layout refactor passes to construct new global `01` constants files and re-architect lexicon hierarchies on the fly.
- Attempting ad-hoc token file creation during active feature passes created scope creep, multi-file drift, and token budget exhaustion (Lesson L47).
- Affected files: Various UI view components, `src/lib/constants/` hierarchies, and wizard/document preview surfaces.

### Root Cause

Code AI violated the separation of concerns between feature velocity (Code AI) and architectural token consolidation (Rules AI). Halting layout alignment to build structural token files creates unnecessary multi-file friction.

### The Law

Code AI must prioritize rapid feature execution and layout stability over ad-hoc token file creation. Un-extracted strings or ad-hoc style classes introduced during feature sprints must remain inline or surface-bound and be explicitly marked with standard breadcrumb comments (`// Text Token Used` and `// Style Token Used`). Token extraction and `01`/`02` level-file consolidation are strictly reserved for dedicated sweeps by the Rules AI persona.

### The Fix

```tsx
// ❌ WRONG: Halting feature pass to create new 01-shared-copy.constants.ts and re-architect token imports
import { BTN_CREATE_PDF } from "@/lib/constants/copy/01-shared-copy.constants";

// ✅ CORRECT: Rapid inline execution with standard breadcrumb comments for future Rules AI extraction
<Button className="rounded-xl text-xs" onClick="{handleDownload}" size="sm"> // Style Token Used
  <FileDown className="w-3.5 h-3.5 mr-1"/> CREATE PDF // Text Token Used
</Button>
