# Decision log

Accepted entries record project agreements. Accepted for spike records an evidence-backed choice for TASK-002. Production adoption remains subject to review of the [spike evidence](research/interactive-candle-spike.md).

| ID | Status | Decision | Rationale |
| --- | --- | --- | --- |
| D-001 | Accepted | Use the [agreed stack](PROJECT.md#agreed-stack) and keep the proof of concept browser-based with synthetic market history and demo probability data. | The demo focuses on charting and direct manipulation. |
| D-002 | Accepted | Use lightweight Feature-Sliced Design. Keep domain rules, state, UI, and chart integration distinct. | Domain rules can be tested independently and chart-specific behavior stays at the integration boundary. |
| D-003 | Accepted | Use Jotai for editor state and its Store API for imperative integration. Keep the editable candle separate from read-only OHLCV history and derive computed values. | Form and chart edits share the same state and validation while leaving history intact. |
| D-004 | Accepted | Keep chart creation and disposal tied to the client container lifecycle. | Editor updates should preserve the chart instance and viewport. |
| D-005 | Accepted for spike | Draw the forecast and its handles with a top-layer Series Primitive. Share the CSS-pixel geometry between the renderer and hit test. | Chrome drew and edited all four handles on the chart's own canvas. Keep the separate canvas overlay as a fallback candidate for later integration. |
| D-006 | Accepted for spike | Reserve the next timestamp with a trailing whitespace item. Include forecast bounds in autoscale when its horizontal footprint intersects the plot. Share the same rule with drawing and hit testing. | REVIEW-002 found that logical range endpoints disagreed with the painted footprint. Tests at both edges confirmed the CSS-pixel rule for partial and fully clipped forecasts. Recheck it when volume is added. |
| D-007 | Accepted for spike | Use chart coordinate conversions and Pointer Events with pointer capture. Freeze autoscale while dragging and restore the previous settings on release or cancellation. Field commits cancel and roll back an active drag before validation. A geometry change cancels the drag. | REVIEW-002 reproduced persisted input being overwritten and a viewport resize changing OHLC. The cancellation policy preserves committed values and keeps the previous navigation settings. The production gesture policy still needs physical-device coverage. |

When adopting or replacing a proposal, record the observed result, the chosen approach, and its consequences here and update [Architecture](ARCHITECTURE.md).
