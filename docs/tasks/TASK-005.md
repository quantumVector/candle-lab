# TASK-005 Interactive Candle Editor

## Goal and scope

The main route presents an editable forecast one minute beyond the latest synthetic bar. The chart supports body movement and four independent OHLC handles. The panel commits four prices, shows five derived characteristics, and resets the candle. The isolated `/spike` route remains available. Pattern selection, probability displays, and the full dashboard are outside this stage.

The work started with a clean tree on `feat/interactive-candle-editor` at `da8e935`, after the accepted Chart Foundation and editor domain stages.

## Initial candle and integration

`MarketChart` creates one vanilla Jotai Store with the latest historical Close as Open. The baseline High is Open plus eight ticks, Low is Open minus four ticks, and Close is Open plus four ticks. One tick is 0.25. This starts with a Bullish candle and a distinct body and both wicks. Reset candle restores that baseline.

The chart and the panel share this Store. The forecast timestamp is the latest historical time plus 60 seconds and uses the existing whitespace slot in the candle series. History and volume are loaded once. Both historical series return no OHLC or volume value at the forecast index.

The top-layer Series Primitive subscribes to canonical OHLC and requests a redraw during attachment and on changes. It projects the timestamp and all four prices through the chart scales. A shared CSS-pixel footprint determines horizontal visibility for painting, hit testing, and autoscale. The renderer uses the canvas library's DPR-aware media coordinates. The outlined body, direction colors, and O/H/L/C handles distinguish the forecast from history. A minimum-height body shows Doji. Zero-length wicks omit their vertical stroke, and crowded wick handles separate horizontally so all four remain individually addressable.

## Gesture and field lifecycle

- A primary pointer on a body or handle starts a Store transaction and captures the pointer. The controller stores the token, pointer identity, geometry, and starting price or handle offset.
- Pointer moves translate browser coordinates to an absolute field price or a move delta from the initial pointer position. The Store applies each Update to its Begin snapshot using the TASK-004 domain. An invalid Update preserves the last valid preview. The controller handles movement as events arrive and the chart coalesces canvas redraws.
- Pointer up applies the final position when the geometry matches, then commits the preview. Capture keeps release outside the plot in the same transaction. Pointer cancellation, capture loss, Escape, window blur, geometry changes, Reset view, and unmount cancel through the Store. Host dimensions, plot origin and size, both ends of the price transform, time offset, and bar spacing are compared against Begin before each Update and release. Chart layout and host resize also check the active gesture.
- Fields keep text drafts and commit with Enter or blur. Escape discards the draft. An invalid input displays feedback and returns to the canonical price. A field write during drag supersedes the token and applies the edit to the Begin snapshot in a single Store write. Reset candle invalidates the token and restores the baseline. The read-only `activeEditTokenAtom` lets the controller release capture and restore the price mode even when a superseding command publishes no OHLC change.
- Reset view cancels an active preview, restores the adaptive time range, and enables price autoscale. Previously committed OHLC stays in the Store. Cleanup removes listeners, subscriptions, observers, and the primitive before disposing of the chart. Queued layout checks are guarded by the gesture they observed.

## Navigation, visibility, and chart price range

The pointer controller keeps the configured chart navigation options. For an active gesture, it consumes the compatible mouse or touch start and the wheel events that would compete with the edit. Idle navigation stays on the Chart Foundation paths for pan, zoom, pinch, manual price scaling, and page scroll. A drag temporarily freezes price autoscale. Commit and Cancel restore the prior automatic or manual mode.

The default time range reserves enough room for the entire 31 CSS-pixel reach of the handles. Ordinary navigation can clip the forecast. An intersection with the horizontal plot contributes the full High–Low range to autoscale, even when only a handle intersects. Once the forecast is fully horizontally clipped, painting, hit testing, and its autoscale contribution stop. The canvas clips in both dimensions. With a manual price range, only the parts rendered within the pane can receive hits.

The main route supports a normal chart scale with forecast prices in the inclusive interval −1,000,000 to +1,000,000. This is a chart policy for coordinate projection and price labels. Outside the interval, the Store still accepts domain-valid OHLC, the panel shows a visibility message, and the primitive stays out of rendering, hit testing, and autoscale until all four prices return to range. The full safe tick domain remains available through the fields. At broad manual or automatic ranges, a quarter tick may be finer than one screen pixel. Use the fields for exact tick changes at that zoom.

## Browser verification

