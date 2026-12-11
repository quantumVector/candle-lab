# Roadmap

| Stage | Outcome |
| --- | --- |
| 1. TASK-001, project context | Review the starter and dependencies. Establish project scope, requirements, architecture, decisions, agent rules, and current status. |
| 2. TASK-002, Technical Spike | Completed. REVIEW-002-R2 approved the spike and the three TASK-002-FIX-01 fixes. |
| 3. TASK-003, chart foundation | Completed. REVIEW-003-R5 approved the chart foundation and the viewport fixes. |
| 4. Candle editing | TASK-004 implements the domain, Store, and Vitest suite and awaits REVIEW-004. Chart gestures, synchronized controls, and the searchable pattern picker follow in later tasks. |
| 5. Demo validation and release | Add the labeled probability panel, verify critical browser flows with Playwright, and prepare the demo for Vercel. |

## 2. Technical Spike

Use the installed chart and editor-state libraries and a small synthetic fixture. TASK-002 uses the isolated `/spike` route with one editable candle and four OHLC fields to exercise both update directions. The full pattern library, controls, probability panel, and release work belong to later stages.

| Check | Evidence to record |
| --- | --- |
| Next time slot | Reserve the next timestamp with whitespace and confirm placement immediately after history without adding an OHLC or volume value there. Record any effect on the time range and price autoscaling. |
| Rendering and coordinates | Try a Series Primitive. Place the candle using the time and price scales, then pan, zoom, and resize. Check alignment, clipping, handle hit targets, and a high-density viewport. If the primitive fails these checks, test a Canvas overlay against the same cases. |
| Gestures | Drag the candle vertically, adjust its body and each wick, and exercise release outside the chart and pointer cancellation. Confirm normal chart navigation before and after editing and record mouse and touch results where available. |
| Store and lifecycle | Update the Jotai store from the chart and the OHLC fields, verify that both views reflect the same valid OHLC, and confirm unchanged history and a stable chart instance. Remount and check that resources and listeners are cleaned up. |

Record the environment, steps to reproduce, observed results, and unresolved issues. Update [Decisions](DECISIONS.md), [Architecture](ARCHITECTURE.md), and [Status](STATUS.md). The spike is complete when each candidate has an evidence-backed decision or a documented blocker with a specific follow-up. Resolve blockers that affect the chart foundation before implementing the affected behavior.

## 3. Chart foundation

The main route displays 500 deterministic one-minute bars, an aligned volume histogram, and the OHLCV readout. Reset returns to the latest 80 bars and applies price autoscaling. The next minute is reserved for later editor work. REVIEW-003-R5 approved TASK-003. The [compatibility report](research/volume-primitive-compatibility.md) records the isolated check of the spike primitive with volume.

## 4. Candle editing

[TASK-004](tasks/TASK-004.md) implements the pure forecast candle contract and a Jotai Store with token-guarded edits, then verifies both with Vitest. REVIEW-004 is the next milestone before chart editor integration proceeds.
