# Architecture

The main route composes the TASK-003 chart foundation. The isolated TASK-002 editor remains at `/spike`. TASK-004 implements the forecast domain and Store for later integration. See the [decision log](DECISIONS.md), [spike report](research/interactive-candle-spike.md), and [volume compatibility report](research/volume-primitive-compatibility.md).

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
- The main chart delegates vertical touch scroll to the page and retains horizontal pan and pinch zoom. Editor-specific gesture ownership stays with the future editor's hit testing and pointer capture.

## State and lifecycle

`src/shared/lib/ohlc.ts` defines the shared OHLC shape and quarter-point step. Synthetic OHLCV history extends that shape and continues to feed the historical candle and volume series. The forecast domain takes an immutable snapshot of just OHLC. It validates ordered and finite prices, safe integer ticks, and a safe full range in ticks. It applies edits in ticks and derives direction, body size, wick lengths, and range from the resulting OHLC. Body resizing anchors Open and preserves the wicks. Growing from Doji creates a Bullish body. Toggling from Doji grows a one-tick Bullish body.

The forecast module exports the class-backed `ForecastCandle` type and keeps its constructor private. The factory accepts structural OHLC from input, history, or a copy of a snapshot. It validates those prices before creating a frozen instance. The class's private field makes copies structurally incompatible in TypeScript. Snapshot consumers check the field at runtime because generic copying and cloning APIs can overstate the type of their result. The OHLC fields remain directly readable for the controller and React consumers.

`src/features/candle-editor/model/editor-store.ts` uses Jotai's vanilla API. Its factory initializes an independent Store from a validated baseline. A private writable atom owns the current OHLC. The baseline and the optional transaction start are immutable snapshots for rollback. Read atoms expose the current OHLC and its characteristics. Edit commands generate previews from the transaction start and require the transaction's token for Update, Commit, and Cancel. A field action invalidates the transaction and applies the edit to the start snapshot in one Jotai write. Reset restores the baseline and invalidates the token. Equal OHLC retains the current snapshot, keeping its subscribers and derived reads quiet. The complete contract and test evidence are in the [TASK-004 record](tasks/TASK-004.md).

In a future integration, the React controls and chart controller will share one Store instance. The controller will translate browser events and screen coordinates into price edits and manage pointer capture, geometry changes, and frame cleanup. Keep the chart instance and historical series stable when the editor changes. Release chart resources, event listeners, and store subscriptions on unmount.

## Spike integration and remaining risks

| Question | Risk or trade-off to investigate |
| --- | --- |
| Forecast rendering | The spike attaches a top-layer Series Primitive to the historical candle series. Its canvas renderer and hit test share CSS-pixel geometry. Keep a separate canvas overlay as a fallback candidate if later layouts exceed the primitive's capabilities. |
| Time and price mapping | A trailing whitespace entry reserves the next slot. The primitive maps the timestamp and OHLC through the chart scales. Drawing, hit testing, and autoscale use the same horizontal intersection between the forecast footprint and the plot. The intersection uses CSS pixels and can be computed before price coordinates. TASK-003 checked it with the overlay volume scale in one pane. A different pane layout or a visible left axis requires another geometry check. |
| Pointer ownership | A captured pointer owns the drag until completion or cancellation. A field commit cancels the drag and rolls back its preview before validating the field against the restored OHLC. A geometry change also cancels the drag. The controller discards queued gesture work and restores the previous navigation and autoscale settings. Verify device-specific and multi-touch behavior before settling the production gesture policy. |
| Store and lifecycle | The route uses one Jotai store. The primitive subscribes directly to OHLC and the chart stays outside the React subscription. Cleanup runs with the client effect. The chart can be recreated independently of the store if Next.js retains route state. |

The spike uses a 0.25 price step and derives Doji from equal Open and Close. REVIEW-002-R2 confirmed the three interaction and autoscale fixes. It also reproduced pane width changes from extreme price labels despite a minimum right-axis width. The caller supplies the Store's reset baseline. How the UI chooses that baseline, bounds usable chart prices, handles other pane layouts, and configures editor autoscale remains open for integration.