Install project dependencies and Chromium with the repository's pnpm version.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:e2e
```

On Linux images that need system browser dependencies, use `pnpm exec playwright install --with-deps chromium`. The suite starts the Next.js development server on `127.0.0.1:3127` or reuses it locally. To run against an explicitly started development server, use the following in two terminals.

```sh
pnpm run dev --hostname 127.0.0.1 --port 3127
CANDLELAB_BASE_URL=http://127.0.0.1:3127 pnpm test:e2e
```

Set `PLAYWRIGHT_BROWSERS_PATH` consistently for installation and execution when using a non-default browser cache. `CANDLELAB_CHROME_PATH` can point to an installed Chrome binary. The test-only browser probe observes the real chart's public series and scale APIs from the development bundle. It uses real input events and canvas pixels for interaction and drawing assertions. No test API ships on the application route.

For the existing viewport regression, start the development server on port 3127 and point `CANDLELAB_PLAYWRIGHT_PATH` at a resolvable Playwright module when needed.

```sh
CANDLELAB_PLAYWRIGHT_PATH="$(pnpm exec node -p 'require("node:module").createRequire(require.resolve("@playwright/test")).resolve("playwright")')" node scripts/check-viewport-races.mjs
```

## Acceptance results

The table records the initial implementation checks. REVIEW-005 subsequently found a P2 in criterion 10, as recorded below.

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Forecast in the next minute on `/` | PASS. The chart rounds the slot coordinate back to 17:50 UTC, one minute and one bar spacing after history. |
| 2 | History and volume preserved | PASS. Matched all 500 values in both series against the fixture, then compared them again after drag, field edit, and reset. |
| 3 | Distinct forecast rendering | PASS. Canvas samples verify the outlined forecast's labeled markers and direction colors. |
| 4 | Whole-candle movement | PASS. The same delta changes all four prices and preserves the time coordinate and all candle lengths. |
| 5 | Independent OHLC handles | PASS. Each handle changes just its own price. |
| 6 | Domain-mediated edits | PASS. Both UI paths send TASK-004 edits to the Store. |
| 7 | OHLC invariants and 0.25 ticks | PASS. Field and pointer checks preserve bounds and verify snapping. Domain tests cover validated ticks and overflow. |
| 8 | Bullish, Bearish, Doji, zero wicks | PASS. Verified all three colors, four distinct handles on a flat candle, zero dimensions, and a drag from a coincident wick. |
| 9 | Shared Store | PASS. One Store is passed to the chart and the React Provider. |
| 10 | Panel and chart synchronization | PASS. Browser checks observe live field updates from the chart and new canvas pixels after a field commit. |
| 11 | Invalid input preserves OHLC | PASS. Empty and out-of-order input report validation errors and restore the canonical text. An invalid drag keeps the last valid preview. |
| 12 | Commit and Cancel | PASS. Includes release outside the plot, Escape, native capture release, and emulated touch cancellation. |
| 13 | Stale events | PASS. Delayed pointer moves and release after field, reset, or cancellation leave the newer state intact. |
| 14 | Resize and changed scale geometry | PASS. Tested viewport shrink and price mapping changes while the pointer was captured. Both rolled back. |
| 15 | Separate Reset candle and Reset view | PASS. Reset candle restores baseline OHLC. Reset view restores the default range and autoscale while preserving a committed edit. |
| 16 | Navigation and price-mode restoration | PASS. Mouse zoom, pan, manual axis gestures, touch pan, pinch, and page scrolling passed on both DPRs. |
| 17 | Aligned rendering, hit testing, and autoscale | PASS. A clipped right-edge handle still paints, accepts an inside hit, and contributes to autoscale. A fully clipped forecast stops all three. |
| 18 | Supported viewport widths and DPR | PASS. Full forecast fits at 320, 390, 768, 1280, and 1440 CSS px with real 1× and 2× canvas backing sizes. |
| 19 | Stable chart and cleanup | PASS. Chart canvas identity survives edits. Route unmount releases capture, cancels the preview, and disposes the chart. The viewport replay verifies old queued frames are released. |
| 20 | `/spike` works | PASS. Browser navigation renders the experimental editor and its Close field commits a Doji. |
| 21 | Existing Vitest tests | PASS. All 55 TASK-004 cases are preserved. |
| 22 | Playwright tests | PASS. All 16 scenarios pass at both DPRs. |
| 23 | Viewport regressions | PASS. All 30 existing replay cases pass across DPR 1 and 2. |
| 24 | Static checks | PASS. ESLint, route type generation, TypeScript, and whitespace checks. |
| 25 | Documentation | PASS. This record, Architecture, Decisions, Roadmap, and Status describe the integration and evidence. |

## Verification and limitations

- `pnpm test` passed 59 tests across three files. The suite contains 42 forecast domain tests, 14 Store tests, and three chart-price policy tests. The new Store case checks token revocation when field and reset commands leave canonical OHLC equal.
- `pnpm test:e2e` passed 32 runs with Playwright 1.65.2 and Chromium 159.0.8154.6 on macOS. Fifteen scenarios per DPR use desktop input and public chart observations. One per DPR uses touch emulation for edits, cancellation, pan, pinch, and page scroll. Browser console errors and uncaught page errors fail the suite.
- `scripts/check-viewport-races.mjs` passed all 30 cases in installed Chrome. The original unmount assertion counted a frame belonging to the incoming `/spike` chart. A browser probe traced the frame to that chart's ResizeObserver at both DPRs. The replay now checks that frames held before navigation were cancelled, and still checks for obsolete range writes after resuming the queue. The viewport algorithm and the spike source are unchanged.
- `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, and `git diff --check` passed.
- The optional `pnpm peers check` reports the existing ESLint 10 peer ranges declared by `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react`. The lint command passed.
- Browser evidence is from Chromium on macOS, including emulated touch. Physical touch, pen, other browser engines, and different pane layouts remain unverified. The initial run deferred production build verification to the user's local environment because of the known Turbopack internal port restriction.

