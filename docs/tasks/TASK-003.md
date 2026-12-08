# TASK-003 Chart Foundation

## Goal and agreed scope

Build the main CandleLab chart from deterministic synthetic minute OHLCV history. Keep it ready for a future forecast editor while preserving the isolated technical spike at `/spike`.

- Generate 500 one-minute bars by default. Accept an explicit count, seed, and UTC start time. Keep the bar sequence immutable and validate the quarter-point price, OHLC, time, and volume invariants.
- Display candles and an aligned volume histogram in one Lightweight Charts pane. Use an independent volume scale, a time and price axis, and distinct colors for rising and falling bars. Label the data as synthetic and include TradingView attribution.
- Display the instrument, timeframe, and OHLCV for the bar under the crosshair. Fall back to the most recent historical bar when the crosshair leaves history. Support pan, zoom, responsive sizing, and Reset view.
- Reserve the next minute with a whitespace candle entry and no historical OHLC or volume value. Verify the spike primitive's coordinates and autoscale alongside volume in an isolated browser probe.
- Keep market history separate from the chart integration and React UI. Leave the forecast editor, pattern library, and probability panel for later tasks.

## Independent REVIEW-003

**CHANGES REQUIRED.** The review covered the source and research files in the working tree of `feat/chart-foundation` against `ace7aaa`. Domain checks, static checks, chart and spike behavior in Chrome, and compatibility at DPR 1 and 2 passed. The production build could not bind Turbopack's CSS loader port. The full 20-item acceptance checklist was missing from the repository at the time of review.

| Finding | Reproduction and cause |
| --- | --- |
| **P2**. Close handle clips in a narrow default view | The default range reserved six logical bars to the right of the forecast. This provided 16.69 CSS px from the forecast center to the plot edge at 320 px, and 21.92 CSS px at 390 px. The spike's Close handle extends 31 CSS px from the forecast center. The measured right clearance was −14.31 and −9.08 px respectively. The handle was fully clipped at 320 px and partially clipped at 390 px. Reset repeated the placement and a desktop-to-320 px resize brought the same clipping back. |
| **P3**. Vertical swipe over the chart blocks page scrolling | Lightweight Charts enables `vertTouchDrag` by default. With natural vertical overflow in a 320 × 450 px Chrome touch viewport, swiping over the plot left `scrollY` at 0. The same swipe in the gutter scrolled 163 px. |

## TASK-003-FIX-01 requirements and implementation

- Fit the full forecast footprint inside the plot on initial display, Reset view, and resize. Use actual plot width and preserve handle hit areas. Keep 80 initial historical bars where they fit. Preserve a custom logical range through resize and allow subsequent navigation to move the forecast offscreen.
- The default view budgets a 40 CSS px right gutter on the tested plot widths. The integration converts the gutter to a fractional logical offset using the pane width and the space for history and the forecast slot. It reapplies this default when the plot width changes and the view is still on the default range. Reset also restores candle price autoscaling.
- Keep page scrolling available on vertical touches, preserve horizontal chart pan and pinch zoom, and retain desktop mouse navigation. The chart disables `handleScroll.vertTouchDrag` and relies on the library defaults for horizontal touch, pinch, and mouse interactions. The browser keeps its default CSS touch policy. The spike's gesture ownership continues to apply on `/spike`.
- Verify the spike primitive temporarily at 320, 390, 768, 1280, and 1440 CSS px at DPR 1 and 2. Repeat all original acceptance checks and the three REVIEW-002-R2 scenarios. Keep diagnostics out of the application source.

## Browser evidence

Chrome 158.0.8127.108 on macOS, using Playwright and forced DPR. The probe attached the spike's renderer with temporary data and verified painted pixels, hit targets, and horizontal bounds for the body, wick, connectors, and all four markers. Coordinates are CSS pixels from the left plot edge. The chart returned the same values after initial load, Reset view, and resizing in both directions. The Canvas backing width matched the respective DPR.

