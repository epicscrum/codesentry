---
name: wcag-ui-craft
description: WCAG AA contrast, semantic landmarks, keyboard navigation, and EpicScrum DESIGN.md No-Wash UI rules.
---

# WCAG & EpicScrum UI Craft

1. **Landmarks & POM Scope:** Wrap primary route content in `<main>` so screen readers and Playwright `BasePage` (`this.scope = page.locator("main")`) share one deterministic landmark.
2. **Colour & Contrast:** Use YIQ / WCAG AA contrast (`>= 4.5:1` normal text, `>= 3:1` large/UI) — especially with Brand Sync custom accent colours.
3. **Keyboard & Focus:** After failed form validation, focus the first invalid control (`focusFirstInvalid` from `@epicscrum/wizard-kit`).
4. **No-Wash Input Surface (`DESIGN.md`):** Keep inactive input backgrounds transparent; apply `validationWash` borders/legends cleanly.
