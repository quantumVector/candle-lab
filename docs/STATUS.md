# Project status

Updated December 8, 2026.

## Current stage

TASK-003 Chart Foundation is implemented on `feat/chart-foundation`. FIX-01 resolved both original findings, FIX-02 restored wide ranges after resizing, and FIX-03 addressed the queued Restore race. REVIEW-003-R4 returned **CHANGES REQUIRED** for the same race with a queued Reset. FIX-04 unifies both paths and awaits targeted REVIEW-003-R5. The main route displays 500 deterministic minute bars with OHLCV, a volume histogram on a separate scale in the same pane, and a reserved next minute. The crosshair updates the OHLCV readout, and Reset view restores the latest 80 bars, the right margin, and price autoscaling.

TASK-002 is complete. Independent REVIEW-002 initially requested changes. REVIEW-002-R2 approved TASK-002-FIX-01 after confirming field commits during a drag, resize cancellation, and shared partial-visibility behavior for drawing, hit testing, and autoscale. The [spike report](research/interactive-candle-spike.md) preserves the original findings, regression checks, build history, and the non-blocking right-axis expansion observed with extreme price labels. The isolated `/spike` editor remains available.

## TASK-003 implementation verification

| Check | Result |
| --- | --- |
| `pnpm run lint` | PASS |
| `pnpm exec next typegen` | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm run build` | PASS on the successful run, with both routes prerendered. FAIL on repeat in the managed environment, where the Turbopack CSS loader was denied permission to bind its internal port. |
| `git diff --check` | PASS |
| Domain assertions | PASS. Verified default and custom parameters, determinism, frozen history, OHLC and tick rules, unique minute times, volume, and invalid input rejection. |
| Chrome development and production | PASS. Checked crosshair and reset, zoom, pan, price-scale drag, resize, stable chart lifecycle, and `/spike` navigation and field editing. Inspected 1280, 390, and 320 CSS-pixel widths. No console errors in the exercised flows. |
| Compatibility probe | PASS at DPR 1 and 2. The spike primitive aligned with the reserved minute and coexisted with the separate volume scale. See the [compatibility report](research/volume-primitive-compatibility.md). |

## REVIEW-003 verification and findings

- Reviewed the working tree against `ace7aaa`, including untracked source and research files. Lint, Next.js type generation, TypeScript, and whitespace checks passed. Domain assertions covered 128 seeds, custom fixture inputs, immutability, OHLC order, quarter-point prices, minute timestamps, and volume.
- Chrome development checks passed for historical candle and volume alignment, independent price and volume scales, the empty next slot, crosshair and fallback readout, pan, zoom, price-scale drag, Reset view, resize, and Strict Mode and route cleanup. `/spike` navigation, field editing, and the three targeted REVIEW-002-R2 regression checks passed. The compatibility probe confirmed coordinate alignment, shared clipping and hit testing, and forecast autoscale at DPR 1 and 2. A late primitive attachment needed an explicit redraw, as recorded in the compatibility report.
- **P2.** At 320 and 390 CSS-pixel viewport widths, the reserved slot has 16.7 and 21.9 CSS pixels to the right pane edge after mount and Reset view. The spike primitive needs 31 CSS pixels for its Close handle. With the primitive attached in a browser probe, the handle disappeared completely at 320 px and was partially clipped at 390 px. Resizing from desktop to 320 px reproduced the issue.
- **P3.** In Chrome touch emulation at 320 × 450 CSS pixels, a vertical swipe over the plot left the page at `scrollY = 0`. The same swipe in the page gutter reached `scrollY = 163`. Temporarily setting `handleScroll.vertTouchDrag` to `false` restored page scrolling over the plot and preserved horizontal chart panning.
- The review attempt to build production stopped at the existing Turbopack CSS loader's internal port bind, including the escalated retry. Production browser verification remains pending for REVIEW-003. The review used the requirements and roadmap for coverage. The separately reported 20-item acceptance checklist was unavailable in the repository.

## TASK-003-FIX-01 verification

- PASS. The revised default uses the actual plot width to fit the full forecast footprint. A temporary spike primitive confirmed fit on load, reset, and resize at 320, 390, 768, 1280, and 1440 CSS px at DPR 1 and 2. The custom zoomed and panned range survived resize, including when it put the forecast outside the plot.
- PASS. Chrome touch emulation reproduced `scrollY = 0` over the plot before the fix. Afterwards, vertical swipes over the plot and price axis reached `scrollY = 163`. Horizontal chart pan, pinch, vertical scrolling after pan, and desktop mouse navigation passed.
- PASS. All 20 original acceptance checks and the three targeted REVIEW-002-R2 cases on `/spike` passed. The [TASK-003 record](tasks/TASK-003.md) includes the checklist, before-and-after measurements, and review results.
- PASS. Lint, route type generation, TypeScript, and whitespace checks.
- FAIL. The standard and escalated production builds both ended at the Turbopack CSS loader port bind with `Operation not permitted`. Production browser verification for this fix is **NOT VERIFIED**.

## REVIEW-003-R2 and TASK-003-FIX-02

- REVIEW-003-R2 confirmed the default forecast fit and vertical page scroll fixes, all 20 original criteria, and the three spike regressions. It found that the 0.5 minimum bar spacing at 320 CSS px clipped a wide custom range and the clipped range persisted on return to desktop.
- PASS. In Chrome at DPR 1 and 2, the range [−17.9946, 504.3007] temporarily clipped to [85.3007, 504.3007] at 320 CSS px and restored at 768 CSS px. Pan and zoom after clipping took precedence over the original range. Reset restored the adaptive default. Six rapid resize bursts showed no endpoint drift or repeated range writes after settling.
- PASS. Forecast geometry, touch gestures, manual price scaling, chart identity, and resize, crosshair, and logical-range subscription cleanup. See the [FIX-02 measurements and targeted checks](tasks/TASK-003.md#task-003-fix-02).
- PASS. Lint, route type generation, TypeScript, and whitespace checks.
- FAIL. Both FIX-02 build attempts were blocked by the Turbopack CSS loader port bind. Production browser verification for FIX-02 is **NOT VERIFIED**.

## REVIEW-003-R3 and TASK-003-FIX-03

- REVIEW-003-R3 passed scenarios A, C, D, and E and sequential navigation in B. It found a P2 when a new wheel zoom arrived after restoration had entered the chart library's queue.
- PASS at DPR 1 and 2. A deterministic browser probe reproduced the overwrite before FIX-03. After the fix, zoom, pan, Reset view, and multiple actions held their resulting range after the queued draw ran. All 20 observed trusted-wheel overlaps in a separate normal-frame run also preserved the new zoom.
- PASS. The no-input restore and rapid resize regressions kept their original bounds. Route unmount cancelled the queued chart draw and its tracking callback. The [FIX-03 record](tasks/TASK-003.md#task-003-fix-03) contains the measured ranges and test steps.
- PASS. Lint, route type generation, TypeScript, and whitespace checks. Production validation for FIX-03 was left for the local terminal.

## REVIEW-003-R4 and TASK-003-FIX-04

- REVIEW-003-R4 confirmed the Restore fix. It found that Reset still bypassed the tracked queue and overwrote later zoom or pan in the same draw interval.
- PASS at DPR 1 and 2. All 12 sequences, including unmount from both Restore and Reset, passed the deterministic browser replay. No obsolete range was published after releasing the held draw. Ordinary wide restoration, rapid resize, and the adaptive default also passed.
- The [FIX-04 record](tasks/TASK-003.md#task-003-fix-04) contains the expected and actual ranges, the replay command, and the queue contract. Lint, route type generation, TypeScript, and whitespace checks passed. Production validation remains with the local terminal.

## Blockers and next task

Targeted REVIEW-003-R5 is next. Production validation remains pending in the local terminal. Wait for approval before starting candle editing. The tested scope is a single pane with a hidden left axis in Chrome. Other browser engines, physical touch and pen, multi-touch devices, long-running memory profiling, and alternative pane layouts remain **NOT VERIFIED**. Revisit editor price bounds, on-attach redraw, and gesture ownership when integrating the primitive.
