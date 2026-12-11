# TASK-006 Pattern Library and Drag and Drop

## Goal and scope

The main route offers seven single-candle templates through a searchable picker. Users can apply the selected template at the committed Open or place it at a price on the chart. Both actions produce a regular forecast candle with the existing four handles, whole-body movement, OHLC fields, and derived metrics. The templates model candle shapes for the demo. Historical pattern recognition, market prediction, trading signals, and the final dashboard are outside this stage.

Implementation started on `feat/pattern-library` at `f093f50` with a clean working tree. The approved baseline was 62 Vitest tests, 48 Playwright runs, and 30 viewport regression scenarios.

## Catalog

| Pattern | Identifier | Direction | Body ticks | Upper wick ticks | Lower wick ticks |
| --- | --- | --- | ---: | ---: | ---: |
| Bullish Marubozu | `bullish-marubozu` | Bullish | 8 | 0 | 0 |
| Bearish Marubozu | `bearish-marubozu` | Bearish | 8 | 0 | 0 |
| Doji | `doji` | Doji | 0 | 4 | 4 |
| Hammer | `hammer` | Bullish | 2 | 1 | 8 |
| Inverted Hammer | `inverted-hammer` | Bullish | 2 | 8 | 1 |
| Shooting Star | `shooting-star` | Bearish | 2 | 8 | 1 |
| Spinning Top | `spinning-top` | Bullish | 2 | 5 | 5 |

`createPatternCandle(id, anchorPrice)` resolves a catalog entry and snaps Open to the shared price step of 0.25. Rounding uses `Math.round` in ticks, with ties toward positive infinity. Close adds the signed body length to Open. High and Low extend the upper and lower body bounds by the corresponding wick lengths. Calculations use integer ticks and the shared forecast factory checks the resulting prices, including the safe tick bounds and the full High–Low span. The function returns a frozen `ForecastCandle` or `null` for an unknown identifier, invalid price, or overflow. It runs independently of React, Jotai, and Lightweight Charts.

## Picker and placement lifecycle

- `src/entities/candle-pattern/model/patterns.ts` owns the immutable catalog. The picker, selected card, and drag ghost draw the same entry using its body and wick lengths. The Doji glyph uses a visible two-pixel stroke for the zero-height body.
- The combobox matches English names case-insensitively. Arrow keys navigate the results, Enter selects, and Escape closes the list with search focus preserved. The active option is exposed through `aria-activedescendant`. Touch selection dismisses search focus so the user can continue with placement. Selected state stays in the widget until another pattern is chosen.
- A primary mouse or touch pointer starts capture on the selected pattern card. After five CSS pixels of movement, a ghost labels the pattern and the plot gets an outline. The outline highlights when the current pointer has a valid candidate. The capture belongs to the source card, so the pointer does not start an edit on the forecast or pan the chart.
- The chart adapter reads the plot from the public chart element, pane size, and price axis width. It requires a hit within the plot and converts the local Y coordinate through the candlestick series' `coordinateToPrice`. Drop rejects the price axis, time axis, points outside the plot, missing or invalid price conversions, and candidates with a price beyond ±1,000,000. The adapter rechecks the current position and price mapping at release. X determines plot containment. The chart continues to use the reserved minute after history for all forecasts.
- The gesture publishes OHLC only on a valid release. Escape, Cancel drag, pointer cancellation, capture loss, window blur, scroll or resize, Reset view, changing selection, hiding the route, and unmount end the pending gesture. Cleanup releases capture, removes temporary UI, and unregisters global listeners on hide or unmount.
- The navigation regression initially found a stale ghost after going to `/spike` because Cache Components keeps the previous route's React state. Cleanup now clears the transient state when the route is hidden. The regression checks capture release, disappearance of the ghost, preservation of the candle, and a successful new drag after returning.

## Store and Reset

`editCandleAtom` accepts `{ type: "apply", candle }` with an issued forecast snapshot. The runtime brand check rejects invalid input before altering a preview, the active token, or the revision. A successful application publishes the four prices together, revokes the active token, and advances the committed revision in one Store write. The forecast controller sees token revocation and releases capture and restores the prior price-scale mode. An obsolete Update, Commit, or Cancel cannot change the replacement candle.

When all four prices equal the current OHLC, Apply retains the original reference and the candle atom stays quiet. The revision still advances, expiring pending field drafts. A blur during Store notification checks the live revision before any field write, including when the old text is still in the DOM.

Apply pattern reads committed Open through `committedOpenAtom`. While a chart preview is active, the read uses the transaction's Begin value. A successful pointer activation supersedes a focused draft. The button supports the same safe tick range as fields. Forecasts with domain-valid prices beyond the chart range remain editable in the panel. Drop requires all four prices to fit the chart policy.

Reset candle restores the original baseline anchored to the latest historical Close. Reset view restores the default time range and price autoscale and preserves committed OHLC. Pattern application preserves the logical time range and any manual price scale, including when the forecast slot is offscreen. It continues using the same chart, history, and volume series.