## REVIEW-005

**CHANGES REQUIRED.** The independent review confirmed 24 of 25 criteria at HEAD `da8e935` with the TASK-005 working tree. All 59 Vitest tests, 32 Playwright runs, and 30 viewport replay cases passed. Criterion 10 remained open because a focused field draft outlived a successful chart Commit at both DPRs.

The review entered Open `128.25` without committing it, then moved the candle up by `1.00`. The Store committed `128.50 / 130.50 / 127.50 / 129.50`, but the field still displayed `128.25`. Tab triggered blur and saved that draft over the newer Open. The input stored only the draft text and treated any pending text as current when blur fired.

## TASK-005-FIX-01

The Store exposes a read-only `committedRevisionAtom` because the same canonical OHLC atom supplies both preview and committed values. The revision is local to the Store. It advances within the same write as a changed chart Commit or a field commit that changes the restored OHLC. Reset candle always advances it, including when prices already equal the baseline. Update, Cancel, a Commit whose prices equal Begin, and a rejected field edit preserve the revision. Draft metadata adds no additional OHLC snapshot.

Each input stamps its text with the current revision. It renders canonical prices when its stamp expires and reads the live revision again before any blur write, including blur triggered by Enter. This protects the Store before React renders the new prices. The input stays mounted and can accept new text immediately. Enter or blur during capture can still supersede the chart preview and validate against the Begin snapshot in one write. The owning chart gesture handles Escape first and preserves the focused field draft. Outside a chart gesture, Escape discards the field draft.

Reset candle invalidates prior drafts even at the baseline. Reset view follows the chart cancellation path, so it preserves committed prices. The Store continues to reject obsolete pointer tokens.

### Targeted browser scenarios

| Sequence | DPR 1 and 2 |
| --- | --- |
| Draft, move body, Commit, then Tab | PASS. Open stays at `128.50` in the field and Store. |
| Draft, drag High, Commit, then Enter | PASS. High commits and Open stays at `127.50`. |
| Draft, active drag, Enter, then delayed pointer up | PASS. The field value is valid against Begin and below the preview's Low. The field wins and the preview rolls back. |
| Draft, active drag, Tab blur, then delayed pointer up | PASS. The field wins against the restored candle and the delayed release leaves it intact. |
| Draft, active drag, Escape, then save | PASS. Cancel restores OHLC and the original draft can be saved. |
| Draft, move away and back, then Commit | PASS. A gesture with the same final prices preserves the draft. |
| Draft, Reset candle at the baseline, then blur | PASS. The focused input discards the expired draft. |
| Draft, chart Commit, then new text and Enter | PASS. The focused field shows the committed chart value and accepts the new draft. |
| Blur during Commit notification | PASS. The blur handler sees old DOM text while the Store already has the new revision. The committed OHLC survives. |

The browser probe reads the canonical candle from the same Store used by the mounted chart and checks it alongside the actual input values. The same-stack test invokes a native blur as pointer capture is released during Commit notification. Two existing chart tests now wait for the queued chart paint before measuring coordinates for their next gesture after Commit or resize.

### Verification

- The isolated control run disabled both draft checks in a temporary copy. All six selected runs failed on the expected Open mismatch across both DPRs. In the original body and Tab sequence, Open reverted from `128.50` to `128.25`. With the render check restored and only the live blur check disabled, the same-stack test still reproduced the overwrite at both DPRs.
- `pnpm test` passed 62 cases, including all 59 prior cases and three Store revision cases.
- `pnpm test:e2e` passed 48 runs across DPR 1 and 2, including 18 focused draft runs.
- The existing viewport script passed 30 scenarios across both DPRs. ESLint, Next.js route type generation, TypeScript, and `git diff --check` passed.
- The fix verification used Chromium on macOS with mouse and emulated touch. Production verification was still pending at the time of this run.

## REVIEW-005-R2 final acceptance

- **APPROVED.** The independent review confirmed all 25 TASK-005 acceptance criteria and closed the P2 finding that a stale field draft could overwrite a chart commit.
- **PASS.** The independent review confirmed 62 Vitest tests, 48 Playwright runs, and 30 viewport regression scenarios.
- **PASS.** The user reported a successful local production build and smoke test.

TASK-005 is complete and accepted. The next stage is **TASK-006 — Pattern Library**.
