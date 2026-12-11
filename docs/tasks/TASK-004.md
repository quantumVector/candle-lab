# TASK-004 Editor Domain and Jotai

## Goal and agreed scope

Implement the independent domain and Jotai state for editing one forecast candle. Verify candle operations and transaction regressions in Node before chart integration. This stage delivers source modules, Vitest tests, and documentation. The main route continues to use the accepted Chart Foundation and `/spike` continues to use its experimental editor. The existing viewport replay remains available.

## Domain contract

`src/shared/lib/ohlc.ts` defines the shared read-only OHLC type and `PRICE_STEP = 0.25`. Market bars extend that type with time and volume. `createForecastCandle` accepts exact quarter-point prices and snapshots only OHLC into a frozen `ForecastCandle`. It returns `null` when a price or the full High–Low span exceeds the safe integer tick range. It also rejects non-finite prices and requires `Low <= min(Open, Close) <= max(Open, Close) <= High`. The span check keeps every derived length exact in ticks. Negative prices, zero, Doji, and zero-length wicks are valid. Zero is stored as positive zero.

The module exports `ForecastCandle` as a type. Its implementation is a class with a private constructor, a JavaScript private field, and four readable OHLC properties. A spread or a structural projection yields ordinary OHLC that can be passed to `createForecastCandle` for validation. `applyCandleEdit` validates the resulting OHLC through the same factory. Generic copy APIs such as `Object.assign` and `structuredClone` can retain the original type in TypeScript. At runtime, snapshot consumers check the private field and reject these copies with `TypeError`. A valid Restore returns the original frozen snapshot.

`candleDirection` returns `Bullish`, `Bearish`, or `Doji` by comparing Close and Open. `candleDimensions` returns `bodySize`, `upperWickLength`, `lowerWickLength`, and `range` in price units. The body is the absolute difference between Close and Open. The upper and lower wicks span from the respective body end to High or Low. The full range is High minus Low.

`applyCandleEdit` accepts one typed edit and returns a frozen candle or `null`. The numeric operands use price units. Edits snap to the nearest quarter point using `Math.round` in ticks, with halfway values rounding toward positive infinity. Negative size and length inputs are rejected before they can take effect. Computations use integer ticks and validate the resulting prices and range. Rejected edits leave the input candle intact.

| Operation | Contract |
| --- | --- |
| `set-price` | Snap and replace only the selected price. A price that would cross High or Low or put a wick endpoint inside the body is rejected. Open and Close may cross each other within the wick bounds. |
| `move` | Snap one signed delta and add it to all four prices. Preserve the body's direction and every length. |
| `resize-body` | Keep Open fixed and set the absolute body size. Preserve both wick lengths. A Bearish body grows downward, and a Bullish or Doji body grows upward. A zero size produces Doji. |
| `resize-upper-wick` | Set High to the top of the body plus the snapped length. |
| `resize-lower-wick` | Set Low to the bottom of the body minus the snapped length. |
| `toggle-direction` | Swap Open and Close for a non-Doji candle and keep High and Low fixed. For Doji, grow a one-tick Bullish body using the body-resize rule. |
| `restoreForecastCandle` | Return the supplied validated baseline snapshot. Its immutability allows reuse by reference. |

## Jotai Store and edit lifecycle

`createEditorStore(initial)` validates the supplied OHLC and returns an independent Jotai 3.1.0 vanilla Store. It throws `RangeError` for an invalid baseline. `candleAtom` exposes the current OHLC as read-only. `candleDirectionAtom` and `candleDimensionsAtom` derive values from that atom. The private baseline is fixed for the Store's lifetime. The only other retained candle is the active edit's starting snapshot. The integration can pass the same Store to a React provider and to imperative code using `get`, `set`, and `sub`.

| Command | State change and result |
| --- | --- |
| `store.set(beginEditAtom)` | Capture current OHLC and return a unique symbol token. Return `null` while another edit is active. |
| `store.set(editCandleAtom, { type: "update", token, edit })` | Require the active token and apply the edit to the Begin snapshot. Each update describes the entire preview, so move deltas are measured from Begin. A rejected update returns `false`, keeping the last valid preview and active token. |
| `commit` | Keep the last valid preview and invalidate the active token. |
| `cancel` | Restore the OHLC captured at Begin and invalidate the active token. |
| `field` | Invalidate the active token and apply the edit to the restored start snapshot. Use current OHLC when no edit is active. A rejected field command leaves the start snapshot visible after cancellation. The Store publishes the resulting candle in one write. |
| `reset` | Restore the original baseline and invalidate any active token. |

Command writes return `true` when accepted, including when the canonical prices stay equal. Equal OHLC leaves the current snapshot in place and produces no subscriber notifications. A changed OHLC publishes one snapshot. Subscribers to direction only receive a notification when the direction value changes. Update, Commit, and Cancel return `false` for stale or foreign tokens and leave the newer state intact. Browser coordinates, chart objects, and gesture resources belong to the future integration boundary.

