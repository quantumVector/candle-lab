# Decision log

Accepted entries record project agreements. Proposed entries require evidence from the [Technical Spike](ROADMAP.md#2-technical-spike) before adoption.

| ID | Status | Decision | Rationale |
| --- | --- | --- | --- |
| D-001 | Accepted | Use the [agreed stack](PROJECT.md#agreed-stack) and keep the proof of concept browser-based with synthetic market history and demo probability data. | The demo focuses on charting and direct manipulation. |
| D-002 | Accepted | Use lightweight Feature-Sliced Design. Keep domain rules, state, UI, and chart integration distinct. | Domain rules can be tested independently and chart-specific behavior stays at the integration boundary. |
| D-003 | Accepted | Use Jotai for editor state and its Store API for imperative integration. Keep the editable candle separate from read-only OHLCV history and derive computed values. | Form and chart edits share the same state and validation while leaving history intact. |
| D-004 | Accepted | Keep chart creation and disposal tied to the client container lifecycle. | Editor updates should preserve the chart instance and viewport. |
| D-005 | Proposed | Render the forecast candle and handles using a Lightweight Charts Series Primitive. Evaluate a separate Canvas overlay if needed. | The spike needs to establish coordinate alignment, interaction handling, and rendering behavior. |
| D-006 | Proposed | Reserve the next timestamp with Lightweight Charts whitespace data. | The spike needs to confirm consistent time coordinates and acceptable scaling behavior. |
| D-007 | Proposed | Use chart coordinate conversions and Pointer Events to drive validated updates to the editor store. | The spike needs to confirm coordinate accuracy, gesture ownership, and cleanup. |

When adopting or replacing a proposal, record the observed result, the chosen approach, and its consequences here and update [Architecture](ARCHITECTURE.md).