| Window width | Plot width | Forecast slot X | Clearance beyond the right edge of Close | DPR 1 / 2 |
| ---: | ---: | ---: | ---: | --- |
| 320 | 210 | 167.95 | 11.05 | PASS / PASS |
| 390 | 280 | 237.52 | 11.48 | PASS / PASS |
| 768 | 626 | 581.38 | 13.62 | PASS / PASS |
| 1280 | 1138 | 1090.22 | 16.78 | PASS / PASS |
| 1440 | 1298 | 1249.23 | 17.77 | PASS / PASS |

After wheel zoom and mouse pan moved the slot offscreen, resizing through the same widths preserved the logical range. Resizing back restored the same bar spacing. Reset brought the slot back inside the plot.

| Chrome touch emulation | 320 × 450 CSS px | 390 × 450 CSS px |
| --- | --- | --- |
| Vertical swipe over plot and over price axis | PASS. `scrollY` went from 0 to 163 in both cases. | PASS. `scrollY` went from 0 to 163 in both cases. |
| Horizontal pan with the page scrolled | PASS. First visible index moved from 420 to 391.65. `scrollY` stayed at 163. | PASS. First visible index moved from 420 to 399.92. `scrollY` stayed at 163. |
| Vertical swipe after horizontal pan | PASS. `scrollY` returned to 0. Chart range, spacing, and price bounds stayed fixed. | PASS. `scrollY` returned to 0. Chart range, spacing, and price bounds stayed fixed. |
| Pinch | PASS. Bar spacing rose from 2.10 to 6.16 CSS px and page scale stayed at 1. | PASS. Bar spacing rose from 2.96 to 8.69 CSS px and page scale stayed at 1. |

Touch results matched at DPR 1 and 2. Desktop mouse checks covered wheel zoom, plot drag, price-axis drag, crosshair, and reset. See the [compatibility report](../research/volume-primitive-compatibility.md) for the initial probe and its edge-case setup.

## Original acceptance criteria and regression results

| # | Original criterion | TASK-003-FIX-01 result |
| --- | --- | --- |
| 1 | The main page displays a financial chart. | PASS. Opened the unmodified main route in Chrome. |
| 2 | The generator produces 500 valid deterministic OHLCV records. | PASS. Checked 64,000 bars across 128 seeds, repeated default inputs, custom inputs, and invalid inputs. |
| 3 | The candlestick series displays the history. | PASS. Compared all 500 candle values and sampled the painted colors. |
| 4 | The volume histogram aligns with the historical candles. | PASS. Compared all 500 timestamps and volume values to the domain fixture. |
| 5 | The volume colors match the candle directions. | PASS. Compared the series colors and sampled rendered pixels for both directions. |
| 6 | Volume does not distort the price scale. | PASS. Removing the histogram left the candle price range unchanged. |
| 7 | The crosshair displays the selected historical bar. | PASS. Checked the OHLCV readout, same-bar movement, and fallback over the forecast slot, axis, and outside the plot. |
| 8 | Panning and zooming work. | PASS. Checked mouse drag and wheel and emulated horizontal drag and pinch. |
| 9 | Reset view restores the initial view. | PASS. Compared the logical range and price autoscale after navigation at the measured sizes. |
| 10 | The next time position is reserved. | PASS. The next minute round-tripped at logical index 500, one spacing past history. |
| 11 | The forecast slot has no historical OHLC or volume. | PASS. Both series returned null at index 500. |
| 12 | Resize preserves alignment and series synchronization. | PASS. Checked both resize directions and verified the time coordinate round-trip at both DPRs. |
| 13 | Series Primitives are verified in practice with volume. | PASS. Attached the spike primitive in a browser probe. Verified the entire default-view footprint and shared clipping, hit testing, and autoscale on both edges. |
| 14 | Normal interaction preserves the chart instance. | PASS. Checked canvas identity through readout changes, mouse navigation, reset, and resize. |
| 15 | Cleanup works on unmount and Strict Mode replay. | PASS. Checked removal of the chart, resize observers, and crosshair and size subscriptions on replay and route changes. |
| 16 | Historical data remains immutable. | PASS. Verified frozen records and array, and compared values after navigation and reset. |
| 17 | The browser console is free of errors. | PASS in the exercised Chrome development flows. |
| 18 | The existing `/spike` route continues to work. | PASS. Checked rendering, field editing, and the three REVIEW-002-R2 scenarios below. |
| 19 | The UI fits mobile and desktop widths. | PASS. Checked direct layout at 320, 390, and 1280 px and chart geometry across the full five-width matrix. |
| 20 | Synthetic-data labeling and TradingView attribution are present. | PASS. Checked the visible label and attribution link. |

