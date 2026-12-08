# Preliminary architecture

The repository currently contains the Next.js starter. This document describes the proposed application structure. The [decision log](DECISIONS.md) records which choices are accepted, and the [Technical Spike](ROADMAP.md#2-technical-spike) will test the chart integration.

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

## Candidates and risks

| Question | Risk or trade-off to investigate |
| --- | --- |
| Can a Series Primitive render the editable candle and its handles? | Test draw order, hit detection, device pixel ratio, clipping at pane edges, and refresh behavior during gesture updates. A separate Canvas overlay is a fallback if a primitive cannot meet the interaction requirements. |
| Can whitespace data reserve the next time slot? | Verify that the timestamp resolves to a chart coordinate at the expected position without creating a historical candle or volume bar. Test viewport behavior when the slot scrolls out of view and its effect on time and price autoscaling. |
| Can Pointer Events coexist with chart navigation? | Test mouse and available touch input, pointer capture, gesture cancellation, and recovery of chart scrolling and zooming after a drag. |
| Does the coordinate mapping stay accurate? | Check chart-relative pointer offsets and price/time conversions after panning, zooming, resizing, and changes to the visible price range. |
| Can the chart subscribe to the editor store without disturbing React or viewport state? | Verify chart-to-form and form-to-chart edits, redraws, and cleanup after remount. |

Open editor details include the reset baseline, value precision, drag limits, and Doji direction semantics. Resolve them before finalizing the associated behavior and tests.
