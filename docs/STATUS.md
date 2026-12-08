# Project status

Updated December 8, 2026.

## Current stage

TASK-002 implemented the isolated `/spike` route. It uses Lightweight Charts 5.3.0, Jotai 3.1.0, 150 deterministic historical OHLC bars, and one editable forecast candle. The [spike report](research/interactive-candle-spike.md) records the API research, browser checks, and manual reproduction steps. The original starter remains at `/`.

Independent REVIEW-002 compared `72aaefa` with `main` at `c0fa02b` and returned **CHANGES REQUIRED** with three P2 findings. TASK-002-FIX-01 addresses field commits during pointer edits, drag cancellation on geometry changes, and consistent forecast visibility across drawing, hit testing, and autoscale.

## Verification

- Chrome checks exercised the next logical slot, OHLC and body drags, bidirectional field synchronization, zoom, pan, cancellation, out-of-plot release, resize, and immutable chart history. Checked the forecast at a 2x canvas backing size and observed chart disposal during Strict Mode effect replay and client route navigation. Emulated touch editing, cancellation, and plot panning passed.
- `pnpm run lint`, `pnpm exec next typegen`, and `pnpm exec tsc --noEmit` passed. No dependencies were added.
- TASK-002-FIX-01 reproduced all three findings before the change and passed their browser retests. It repeated the 14 original checks, including DPR 1 and 2, touch emulation, history integrity, and chart cleanup. The [review follow-up](research/interactive-candle-spike.md#review-002-and-task-002-fix-01) details the evidence.
- TASK-002-FIX-01 production build **PASS**. `pnpm run build` completed compilation, TypeScript checks, and static generation. Next.js reported `/spike` as statically prerendered.
- Local production build **PASS**. The user ran `pnpm run build` in a local macOS terminal and confirmed that TypeScript checks and static generation completed and that the build included `/spike`.
- Earlier TASK-002 build attempts in the managed agent environment failed. The sandbox blocked the starter's Google Fonts fetch. Escalated attempts were blocked when the existing Turbopack Tailwind loader tried to bind an internal port. The development route loaded successfully in that environment.

## Blockers and next task

TASK-002-FIX-01 awaits independent re-review. The next stage is the [chart foundation](ROADMAP.md), subject to approval. Recheck the whitespace slot and autoscale alongside the planned volume series. Physical touch and cross-browser behavior remain unverified.
