# Architecture

The main route composes the TASK-003 chart foundation, TASK-004 domain and Store, TASK-005 interactive forecast, and TASK-006 pattern library. The isolated TASK-002 editor remains at `/spike`. See the [decision log](DECISIONS.md), [spike report](research/interactive-candle-spike.md), and [volume compatibility report](research/volume-primitive-compatibility.md).

## Responsibilities

| Boundary | Responsibility |
| --- | --- |
| App Router | Compose the page in `src/app` and place chart and editor interactivity behind a Client Component boundary. |
| Domain | Define candle and market history types, pattern parameters, OHLC validation, and pure operations for body, wick, and direction edits. |
| Editor model | Own editable candle state in Jotai. Expose validated updates and derived values to UI controls and the chart integration. |
| Chart integration | Own the Lightweight Charts instance, historical series, time and price coordinate mapping, forecast rendering, and Pointer Events. |
| UI | Compose the pattern picker, chart container, controls, and probability panel. Pass demo values to the probability panel through a typed input. |

Use Feature-Sliced Design as a guide for module ownership. Introduce directories and public boundaries as features become concrete.

## Chart foundation

- `src/entities/market/model/history.ts` defines the OHLCV bar and generates frozen history. It represents time as Unix seconds in UTC and generates one bar per minute. The generator uses integer price ticks before converting prices to quarter points.
- `src/app/page.tsx` composes the server-rendered page. The `MarketChart` client widget owns the accessible instrument, OHLCV readout, reset control, and chart host. The readout holds a reference to one historical bar. The chart integration publishes a new reference only when the selected bar changes.
- `mount-market-chart.ts` owns the chart instance, projection into chart data, timestamp lookup, navigation defaults, and the crosshair subscription. The candle and volume series use one pane and a shared time scale. Candles use the right price scale, with bottom space reserved for the histogram. The histogram uses its own overlay scale with an upper margin. It has no last-value label or price line on the candle axis.
- Only the candle series receives a trailing whitespace point. The shared time scale indexes the next minute, while both historical value lookups return null in that slot. The OHLCV readout falls back to the last bar when the crosshair leaves history.
- The widget mounts the chart in a React effect and keeps the handle in a ref. The default view uses the last 80 bars and sizes a right gutter from the actual plot width to fit the forecast handles. Reset restores the default view and candle price autoscaling. When the plot width changes, the integration rebuilds the default range if it is still active.
- A resize captures the requested custom time range before Lightweight Charts applies the new plot width. The integration reads back the displayed range after layout. If the minimum bar spacing temporarily clips the result, it holds the request until it fits again or navigation changes the displayed range. Reset discards the saved range. Ordinary resize preserves manual price scaling. Effect cleanup invalidates pending resize work, unsubscribes crosshair, size, and logical-range callbacks, and removes the chart.
- The initial view, adaptive default resize, Reset, and Restore submit through the same tracked time-scale queue. The next draw applies its latest target. A later navigation change can replace a pending target, and Reset enables price autoscale independently of the time range. A resize derives its range from the current intent and scopes intermediate native range changes to the layout. Cleanup cancels frame tracking and removes the chart, which cancels the queued draw.
- The main chart delegates vertical touch scroll to the page and retains horizontal pan and pinch zoom. The forecast controller owns only pointer gestures that begin on visible forecast geometry.

## State and lifecycle

`src/shared/lib/ohlc.ts` defines the shared OHLC shape and quarter-point step. Synthetic OHLCV history extends that shape and continues to feed the historical candle and volume series. The forecast domain takes an immutable snapshot of just OHLC. It validates ordered and finite prices, safe integer ticks, and a safe full range in ticks. It applies edits in ticks and derives direction, body size, wick lengths, and range from the resulting OHLC. Body resizing anchors Open and preserves the wicks. Growing from Doji creates a Bullish body. Toggling from Doji grows a one-tick Bullish body.

The forecast module exports the class-backed `ForecastCandle` type and keeps its constructor private. The factory accepts structural OHLC from input, history, or a copy of a snapshot. It validates those prices before creating a frozen instance. The class's private field makes copies structurally incompatible in TypeScript. Snapshot consumers check the field at runtime because generic copying and cloning APIs can overstate the type of their result. The OHLC fields remain directly readable for the controller and React consumers.

