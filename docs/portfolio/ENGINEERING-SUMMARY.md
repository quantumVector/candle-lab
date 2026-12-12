# CandleLab engineering summary

CandleLab is an independent React and TypeScript portfolio project for editing the next candlestick on a financial chart. A seeded fixture supplies 500 synthetic one-minute bars and corresponding volume. The user can place a pattern, edit a candle on the chart, and refine its prices in a responsive control panel. The displayed percentages are fixed illustrative values. [Live demo](https://candle-lab-alpha.vercel.app/) · [Repository](https://github.com/quantumVector/candle-lab)

## React and Jotai

Next.js composes the Dashboard and the isolated technical spike. React owns the layout, controls, and chart lifecycle. A vanilla Jotai Store shared by the React components and the chart controller owns one validated OHLC snapshot. Body size, wick lengths, and direction are derived from that snapshot, so the sliders and chart read the same prices. The TypeScript domain validates price bounds and snaps input to quarter-point ticks. Synthetic history stays immutable outside the editor. [Architecture](../ARCHITECTURE.md#state-and-lifecycle)

## Lightweight Charts and Canvas primitives

The Dashboard preserves one Lightweight Charts instance through React updates. Candles and volume share a time scale, with a separate overlay scale for volume. A trailing whitespace point reserves the next minute. A Canvas Series Primitive renders the editable candle, its four handles, and the slot marker. Its rendering, hit testing, and autoscale logic share coordinate and visibility rules, so the handles stay aligned through pan, zoom, and resize. [Chart foundation](../ARCHITECTURE.md#chart-foundation) · [Forecast integration](../ARCHITECTURE.md#forecast-integration)

## Pointer Events and transactional editing

Pointer capture keeps a drag attached to its originating gesture. The controller freezes price autoscaling during direct manipulation and starts each preview from an immutable transaction snapshot. Commit publishes the final prices. Cancellation restores the snapshot and the previous scale mode. Pattern placement uses a separate pointer-capture flow and commits a single validated candle in the reserved slot. [Pattern placement](../ARCHITECTURE.md#pattern-library-and-placement) · [Forecast integration](../ARCHITECTURE.md#forecast-integration)

Each active gesture has a token, and confirmed edits advance a revision that field drafts check against the live Store. A later action can invalidate a pending gesture or field draft. This blocked the reproduced case where a delayed blur could overwrite a newer chart edit. For navigation, a shared queue tracks pending viewport changes so a late resize or reset draw cannot replace a more recent pan or zoom. [Field revision fix](../tasks/TASK-005.md#task-005-fix-01) · [Viewport race fix](../tasks/TASK-003.md#task-003-fix-04)

## Accepted verification

| Check | Recorded result |
| --- | --- |
| Vitest | **97 tests** covering domain rules, Store transitions, and publication behavior. |
| Playwright | **112 runs** in installed Chrome at DPR 1 and 2, including trusted tab-blur cases. |
| Viewport regression replay | **30 scenarios** covering viewport changes and queued navigation. |

These are recorded release results. The browser matrix and its known device and accessibility coverage limits are documented in QA. Production acceptance confirmed the metadata and targeted smoke on revision `70557ce2c398881ef9befd4ef7518015d044ca58`. [QA acceptance](../qa/QA-REPORT.md#qa-008-r2-final-acceptance) · [Release acceptance](../tasks/TASK-009.md#task-009-b-final-acceptance)

## AI-assisted engineering workflow

AI agents worked in Developer, Reviewer, and QA roles. The developer implemented scoped tasks, separate review passes checked acceptance criteria and reproduced failures, and QA exercised integrated flows and recorded coverage limits. Review findings led to controlled reproductions and focused retests, including stale field drafts and queued chart navigation. The owner set the project scope and acceptance gates, reviewed the outcomes, confirmed a local production build and smoke, and controlled release decisions. [Engineering case study](../CASE-STUDY.md#testing-and-review-workflow)
