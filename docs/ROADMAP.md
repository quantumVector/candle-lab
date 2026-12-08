# Roadmap

| Stage | Outcome |
| --- | --- |
| 1. TASK-001, project context | Review the starter and dependencies. Establish project scope, requirements, architecture, decisions, agent rules, and current status. |
| 2. Technical Spike | Validate the chart integration candidates and record the evidence and decisions before implementing the editor. |
| 3. Chart foundation | Add synthetic OHLCV history, candles, volumes, scales, crosshair, and navigation. |
| 4. Candle editing | Add the searchable pattern picker, validated editor model, chart gestures, synchronized controls, and reset. Cover domain behavior with Vitest. |
| 5. Demo validation and release | Add the labeled probability panel, verify critical browser flows with Playwright, and prepare the demo for Vercel. |

## 2. Technical Spike

Start after approval. Use the installed chart and editor-state libraries and a small synthetic fixture. Build an isolated experiment with one editable candle and a minimal field to exercise both update directions. The full pattern library, controls, probability panel, and release work belong to later stages.

| Check | Evidence to record |
| --- | --- |
| Next time slot | Reserve the next timestamp with whitespace and confirm placement immediately after history without adding an OHLC or volume value there. Record any effect on the time range and price autoscaling. |
| Rendering and coordinates | Try a Series Primitive. Place the candle using the time and price scales, then pan, zoom, and resize. Check alignment, clipping, handle hit targets, and a high-density viewport. If the primitive fails these checks, test a Canvas overlay against the same cases. |
| Gestures | Drag the candle vertically, adjust its body and each wick, and exercise release outside the chart and pointer cancellation. Confirm normal chart navigation before and after editing and record mouse and touch results where available. |
| Store and lifecycle | Update the Jotai store from the chart and the field, verify that both views reflect the same valid OHLC, and confirm unchanged history and a stable chart instance. Remount and check that resources and listeners are cleaned up. |

Record the environment, steps to reproduce, observed results, and unresolved issues. Update [Decisions](DECISIONS.md), [Architecture](ARCHITECTURE.md), and [Status](STATUS.md). The spike is complete when each candidate has an evidence-backed decision or a documented blocker with a specific follow-up. Resolve blockers that affect the chart foundation before implementing the affected behavior.