`src/features/candle-editor/model/editor-store.ts` uses Jotai's vanilla API. Its factory initializes an independent Store from a validated baseline. A private writable atom owns the current OHLC. The baseline and the optional transaction start are immutable snapshots for rollback. Read atoms expose the current OHLC and its characteristics. Edit commands generate previews from the transaction start and require the transaction's token for Update, Commit, and Cancel. A field action invalidates the transaction and applies the edit to the start snapshot in one Jotai write. Reset restores the baseline and invalidates the token. Equal OHLC retains the current snapshot, keeping its subscribers and derived reads quiet. The complete contract and test evidence are in the [TASK-004 record](tasks/TASK-004.md).

The React controls, Series Primitive, and pointer controller share one Store instance per Market Chart. The read-only token atom tells the controller when to release capture and restore autoscale after any transaction ends, including commands that keep the same OHLC. Canvas and pointer coordinates come from the chart APIs and stay in the chart boundary. The Store and editor updates leave the chart instance and the historical series intact.

The read-only committed revision changes in the same Store write as a changed Commit, a changed field command, any pattern Apply, or any Reset candle. React uses it to expire local text drafts while allowing previews, Cancel, and no-op Commits to preserve them. Field blur compares the draft revision with the live Store before submitting a command, including the interval before React renders the new revision.

## Pattern library and placement

- `src/entities/candle-pattern/model/patterns.ts` holds the frozen catalog. It snaps Open with the shared tick helper, constructs the template in integer ticks, and uses the forecast factory to validate and freeze the resulting OHLC. Both the picker and its drag ghost draw the shapes from the catalog's tick dimensions.
- The searchable combobox keeps selection in widget state. Apply pattern uses the Store's committed Open. During an active forecast edit this read comes from the Begin snapshot. The public `apply` command accepts a validated forecast snapshot and atomically publishes prices, clears the token, and advances the revision. Equal prices preserve the candle reference while still advancing the revision.
- Pointer capture starts on the selected pattern's drag handle. Once movement reaches the drag threshold, the widget displays a ghost and outlines the plot. It checks the chart's public pane size and price conversion against the pointer position and requires every forecast price to stay within the practical price interval. A valid release applies one snapshot in the reserved next-minute slot. Window blur, window resize or scroll, Escape, explicit Cancel, pointer cancellation, capture loss, selection changes, Reset view, route hiding, and unmount end the drag.
- Pattern placement leaves the chart and its time range mounted. Applying while the forecast slot is clipped preserves the user's viewport. Reset view returns to the forecast slot, and Reset candle restores the original editor baseline. See the [TASK-006 record](tasks/TASK-006.md).

## Forecast integration

- `forecast-primitive.ts` renders in the candle pane using DPR-aware CSS coordinates. It applies the same horizontal footprint and chart-price eligibility to rendering, hit testing, and autoscale. Partial forecasts contribute their full High–Low range when autoscale is active. Manual scaling retains the selected price range.
- `pointer-controller.ts` captures gestures that hit the forecast and freezes price autoscale until the Store transaction ends. Store commands decide whether to commit or restore OHLC. The controller suppresses competing chart gesture starts and wheel input during capture. Resize, changed transforms, cancellation, and teardown discard obsolete pointer work and restore the prior scale mode.
- `candle-controls.tsx` edits OHLC through the same Store and shows derived direction and dimensions. Enter and blur commit a current draft. Escape cancels a captured gesture first and preserves the field draft. With no active gesture, Escape discards the draft. Reset candle restores the baseline anchored to the latest historical Close. Reset view restores the viewport and autoscale and preserves committed prices.
- The normal price scale displays forecasts within ±1,000,000. Outside that interval, valid OHLC remains editable in the Store and the forecast is omitted from plotting. See the [TASK-005 record](tasks/TASK-005.md) for the price probe, lifecycle, and browser checks.

Geometry is verified for the current layout with one pane, a hidden left axis, and the independent volume overlay. Physical touch, pen, additional panes, and other browser engines require separate verification.