## Acceptance results

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Immutable seven-pattern catalog | PASS. Exact identifiers, uniqueness, and frozen entries and array verified in Vitest. |
| 2 | Validated OHLC for all seven patterns | PASS. The tests check the domain brand and frozen snapshots. |
| 3 | Template dimensions and directions | PASS. Unit and browser checks match all seven templates. |
| 4 | Shared 0.25 price step | PASS. Unit checks cover signed and halfway inputs. Browser drop uses the snapped chart price. |
| 5 | Invalid values and overflow rejected | PASS. Unknown identifiers, nonfinite prices, unsafe ticks, and body and wick overflow covered. |
| 6 | Library on the main route | PASS. The main chart exposes the picker. |
| 7 | Search filters correctly | PASS. Case-insensitive Hammer matches and the empty result message verified. |
| 8 | Previews match the model | PASS. Browser checks compare body and upper and lower wick geometry for seven options. |
| 9 | Keyboard selection | PASS. Focus ring, active descendant, Arrow, Enter, Tab, and Escape exercised. |
| 10 | Selection preserves OHLC | PASS. Keyboard selection leaves Store and fields at the initial candle until Apply. |
| 11 | Apply replaces the candle | PASS. Keyboard and mouse apply patterns, including Apply while a preview is active. |
| 12 | Drag and drop | PASS. Mouse and emulated touch place a pattern with a ghost and plot highlight. |
| 13 | Vertical price and reserved next-minute slot | PASS. The canonical Open matches the snapped public chart conversion. Pixel checks show the forecast at the reserved next minute after dropping over history. |
| 14 | Invalid drop and cancellation preserve OHLC | PASS. Axes, outside, missing conversion, price limit, Escape, Cancel drag, capture loss, and pointer cancellation covered. |
| 15 | Existing Store | PASS. Fields, primitive, direct manipulation, and both pattern actions share the same Store. |
| 16 | Obsolete transactions rejected | PASS. Unit cases cover late Update, Commit, and Cancel. Browser cases cover events after capture is released. |
| 17 | Obsolete field drafts expire | PASS. Equal Apply with Enter or Tab and same-stack blur during replacement preserve the applied prices. |
| 18 | Manual editing after Apply | PASS. Four independent handles, body movement, and direction change via Close. |
| 19 | History and volume preserved | PASS. Both series snapshots match after placement. Both return null at the forecast index. |
| 20 | Reset candle restores baseline | PASS. Repeated Apply and Reset return to the initial OHLC. |
| 21 | Viewport and chart navigation | PASS. Offscreen Apply preserves the time range and manual price scale. Reset view, pan, zoom, pinch, and page scroll pass. |
| 22 | Responsive and accessible interaction | PASS. Keyboard picker and Apply, desktop and 320 CSS px, and touch placement and cancellation verified in Chromium. |
| 23 | Drag resources released | PASS. Browser navigation to `/spike` releases capture and clears the ghost. A new drag works on return. |
| 24 | Automated, viewport, and static checks | PASS. Results below. |
| 25 | Documentation matches implementation | PASS. This record, Architecture, Decisions, Requirements, Roadmap, and Status describe the behavior and verification. |

## Verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 77 cases across four files. 42 forecast domain, 11 pattern domain, 21 Store, and three chart-price policy tests. |
| `pnpm test:e2e` | PASS. 76 runs in Chromium at DPR 1 and 2. 48 existing editor runs and 28 new pattern runs, including touch emulation. The suite covers `/` and `/spike`. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 existing viewport scenarios at DPR 1 and 2. The replay script is unchanged. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Production build | Pending local verification. |

Use the existing [browser and viewport replay commands](TASK-005.md#browser-verification). No dependencies changed.

## Isolated controls

The unit controls ran against separate temporary source copies. The browser controls ran with temporary test files that changed only the development bundle returned to their own isolated Playwright contexts. The normal application and test source kept both protections.

| Disabled behavior in the Apply command | Result |
| --- | --- |
| Advance the committed revision | The Store test detected the missing revision notification on equal OHLC. In Chromium at both DPRs, Enter saved the expired Open draft of 127.75 over the applied Open of 127.50. |
| Revoke the active transaction token | The Store test accepted the late Update and replaced the pattern Open of 25.00 with the old gesture preview Open of 14.00. In Chromium at both DPRs, the chart kept pointer capture and the delayed gesture overwrote Open from 127.50 to 126.50. |

Both unit controls and all four browser controls failed on the intended assertions. The corresponding cases passed with both protections in place.

## Limitations

The browser evidence covers Chromium on macOS with mouse, keyboard, and emulated touch. Physical touch, pen hardware, other browser engines, and a different pane layout remain unverified. Drag placement uses the currently visible plot and cancels if the page scrolls. The plot receives no automatic scroll or viewport reset during placement.

## REVIEW-006 final acceptance

**APPROVED.** REVIEW-006 confirmed all 25 acceptance criteria and reported no blocking defects.

- Closed both non-blocking P3 findings. The decision log renders D-001 through D-016 in one GFM table. The preview test checks the exact body and wick colors for Bullish, Bearish, and Doji against a palette defined in the test.
- The targeted Playwright test passed at DPR 1 and 2. ESLint, TypeScript, and `git diff --check` passed.
- Production build verification remains pending locally.

The next stage is **TASK-007 — Dashboard UI**.
