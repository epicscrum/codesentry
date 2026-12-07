---
name: nextjs-react-perf
description: Next.js App Router Server/Client boundary discipline, dynamic imports, and React rendering performance.
---

# Next.js & React Performance

1. **Push `"use client"` to Leaves:** Keep pages, layouts, and email/PDF shells as Server Components wherever possible.
2. **Isolate Server-Only & Browser-Only Code:** Use `./server` subpaths (`@epicscrum/firebase-tenancy/server`) and dynamic imports (`renderEmailHtml` in `@epicscrum/email-kit/render`) so Next.js App Router never bundles `node:*` or `react-dom/server` into client chunks.
3. **Avoid `networkidle` & Heavy Re-renders:** Gate E2E on Double-Anchor DOM states (`@epicscrum/testing/playwright`) and memoize expensive table/chart projections.
