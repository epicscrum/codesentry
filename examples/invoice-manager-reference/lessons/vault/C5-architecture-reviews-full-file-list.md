# C5 — Architecture Reviews Must Surface the Full File List, Not Just Hot-Points

## Domain

**Code AI / Architecture Communication** — Review completeness discipline.

## Date

2026-07-30

## Incident

The first attempt at producing the credit-note generation pipeline architecture review surfaced 5 of 15 files, omitting the data compiler, the wizard controller, the persistence hook, and the shared layout primitives. The user had to re-ask for the **complete** file list before the review was useful.

## Root Cause

The AI prioritised the **layout** and **persistence** layers (the user's first and third explicit asks) but skipped the **middle** of the data flow — the wizard itself, the controller hook, and the data compiler. These are exactly the files that turn raw `formData` into a `PrintableDocument` payload; without them the architecture diagram has a black hole at the heart of the pipeline.

## The Law (1-Sentence Imperative)

**Architecture reviews are full data-flow diagrams, not highlight reels — surface the entire pipeline end-to-end (entry point → controllers → compilers → layouts → persistence → server actions → guards) and group by data-flow stage, not by "what the user mentioned".**

## The Fix

When asked for an architecture review:

1. Trace the **data** from `formData` (RHF state) → `Compile*Payload` (data compiler) → `UniversalDocumentPreview` (PDF/JSX renderer) → `Layout*` component (visual output) → `use*Persistence` (Firestore payload) → `action` (server mutation).
2. At each transition, name the file that performs the transition.
3. Surface supporting modules (constants, types, hooks) as a final "Infrastructure" tier — don't omit them.
4. Cite **active** status — explicitly mark whether each file is in the active data flow or a dormant alternative.

## Files Affected

- (process / documentation discipline, no single file)
