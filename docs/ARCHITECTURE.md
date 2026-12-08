# Preliminary architecture

The repository contains the Next.js starter and the isolated TASK-002 route at `/spike`. This document describes the proposed application structure. The [decision log](DECISIONS.md) records the accepted choices and the [spike report](research/interactive-candle-spike.md) records the experiment and its evidence.

## Responsibilities

| Boundary | Responsibility |
| --- | --- |
| App Router | Compose the page in `src/app` and place chart and editor interactivity behind a Client Component boundary. |
| Domain | Define candle and market history types, pattern parameters, OHLC validation, and pure operations for body, wick, and direction edits. |
| Editor model | Own editable candle state in Jotai. Expose validated updates and derived values to UI controls and the chart integration. |
| Chart integration | Own the Lightweight Charts instance, historical series, time and price coordinate mapping, forecast rendering, and Pointer Events. |
| UI | Compose the pattern picker, chart container, controls, and probability panel. Pass demo values to the probability panel through a typed input. |

Use Feature-Sliced Design as a guide for module ownership. Introduce directories and public boundaries as features become concrete.

## State and lifecycle

Synthetic OHLCV history feeds the candle and volume series. Treat history as read-only. The editable candle belongs to the editor and uses the next chart slot. Store its canonical OHLC once. Derive body size, wick lengths, and direction from OHLC. The behavior of direction switching when Open equals Close is an implementation detail to resolve alongside the edit rules.

The control panel uses the same store and update rules as chart gestures. React reads and writes through Jotai, and the imperative integration uses the Store API. Pointer coordinates and drag bookkeeping belong to the interaction layer. Transform chart coordinates into time and price at the chart boundary and keep screen coordinates out of the candle model.

Initialize the chart after mounting the client container. Keep its instance and historical series stable across editor updates. Update forecast rendering from the relevant store changes. Release chart resources, event listeners, and store subscriptions on unmount.

## Spike integration and remaining risks

| Question | Risk or trade-off to investigate |
| --- | --- |
| Forecast rendering | The spike attaches a top-layer Series Primitive to the historical candle series. Its canvas renderer and hit test share CSS-pixel geometry. Keep a separate canvas overlay as a fallback candidate if later layouts exceed the primitive's capabilities. |
| Time and price mapping | A trailing whitespace entry reserves the next slot. The primitive maps the timestamp and OHLC through the chart scales. Drawing, hit testing, and autoscale use the same horizontal intersection between the forecast footprint and the plot. The intersection uses CSS pixels and can be computed before price coordinates. Recheck this behavior with the eventual volume series and pane layout. |
| Pointer ownership | A captured pointer owns the drag until completion or cancellation. A field commit cancels the drag and rolls back its preview before validating the field against the restored OHLC. A geometry change also cancels the drag. The controller discards queued gesture work and restores the previous navigation and autoscale settings. Verify device-specific and multi-touch behavior before settling the production gesture policy. |
| Store and lifecycle | The route uses one Jotai store. The primitive subscribes directly to OHLC and the chart stays outside the React subscription. Cleanup runs with the client effect. The chart can be recreated independently of the store if Next.js retains route state. |

The spike uses a 0.25 price step and derives Doji from equal Open and Close. The reset baseline, production price bounds, plot origin with multiple panes or a left axis, and the final autoscale policy remain open.