## Initial TASK-004 acceptance results

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Independent domain | PASS. The domain imports only shared OHLC and runs in Node. |
| 2 | OHLC invariants | PASS. Construction and edit tests cover ordering, finite values, safe arithmetic, and overflow. |
| 3 | Quarter-point grid | PASS. Exact baselines and rounded edits are covered, including negative prices and ties. |
| 4 | Derived characteristics | PASS. Pure functions and Jotai reads derive characteristics from OHLC. |
| 5 | Immutable history | PASS. A Store initialized from a frozen market bar edits and resets a separate forecast while all 500 source bars retain their values. |
| 6 | One canonical OHLC | PASS. All commands write one private candle atom. The Store derives metrics and retains immutable restoration snapshots. |
| 7 | Imperative API | PASS. The Store tests use `get`, `set`, and `sub`. |
| 8 | Store isolation | PASS. Separate stores keep their own baselines, current candles, and active edit tokens. |
| 9 | Reset | PASS. Reset restores the original baseline and invalidates the active transaction. |
| 10 | Commit and Cancel | PASS. Commit keeps the last preview. Cancel restores the Begin snapshot, including earlier committed edits. |
| 11 | Stale events | PASS. Delayed Update, Commit, and Cancel leave newer values intact after field edit, Reset, and cancellation. |
| 12 | Vitest setup | PASS. Vitest 4.1.12 runs with Node, pnpm 12.10.1, and the existing TypeScript configuration. Both test scripts were exercised. |
| 13 | Unit and regression tests | PASS. 44 of 44 tests passed in two files. |
| 14 | Chart Foundation and `/spike` | PASS for the exercised Chrome development flows. |
| 15 | ESLint and TypeScript | PASS. Route type generation also passed. |

## Initial TASK-004 verification

- `pnpm test` passed 33 domain tests and 11 Store tests. `pnpm test:watch` passed the same suite and entered interactive watch mode. Vitest 4.1.12 uses the existing Node 26.11.1 runtime and `@types/node` 20.19.43. The lockfile adds Vitest and its dependency tree, including Vite 8.4.1. [Vitest 4 requirements](https://v4.vitest.dev/guide/)
- `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, and `git diff --check` passed.
- Chrome 158.0.8127.108 checked the main route at 1280, 390, and 320 CSS px, including the chart, labeling, controls, crosshair readout, and Reset. The development smoke also rendered `/spike` and committed an OHLC field. No console or page errors were reported in those flows. The targeted spike regression at DPR 2 passed field commits during drag, resize cancellation and teardown, and shared clipping, hit testing, and autoscale at both plot edges.
- The existing `scripts/check-viewport-races.mjs` passed all 30 reported cases across DPR 1 and 2, including queued viewport changes, route unmount, resize restoration, and the adaptive default.
- At this stage, production build and browser verification were reserved for the user's local run because of the known Turbopack internal port limitation. The new Store's integration with chart gestures and practical chart price bounds remained pending.

## REVIEW-004

**CHANGES REQUIRED.** The review covered `feat/editor-domain` at HEAD `e69597d` with the TASK-004 changes in the working tree. Independent checks confirmed safe tick arithmetic, unchanged market history, the Store transaction API, browser smoke tests for `/` and `/spike`, and all 30 viewport replay cases. All 44 original tests and static checks passed. The reported findings affected acceptance criteria 2, 4, and 13.

| Finding | Evidence |
| --- | --- |
| P2. A spread copy retained the validation marker. | With Close at 12, the assignment `{ ...valid, high: 11 }` satisfied `ForecastCandle`. The dimensions function returned an upper wick of −1, and Restore returned the unfrozen copy. |
| P3. The suite did not detect duplicate publication of equal OHLC. | The review confirmed that the Store correctly deduplicated current prices. All 44 original tests still passed when the comparison was removed in a temporary copy. |

## TASK-004-FIX-01

- **P2 passed.** Project `tsc` checked six negative cases, including spread assignment, direct mutation, and passing raw or projected OHLC to domain consumers. Without the `@ts-expect-error` directives, an isolated compile reported six expected diagnostics. The same type checks against the original model reported five unused directives, confirming that it accepted the structural copies. Runtime tests verify that the factory rejects invalid High and Low, each successful edit returns a frozen snapshot with nonnegative measurements, Restore returns the frozen baseline, and generic copies and indirect construction cannot bypass validation.
- **P3 passed.** Public Store subscriptions verify the candle, dimensions, and direction after actual edits. Repeating a field edit, previewing a zero move, and resetting an already-restored price produce no extra publications. The field commit regression verifies one final OHLC update and consistent dimensions and direction after cancellation of an active preview. In a temporary copy with the OHLC comparison removed, both new Store tests failed on extra notifications. Both passed with the original comparison restored.
- `pnpm test` passed all 55 tests, including the original 44 cases. The suite contains 42 domain tests and 13 Store tests. The market-history test initializes the Store from a frozen historical bar and confirms that all 500 source bars retain their values after edit and Reset.
- `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, and `git diff --check` passed. Chart Foundation, `/spike`, and the viewport replay script were unchanged, so the browser research from REVIEW-004 remains the latest evidence. The local production build was pending at the end of FIX-01.

## REVIEW-004-R2 and final acceptance

**APPROVED.** The targeted independent review closed P2 and P3. It confirmed all 55 automated tests, all six negative TypeScript checks, and the effectiveness of the Jotai notification regression tests. The user reported a successful local production build.

TASK-004 is complete and accepted. The next stage is **TASK-005 — Interactive Candle Editor**. Practical chart price bounds and gesture integration remain open for that stage.
