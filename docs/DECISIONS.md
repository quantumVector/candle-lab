# Decision log

Accepted entries record project agreements. Accepted for spike records an evidence-backed choice for TASK-002. Production adoption remains subject to review of the [spike evidence](research/interactive-candle-spike.md).

| ID | Status | Decision | Rationale |
| --- | --- | --- | --- |
| D-001 | Accepted | Use the [agreed stack](PROJECT.md#agreed-stack) and keep the proof of concept browser-based with synthetic market history and demo probability data. | The demo focuses on charting and direct manipulation. |
| D-002 | Accepted | Use lightweight Feature-Sliced Design. Keep domain rules, state, UI, and chart integration distinct. | Domain rules can be tested independently and chart-specific behavior stays at the integration boundary. |
| D-003 | Accepted | Use Jotai for editor state and its Store API for imperative integration. Keep the editable candle separate from read-only OHLCV history and derive computed values. | Form and chart edits share the same state and validation while leaving history intact. |
| D-004 | Accepted | Keep chart creation and disposal tied to the client container lifecycle. | Editor updates should preserve the chart instance and viewport. |
| D-005 | Accepted for spike | Draw the forecast and its handles with a top-layer Series Primitive. Share the CSS-pixel geometry between the renderer and hit test. | Chrome drew and edited all four handles on the chart's own canvas. Keep the separate canvas overlay as a fallback candidate for later integration. |
| D-006 | Accepted for spike | Reserve the next timestamp with a trailing whitespace item. Contribute forecast bounds separately through the primitive when its logical slot is visible. | The historical series retains its 150 OHLC entries and the forecast has its own time coordinate. Recheck autoscale and slot behavior when volume is added. |
| D-007 | Accepted for spike | Use the chart's coordinate conversions and Pointer Events with pointer capture. Freeze autoscale during the edit and restore chart options when the pointer ends or the edit is cancelled. | Chrome mouse tests exercised individual edits, normal pan and zoom after editing, rollback, and release outside the plot. The production gesture policy still needs physical-device coverage. |

When adopting or replacing a proposal, record the observed result, the chosen approach, and its consequences here and update [Architecture](ARCHITECTURE.md).