## Targeted spike regressions

| REVIEW-002-R2 scenario | Result |
| --- | --- |
| Field commit during a drag | PASS. Enter and blur preserved committed edits after cancelling the drag, including late pointer events and a queued animation frame. Invalid input preserved restored OHLC. |
| Resize during a drag | PASS. Width and height changes cancelled the drag and restored the prior OHLC and chart settings, including release before ResizeObserver delivery. A regular resize kept committed edits. |
| Visibility and autoscale at both edges | PASS. At spacings of 0.5, 12, and 120 CSS px, a forecast 30.5 px past the edge still rendered and contributed to autoscale. At 31.5 px past the edge it was excluded from drawing, hit testing, and autoscale. |

## Static checks and status

| Check | Result |
| --- | --- |
| `pnpm run lint` | PASS |
| `pnpm exec next typegen` | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm run build` | FAIL. Turbopack's CSS loader received `Operation not permitted` while binding its internal port on both the standard and escalated run. |
| `git diff --check` | PASS |
| Production browser regression for TASK-003-FIX-01 | NOT VERIFIED. The production build did not complete. |

## Independent REVIEW-003-R2

**CHANGES REQUIRED.** The review confirmed both original fixes, all 20 TASK-003 criteria, and the three targeted spike regressions. It found one new P2 in FIX-01. Zooming out to show all 500 bars at 1440 CSS px and shrinking to 320 CSS px temporarily cut off the oldest bars. Widening the chart kept the clipped logical range. The production build was still blocked by the Turbopack CSS loader port.

## TASK-003-FIX-02

### Cause and range policy

Lightweight Charts 5.3 emits the time-scale size event with the new plot width before its model updates the width. The probe measured the old bar spacing of 0.5351 in the 210 CSS px size callback, followed by the visible-range event with spacing 0.5000 and the first logical index at 85.3007. The requested range needed approximately 0.4013 CSS px per bar at that width. The built-in 0.5 minimum shortened the visible interval, and the resize lock carried that shortened interval into the next resize. FIX-01 only recalculated the default range and retained no copy of the user range.

The size handler captures the custom logical range before the model resizes. A microtask reads the range the library actually applied after layout. If it differs, the integration retains both the original request and the displayed range. It requests the original range once the plot is wide enough at the existing minimum bar spacing. The logical-range subscription releases the saved request when the visible range next changes outside that resize layout, whether the change completes restoration or comes from navigation. Reset discards the saved range and reapplies the responsive default and price autoscale. Ordinary resizing leaves an existing manual price range in place.

### Measured range before and after

Chrome 158.0.8127.108 on macOS with forced DPR 1 and 2. The user viewport was set with wheel zoom and mouse pan. Both DPRs produced the same results. Spacing is in CSS px.

| Window width | Plot width | Before logical range | Before spacing | After logical range | After spacing |
| ---: | ---: | --- | ---: | --- | ---: |
| 1440, start | 1298 | [−17.9946, 504.3007] | 2.4804 | [−17.9946, 504.3007] | 2.4804 |
| 390 | 280 | [−17.9946, 504.3007] | 0.5351 | [−17.9946, 504.3007] | 0.5351 |
| 320 | 210 | [85.3007, 504.3007] | 0.5000 | [85.3007, 504.3007] | 0.5000 |
| 768 | 626 | [85.3007, 504.3007] | 1.4905 | [−17.9946, 504.3007] | 1.1963 |
| 1440, return | 1298 | [85.3007, 504.3007] | 3.0905 | [−17.9946, 504.3007] | 2.4804 |

### Targeted verification

| Scenario | Result at DPR 1 and 2 |
| --- | --- |
| A. Desktop to narrow plot and back | PASS. One programmatic range write, on reaching 768 CSS px, restored the original interval. Manual candle price bounds of 122.0738–141.1762 and the chart instance persisted throughout. |
| B. Pan or zoom after the plot clips | PASS. The 320 px pan produced [−2.6993, 416.3007] and the separate zoom produced [101.4825, 482.3007]. In each case widening retained the new interval without a programmatic range write. |
| C. Reset while clipped | PASS. The default range at 320 px began at index 420 with 11.05 CSS px of remaining Close clearance. After widening to 1440 px its start stayed at 420, Close clearance was 17.77 px, and price autoscale was enabled. |
| D. Consecutive and rapid resize | PASS. Six bursts through 320, 350, 320, 390, 320, 768, and 1440 CSS px restored the original endpoints with zero measured drift and six restoration writes in total. Another 15 animation frames produced no range writes or range events. |
| E. FIX-01 regressions | PASS. Rechecked all four forecast handles and the adaptive gutter at five widths, vertical page scroll, horizontal touch pan, pinch, desktop navigation, manual price scale, chart identity, and cleanup on Strict Mode replay and route leave. The added logical-range subscription was removed with the size and crosshair subscriptions. |

Relevant main-chart regressions also passed for history and volume alignment, independent price scaling, OHLCV crosshair fallback, the empty forecast slot, and paired-series resize alignment. The isolated `/spike` route rendered and accepted a field edit.

### Checks and current status

| Check | Result |
| --- | --- |
| `pnpm run lint` | PASS |
| `pnpm exec next typegen` | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| `git diff --check` | PASS |
| `pnpm run build` | FAIL. The normal and escalated attempts both failed to bind the Turbopack CSS loader port with `Operation not permitted`. |
| Production browser verification for FIX-02 | NOT VERIFIED. The production build stopped before serving a new artifact. |

## Independent REVIEW-003-R3

**CHANGES REQUIRED.** Scenarios A, C, D, and E passed at DPR 1 and 2. Sequential pan and zoom in B passed. The review reproduced a P2 race in B when a trusted wheel event arrived after the restoration was queued and before the chart drew it. At both DPRs, 10 of 16 timings landed in that gap. The wheel moved the range to [90.6681, 471.4863]. The following frame reverted it to [−17.9946, 504.3007].

## TASK-003-FIX-03

### Cause and fix

When the plot widened from 320 to 768 CSS px, the resize microtask called `setVisibleLogicalRange()` with the saved range. Lightweight Charts 5.3 applied that call in its next draw. A wheel or drag could update the model first and publish a new logical range. FIX-02 invalidated its saved resize state at that point. The library still held the already-submitted write.

The integration checks the resize request's identity again just before submission. It also tracks the submitted range until the draw frame. When navigation changes the displayed range before that frame, it submits the new range through the same API. Lightweight Charts replaces its pending range with the latest submission. Further changes can replace it up to the draw. The size handler still ignores intermediate native resize range events, and an event matching the submitted range does not enqueue another write. Reset replaces the pending write with the adaptive default. Teardown clears the queued frame token, unsubscribes the callbacks, and removes the chart.

### Before and after reproduction

In Chrome 158, use wheel zoom and mouse pan to set the wide desktop range [−17.9946, 504.3007]. Resize from 1440 to 320 CSS px, then to 768 CSS px. In a browser-only probe, call the original `setVisibleLogicalRange()`, then synchronously dispatch a wheel event with `deltaY = -480` at 46% of the plot width and 40% of its height. This puts the wheel handler between submission and the next draw without relying on timing. Read the range after the wheel and again after the draw.

| Phase | Before FIX-03 | After FIX-03 |
| --- | --- | --- |
| Wide restoration queued, before wheel | [85.3007, 504.3007] | [85.3007, 504.3007] |
| Immediately after wheel | [102.8668, 483.6850] | [102.8668, 483.6850] |
| After drawing | [−17.9946, 504.3007] | [102.8668, 483.6850] |

The values matched at DPR 1 and 2. A second browser probe held the scheduled animation-frame callbacks until input had run, then released them in order. After release, no range event published the obsolete interval. A separate run with trusted wheel events and normal frames reproduced the review's overlap in 10 of 16 timings per DPR. All 20 overlaps retained the new [90.6681, 471.4863] range.

### Targeted checks

| Scenario | Result at DPR 1 and 2 |
| --- | --- |
| Zoom while restoration is queued | PASS. Trusted wheel input survived release of the held draw. |
| Pan while restoration is queued | PASS. Trusted mouse drag kept [47.0579, 466.0579] through the draw. |
| Reset while restoration is queued | PASS. The 768 px default [420, 505.5290], adaptive gutter, and automatic price scale prevailed. |
| Multiple actions before the draw | PASS. Zoom, pan, and zoom left the final [83.4875, 429.5950] interval after the held callbacks ran. |
| Resize without navigation | PASS. The original wide range restored at 768 px with one write during the desktop-to-mobile round trip. The chart instance and manual price bounds persisted. |
| Rapid resizes | PASS. Six bursts per DPR retained the endpoints with no measured drift. No further writes or range events appeared in 15 settled frames. |
| Unmount with work queued | PASS. Navigating to `/spike` cancelled the pending chart draw and its tracking callback. No further write reached the old chart. |

The probes were temporary and left no instrumentation in the application. Lint, route type generation, TypeScript, and whitespace checks passed. Production validation is reserved for the local terminal. Physical devices and other browser engines remain unverified.

## Independent REVIEW-003-R4

**CHANGES REQUIRED.** The reviewer confirmed that a queued Restore no longer overwrote subsequent zoom or pan. A queued Reset could still overwrite navigation. In the observed overlap, a trusted wheel moved the range to [93.7178, 474.5360] after Reset was submitted. The next frame applied the older Reset target [420, 505.5290]. The result reproduced at DPR 1 and 2.

## TASK-003-FIX-04

### Queue contract

Initial display, adaptive default resize, Reset, Restore, and navigation that supersedes a pending write all use the same range submission path. Lightweight Charts holds one pending logical-range write for its next draw. The integration tracks that write until the draw and replaces it through the same API when a later user action changes the range. Reset still enables price autoscale. A later pan or zoom replaces the time range while leaving autoscale enabled.

A plot resize reads the latest pending target, or the saved custom request if there is no pending write. If the default view is active or queued, the resize computes the default for the new plot width. While the library applies a native resize, its intermediate range events stay within the resize scope. After layout the integration reads the actual range and retains the custom request if it is temporarily clipped. It restores the request when it fits at the existing minimum bar spacing. Cleanup invalidates the resize scope, cancels frame tracking, and removes the chart.

### Before and after

In Chrome, prepare a wide range at 1440 CSS px, narrow to 320 px, and widen to 768 px. Hold the next draw after Restore submits its range. Click Reset, then wheel or drag before releasing the draw. Read the range after the user action, after the draw, and in each range event after release.

| Last action | Immediately after input | After draw before FIX-04 | After draw with FIX-04 |
| --- | --- | --- | --- |
| Restore → Reset → Zoom | [102.5618, 483.3800] | [420, 505.5290] | [102.5618, 483.3800] |
| Restore → Reset → Pan | [47.0579, 466.0579] | [420, 505.5290] | [47.0579, 466.0579] |

The values matched at DPR 1 and 2. With FIX-04 the obsolete Reset interval also disappeared from the range event trace.

### Deterministic matrix

The replay uses a fixed desktop fixture of [−18, 504]. It reads the actual navigation result while the draw is held to establish the expected final user range. Reset and clip expectations are calculated separately from the plot geometry. Every emitted logical range after release is checked against the expected one as well as the final visible range. The results below matched at DPR 1 and 2.

| # | Sequence | Expected range | Actual range | DPR 1 / 2 |
| ---: | --- | --- | --- | --- |
| 1 | Restore → Zoom | [102.2611, 483.0793] | [102.2611, 483.0793] | PASS / PASS |
| 2 | Restore → Pan | [46.7572, 465.7572] | [46.7572, 465.7572] | PASS / PASS |
| 3 | Restore → Reset | [420, 505.5290] | [420, 505.5290] | PASS / PASS |
| 4 | Restore → Reset → Zoom | [102.2611, 483.0793] | [102.2611, 483.0793] | PASS / PASS |
| 5 | Restore → Reset → Pan | [46.7572, 465.7572] | [46.7572, 465.7572] | PASS / PASS |
| 6 | Reset → Zoom, no resize | [193.1924, 484.0106] | [193.1924, 484.0106] | PASS / PASS |
| 7 | Reset → Pan, no resize | [150.7716, 470.7716] | [150.7716, 470.7716] | PASS / PASS |
| 8 | Zoom → Reset | [420, 505.5290] | [420, 505.5290] | PASS / PASS |
| 9 | Reset → Zoom → Pan | [166.6211, 457.4393] | [166.6211, 457.4393] | PASS / PASS |
| 10 | Reset → Reset | [420, 505.5290] | [420, 505.5290] | PASS / PASS |
| 11 | Restore → resize back to 320 px | [85, 504] | [85, 504] | PASS / PASS |
| 12 | Restore or Reset → unmount | No range on the disposed chart | No pending callbacks or late writes, with each source tested separately | PASS / PASS |

In sequence 11 the probe waits for the host ResizeObserver before releasing the held chart draw. Widening again restores [−18, 504]. The normal 1440 → 390 → 320 → 768 → 1440 round trip used one restore write. Six rapid resize bursts per DPR preserved both endpoints and bar spacing within 1e-6, with no further writes or events in 15 settled frames. The default range adapted across all five widths and price autoscale stayed enabled.

### Replay and status

The [viewport replay](../../scripts/check-viewport-races.mjs) runs the matrix with a local CandleLab dev server and a Playwright runtime that is already available in the environment. Start the server with `pnpm run dev --hostname 127.0.0.1 --port 3127` and run:

```sh
CANDLELAB_PLAYWRIGHT_PATH=/path/to/node_modules/playwright \
CANDLELAB_CHROME_PATH="/path/to/Chrome" \
node scripts/check-viewport-races.mjs
```

`CANDLELAB_BASE_URL` can override the local server URL. The optional path variables can be omitted if Playwright and its Chromium executable already resolve normally. The probe inspects the current Next.js dev bundle and installs its frame controls only in the browser test session. A bundle naming or source-anchor change may require adjusting the probe. Keeping this replay in the repository adds no dependency or test-runner configuration. A self-contained CI job would need an approved Playwright installation, a managed Chromium binary, and a dev-server launch step.

Lint, Next.js type generation, TypeScript, and whitespace checks passed. This run covered Chrome at DPR 1 and 2. Production validation remains with the local terminal, and physical devices and other engines remain unverified. **FIX-04 awaits REVIEW-003-R5.**
