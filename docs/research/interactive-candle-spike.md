# TASK-002: Interactive candlestick technical spike

## API research

The spike uses the installed Lightweight Charts 5.3.0 and Jotai 3.1.0. The installed chart type declarations and development bundle supplement the public documentation for implementation details.

| Mechanism | Approach and source |
| --- | --- |
| Series Primitives | Use `attachPrimitive` on the historical candlestick series, one pane view at `top` z-order, and `detachPrimitive` on cleanup. Read canonical OHLC from the store. Subscribe in `attached` and call its `requestUpdate` on state changes. The chart owns pane paints during navigation and resize. [Series Primitives](https://tradingview.github.io/lightweight-charts/docs/plugins/series-primitives) |
| Canvas and device pixel ratio | Draw with `useMediaCoordinateSpace`, whose dimensions are CSS pixels. Fancy Canvas applies the transform to the backing bitmap. Pointer positions and handle radii are also in CSS pixels. Canvas clips the pane at its edges. [Canvas rendering target](https://tradingview.github.io/lightweight-charts/docs/plugins/canvas-rendering-target) |
| Hit testing | Use the same geometry for rendering, primitive `hitTest`, and the pointer controller. The primitive supplies a hover ID and cursor. Read the target directly at `pointerdown` so editing does not depend on a prior hover event. Select the nearest handle before the body. [Series Primitive API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/ISeriesPrimitiveBase) |
| Whitespace and time | Append a time-only item to the one-time historical `setData`. Use `timeToCoordinate` for the forecast's horizontal position. Verify the corresponding `coordinateToTime` and logical index in the browser. Logical indices represent screen slots and can extend past actual data. [WhitespaceData](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/WhitespaceData), [Time scale API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/ITimeScaleApi) |
| Price and plot origin | Use the series' `priceToCoordinate` and `coordinateToPrice`. This single-pane spike starts its plot at the chart element's top-left corner because the left axis is hidden. Check pointer positions against the public `paneSize` to exclude the visible axes. [Series API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/ISeriesApi), [Chart API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/IChartApiBase) |
| Autoscale | Return forecast bounds when its horizontal footprint intersects the plot. Use the public `timeToCoordinate` and `paneSize` APIs for the shared CSS-pixel rule, independent of price-coordinate conversion. Suspend automatic price rescaling during the drag and restore its previous setting afterward. [Series Primitive API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/ISeriesPrimitiveBase), [Price scale API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/IPriceScaleApi) |
| Pointer Events and navigation | Capture an eligible pointer on the chart host and disable `handleScroll` and `handleScale` while it owns the edit. Snapshot option values because the chart mutates the returned option object in place in 5.3.0. Restore on release, cancellation, lost capture, Escape, or window blur. The installed chart uses native Mouse and Touch Events for its gestures. Prevent the compatibility mouse start and intercept chart touch starts during editing. Set `touch-action` before the gesture starts. [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events), [Touch action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action), [Scroll options](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/HandleScrollOptions), [Scale options](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/HandleScaleOptions) |
| Store and lifecycle | Provide one route-local Jotai Store. The form uses hooks and the chart uses `get`, `set`, and `sub` on that store. Cancel any queued pointer frame, remove input listeners, detach the primitive, and remove the chart in the mounting effect's cleanup. [Jotai Store](https://jotai.org/docs/core/store), [Jotai Provider](https://jotai.org/docs/core/provider) |

## Experiment behavior

- `/spike` shows 150 deterministic daily OHLC bars plus a time-only point one day after the last bar. All historical OHLC objects are frozen and the chart loads them once.
- The outlined forecast displays the Open and Close handles to the left and right. The High and Low handles spread apart horizontally when their prices are close. The body translates all four prices by the same amount. Each handle edits one price. High and Low stop at the body and Open and Close can cross each other inside the wick range. Equal Open and Close display Doji.
- Field inputs keep a temporary text draft. Enter or leaving the field cancels any active chart drag and then validates the field against the restored candle. A rejected input leaves the restored candle in place and displays validation feedback. Both edit paths snap prices to a 0.25 step. Prices must be representable as safe integer ticks.
- The chart controller batches pointer moves in one animation frame and applies the final position on pointer release. Release outside the plot commits the edit through pointer capture if the geometry still matches. A geometry change, Escape, pointer cancellation, lost capture, or window blur restores the candle from the start of the gesture.
- Chart navigation resumes with its previous settings. Resuming autoscale can move the edited candle on screen as the visible price range adjusts. Manual price scaling uses the selected range. Next.js can preserve the local form state across client navigation while the chart effect tears down and recreates the canvas. Reloading the page creates a fresh store.

## Browser evidence

The experiment ran in Next.js development mode on macOS in Chrome 158.0.8127.108 using the available Playwright runtime. Browser checks drove pointer, wheel, keyboard, and viewport events on the actual route. A second run probed the chart's public API and observed canvas drawing calls. The high-density run used Chrome's device scale flag and measured a 1,716-pixel backing bitmap for an 858 CSS-pixel canvas. Chrome touch emulation exercised an edit, a touch cancellation with rollback, and normal plot panning afterward.

| # | Scenario | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Graph renders | PASS | Historical candles, price and time axes, and the outlined forecast rendered in Chrome. |
| 2 | Forecast follows history | PASS | Last historical index 149, forecast index 150. The next timestamp round-tripped through the time scale and resolved to one bar spacing after the last historical candle. `dataByIndex(150)` returned null. |
| 3 | Move the entire candle | PASS | Mouse drag shifted all four prices by the same number of quarter ticks and kept the time coordinate. |
| 4 | Edit OHLC independently | PASS | Dragging each of the four handles changed only its own field. Field edits exercised Bullish, Bearish, and Doji. |
| 5 | Two-way synchronization | PASS | Mouse edits updated the price inputs. A valid field edit moved its handle, snapped to 0.25, and preserved the canvas instance. Empty or invalid OHLC input preserved the last valid candle. |
| 6 | Price and time anchors survive zoom | PASS | Wheel zoom and price axis drag changed scale. The outline matched the API coordinates and the price/time conversions round-tripped. |
| 7 | Price and time anchors survive pan | PASS | Plot drag moved the forecast on screen while preserving its timestamp and prices. |
| 8 | Edit blocks competing navigation | PASS | During a candle drag with horizontal movement and wheel input, the time coordinate stayed fixed. |
| 9 | Release restores navigation | PASS | Native wheel zoom and plot pan worked afterward; release outside the plot also committed the edit. |
| 10 | Cancellation recovers | PASS | Escape, a dispatched pointer cancellation, browser capture release, and a dispatched window blur rolled back the edit. Native wheel zoom worked afterward. |
| 11 | Resize preserves positioning | PASS | The browser rendered and edited the resized chart; the 2x backing buffer matched price and time coordinates. |
| 12 | History is preserved | PASS | Compared every OHLC entry from `series.data()` before and after browser edits and navigation. The forecast slot still had no OHLC entry. |
| 13 | No browser console errors | PASS | Checked console errors and uncaught page errors on the interaction path, route navigation, and reload. |
| 14 | ESLint and TypeScript | PASS | `pnpm run lint`, `pnpm exec next typegen`, and `pnpm exec tsc --noEmit` exited successfully. |

## Confirmed findings and constraints

- One Series Primitive and one Jotai Store support the experiment, including chart-to-form and form-to-chart edits. Development Strict Mode ran chart cleanup before replaying the mount effect.
- Whitespace contributes the horizontal time coordinate. Forecast OHLC contributes to price autoscale through the primitive's `autoscaleInfo` while its horizontal footprint intersects the plot.
- The primitive's hit-test API supplies hover information and a cursor. Pointer capture, cancellation, and gesture state require the browser event controller. The controller calls the same hit test at pointer down.
- There is one pane and the left price axis is hidden. Revisit the pointer origin and clipping when introducing a left axis, multiple panes, or a volume series. Fixed-size handle targets can overlap neighboring history at narrow bar spacings. The spike disables inertial touch scrolling and browser-level gestures over the plot. Physical touch devices, pen, multi-touch behavior, and other browser engines are **NOT VERIFIED**.

## REVIEW-002 and TASK-002-FIX-01

Independent REVIEW-002 compared `72aaefa` with `main` at `c0fa02b` and returned **CHANGES REQUIRED** with three P2 findings. The same Chrome scenarios were run on the reviewed commit and after the fixes.

| Finding | Before the fix | Resolution and retest |
| --- | --- | --- |
| Field commit during a chart drag | Open briefly committed as 89.75, then pointer release wrote 89.25 from the drag-start snapshot. The pointer was still captured after the field commit. | The field action first cancels the chart drag and restores the starting OHLC and chart options. It then re-reads canonical OHLC and validates the field. Open stayed at 89.75. Enter and blur worked across all four fields with a queued frame. Invalid input retained the restored OHLC. Late pointer events and the old frame callback left committed values intact. |
| Resize during a chart drag | Reducing the viewport height from 850 to 655 CSS pixels and releasing the pointer without moving changed OHLC from `89.25 / 93.25 / 87.25 / 91.25` to `84 / 88 / 82 / 86`. | The controller snapshots the plot origin, pane size, and host size. A ResizeObserver and the chart size subscription cancel on geometry changes. Width and height changes restored starting OHLC, including after a drag had moved the candle. Tests also ran a queued frame and pointer release before observer delivery. The previous gesture settings and autoscale flag were restored. Resize outside a gesture preserved the last committed values. |
| Autoscale disagreed with display and hit testing | With High set to 140, a visible handle 27 CSS pixels beyond the right edge was excluded from autoscale at 0.5 and 12 px bar spacing. At 96 px bar spacing, the forecast 34 px beyond that edge was fully clipped while its High still extended autoscale to 140. | The primitive shares a horizontal intersection rule between drawing, hit testing, and autoscale. It includes body stroke, connectors, and handle radius before applying any price transform. At both edges and all three spacings, partial forecasts drew and contributed to autoscale. Fully clipped forecasts did neither. Hits outside the pane were rejected. |

The autoscale callback's logical range is measured in bars. It does not capture the CSS-pixel extent of primitive handles. The fix uses the timestamp's public time-scale coordinate and the public pane size. The right axis reserves a minimum width of 76 CSS pixels to keep the pane stable when the tested price labels grow. The public API can expand the axis for longer labels. Extreme price labels near the plot boundary are **NOT VERIFIED**. To exercise left-edge clipping at every spacing, the browser probe supplied later bars through the public series API in a separate run. Native scrolling limits keep the last slot near the pane at some spacings. The normal route and its historical fixture were verified separately. [Series Primitive API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/ISeriesPrimitiveBase), [Chart API](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/IChartApiBase), [Price scale options](https://tradingview.github.io/lightweight-charts/docs/api/interfaces/PriceScaleOptions)

The repeated regression covered all 14 original checks across the Chrome runs. Rendering passed at DPR 1 and 2. The 2x run measured a 1,684-pixel backing bitmap for an 842 CSS-pixel plot. Sequential drags, Escape, pointercancel, lost capture, release outside the plot, window blur, and touch emulation passed. Both resize observers disconnected on route cleanup and Strict Mode remounting. The history comparison matched all 150 OHLC records.

## REVIEW-002-R2

The independent re-review returned **APPROVED**. It confirmed all three fixes and passed the 14 original checks, Strict Mode cleanup, lint, type generation, TypeScript, and the production build. The reviewed fixes were subsequently merged in `ace7aaa`.

- Partial forecasts drew, received hits, and contributed to autoscale at both edges at 0.5, 12, and 120 CSS pixels per bar. At 31.5 CSS pixels past the edge they were fully clipped and omitted from hit testing and autoscale. The review added later bars in a separate session to reach the left edge.
- The review reproduced a non-blocking limitation with long price labels. At `High = 10^15`, the right scale grew from 76 to 158 CSS pixels. In the left-edge probe, the narrower pane moved the forecast out of view. Rendering and the forecast's contribution to autoscale stopped and the geometry stabilized in the observed cases.
- Chrome emulated single and double touch. Physical touch, multi-touch devices, pen, other browser engines, and long-running memory profiling remained **NOT VERIFIED**. Volume and multiple panes were outside the review. TASK-003 covers [volume in a single pane](volume-primitive-compatibility.md).

## Production build

- TASK-002-FIX-01 — **PASS**. `pnpm run build` compiled and passed its TypeScript check and static generation. Next.js reported `/spike` as statically prerendered.
- TASK-002 — **PASS** in the local macOS terminal, reported by the user. `pnpm run build` completed TypeScript checks and static generation and included the `/spike` route.
- Earlier TASK-002 attempts in the managed agent environment — **FAIL**. The starter's Geist font fetch failed in the sandbox. Escalated attempts reached the existing Turbopack Tailwind loader, whose subprocess was denied permission to bind an internal port. The development route rendered successfully in that environment.

## Reproduce manually

1. Run `pnpm run dev` and open [`/spike`](http://localhost:3000/spike).
2. Find the outlined candle one bar beyond history. Drag its body vertically, then use the O/H/L/C handles. Observe the four fields during editing.
3. Set Close equal to Open and press Enter to see Doji. Set Close below Open without crossing Low to see Bearish. Try setting High below the body and check the validation message and retained value.
4. Zoom with the mouse wheel, drag the empty plot to pan, and resize the browser. Begin a candle drag and move the pointer sideways. Release outside the chart, then try normal pan and zoom. Repeat and press Escape to check rollback.
5. Hold a drag, press Tab until an OHLC field receives focus, and commit with Enter or by leaving the field. Release the pointer and check that the field value persists. Repeat a drag while resizing the browser and check that the starting OHLC returns.

After review, carry the verified time-slot and scale approach into the chart foundation. Recheck it against the planned volume series and use the results to choose gesture and autoscale policies for the production editor.
