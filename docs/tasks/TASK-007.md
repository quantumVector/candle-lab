# TASK-007 Dashboard UI and Candle Controls

## TASK-007-A design proposal

Prepared December 11, 2026 on `feat/dashboard-ui`. The user approved the design and authorized implementation. The screenshots and interactive design preview accompany the TASK-007-A handoff.

### Current dashboard

The primary flow starts by inspecting synthetic minute bars and volume, then moves to the reserved next minute. A user can shape the forecast on the chart or submit exact OHLC values. A second flow starts in the Pattern Library, selects a template, places it with Apply or drag and drop, then refines it. Reset view recovers the starting viewport and autoscale. Reset candle restores the editor baseline.

| Viewport | Chart top | Editor heading top | Page height |
| --- | ---: | ---: | ---: |
| 320 × 720 | 244 px | 812 px | 1119 px |
| 390 × 844 | 244 px | 893 px | 1200 px |
| 768 × 1024 | 246 px | 976 px | 1175 px |
| 1280 × 900 | 246 px | 895 px | 1094 px |
| 1440 × 900 | 246 px | 895 px | 1094 px |

The chart has a clear price scale, volume series, and editable outline. The Pattern Library sits in a wide strip above it. At 390 px the open pattern list covers the upper chart, and the OHLC editor starts below the initial viewport. At desktop widths, the distance between the chart and the editor makes it difficult to compare a price edit with the canvas. The current readout gives direction and dimensions as text. The chart and OHLC fields provide the available shape controls.

### Recommended layout

- Start with a compact CandleLab header and a visible **Synthetic market data** label. Keep **Demo Index**, **1m**, and **Reset view** in the chart header with the historical OHLCV values on a separate line. Preserve the full field names and align the numbers below their labels. Keep Volume, Forecast slot, and Time in UTC close to the plot. Place chart attribution in the page footer.
- Use one stable grid at desktop widths. The chart takes the flexible column. A 296–344 px right column stacks **Pattern Library**, **Candle Editor**, and **Probabilities**. Allow the search overlay to extend vertically over the tool column. Keep the selected drag target adjacent to Apply pattern. Give Apply the strongest action treatment.
- Stack the chart, Pattern Library, Candle Editor, and Probabilities below a proposed 992 px breakpoint. Use 10 px horizontal gutters on narrow phones, a compact plot of approximately 300–360 px, and a one-line five-column OHLCV readout. Keep the pattern picker directly below the chart. The picker opens toward the tools area, and Apply stays available below the plot. Drag uses the visible plot and existing cancellation rules. Use one page scroll with no sticky overlay. Review the final target sizes and the selected-pattern layout using the longest names at 320 px.
- In the editor, put **Reset candle** in the header, current direction and **Toggle direction** in one row, and Open/High and Low/Close in a two-column grid. Keep Body size, Upper wick length, and Lower wick length in separate slider rows with visible values in price units. Place Full range below them as a derived readout. Keep short validation feedback next to the affected field.
- Give probabilities a low-emphasis panel with a horizontal proportional distribution bar and explicit UP, DOWN, and FLAT labels and percentages. Show **Illustrative demo data** above the bar and **Not a market forecast** below the labels. The fixed values are 62%, 25%, and 13% respectively.

### Visual system and states

| Role | Proposal |
| --- | --- |
| Surfaces | Background `#0B1119`, tool panels `#111B28`, plot `#0E1723`, input surface `#0C1520`. Use flat 8 px panel corners, 5 px control corners, 1 px panel lines `#273649`, and chart grid `#1D2A3A`. |
| Text | Geist for interface text. Geist Mono with tabular digits for OHLCV, OHLC, price units, and percentages. Use 19–23 px for the instrument, 15–16 px for tool headings, 12–14 px for controls and values, and 11–12 px for secondary metadata. Use 16 px editable input text on phones. Foreground `#EDF3FA`, secondary text `#A6B6C9`. |
| Spacing and targets | Use a 4 px base with 8, 12, 16, and 24 px groups. Desktop controls start around 34 px high. Aim for 44 px effective mobile targets for buttons, fields, and slider rows without overlapping adjacent controls. |
| Direction | Bullish `#44C9A3`, Bearish `#F47C8B`, Doji `#B4A4F3`. Pair tones with the current direction label and an up arrow, down arrow, or dash. Keep the shape preview and OHLC handle letters readable at rest. |
| Ready and hover | Controls have a visible `#586E88` border. Hover raises the neutral fill to `#212F41`. Apply uses soft blue `#A2D2FF` with dark text. The selected pattern uses a dashed grip container. |
| Focus and active | Use an external 2 px `#93CEFF` focus ring with separation from the border. Pressed secondary controls use `#2C4158`. Pattern drag retains its ghost and canvas target outline. |
| Disabled and invalid | Use a muted surface and label for unavailable controls. Use `#F47C8B`, `aria-invalid`, and nearby explanatory text for rejected input. Keep a visible keyboard focus indicator during validation. |

Use the existing reserved forecast timestamp to draw a faint cool-blue band and dashed guide. Pair them with an outlined candle, labeled O/H/L/C handles, and the **Forecast slot** legend. Keep the highlight behind the candles and handle geometry. For a fully offscreen forecast, show **Forecast outside this view. Use Reset view.** adjacent to the plot and retain the user's viewport. When any price exceeds the practical chart interval, show **Forecast outside the chart price range (±1,000,000). Edit prices to show it.** Keep the slot marker visible when its time is in view and the OHLC values available in the editor. This message takes precedence when both conditions apply. A partially visible candle follows the existing clipping behavior.

### Proposed implementation boundaries

| Area | Change after approval |
| --- | --- |
| `app/page.tsx` and dashboard composition | Compact header and responsive layout with a single chart host and one DOM order. Supply the probability panel from route composition. |
| `widgets/market-chart` | Group instrument, historical readout, Reset view, plot legend, and visibility status. Expose a small derived visibility result from the chart boundary using existing time, price, and plot geometry. Keep mount dependencies and viewport queue independent of CSS and visual status updates. |
| `features/pattern-library` | Style the existing seven-pattern picker for the rail and stacked layouts. Keep Apply, drop, keyboard search, and touch interaction on the existing lifecycle. |
| `features/candle-editor` | Reuse the OHLC inputs and Store Provider. Add three native range controls and one direction button. Read direction and sizes from the existing derived atoms and route edits through `editCandleAtom`. Use existing operation validation and draft revisions. |
| `features/candle-editor/chart` | Apply the visual palette and paint the slot guide from the existing horizontal position. Keep pointer capture, hit targets, clipping, and autoscale tied to the forecast geometry. |
| Probability panel and demo source | Pass a read-only `{ up, down, flat }` distribution in percentage points into a presentational panel outside the editor state. Validate finite, nonnegative values that sum to 100 within a small tolerance. Use a readable unavailable state for invalid data and keep the demo labels visible. |

The proposed normal slider range is 0.00–8.00 price units with a 0.25 step. The current templates top out at 2.00 per dimension, so this leaves room for larger edits. For a valid size above 8.00, show its exact value and extend that slider's ceiling to the next inclusive 4.00-unit boundary, capped by the safe tick limit. Hold the ceiling throughout an active pointer or keyboard interaction so reduction can continue without moving the scale. An external change that exceeds the held ceiling ends that interaction before rebasing its range. Range recomputation never writes OHLC. The existing domain validation handles price or span overflow on attempted edits. Verify native range behavior near the domain limits in TASK-007-B.

Resizes and direction changes use the existing Store field-command path. A command issued during a chart gesture takes effect against the Begin snapshot, revokes the token, and follows the existing revision rules. A direction click with a pending price draft must supersede it through the existing draft invalidation contract. Verify event ordering with pointer activation, accessible keyboard interaction, and late pointer events. The design shows the derived direction throughout, including Doji. The existing toggle grows a one-tick Bullish body from Doji and preserves both wick lengths. A non-Doji toggle swaps Open and Close and keeps High and Low fixed.

### Design verification and handoff

- Chromium 158.0.8127.108 rendered the existing dashboard in development at 320, 390, 768, 1280, and 1440 CSS px. The 320 and 390 checks used emulated touch. All widths fit horizontally. The picker showed seven patterns, Hammer applied with the expected OHLC, and Reset candle returned the baseline. Reset view ran on every width. The smoke check reported no browser console or page errors. Current screenshots capture baseline, the open mobile picker, and applied Hammer on desktop.
- The separate design preview uses the existing synthetic fixture and displays one proposed composition with responsive reflow. Chromium checked its layout at 320, 390, 768, 1024, 1280, and 1440 CSS px. Desktop preview checks exercised slider keyboard input, Doji and Toggle direction, pattern selection and Apply, the out-of-range state, Reset candle, and the hidden-slot state with Reset view. In the preview screenshots Hammer is selected and the editable candle is at baseline.
- The approved regression suites remain recorded in [Status](../STATUS.md). Application-level component integration, keyboard focus order, touch, viewport races, and all TASK-007-B acceptance criteria remain pending implementation and verification.
- The user approved the layout, hierarchy, and visual treatment before TASK-007-B.

## TASK-007-B implementation

### Dashboard composition

The App Router page supplies the CandleLab header, synthetic-data label, chart attribution, and a server-rendered Probability Panel. The `MarketChart` Client Component places the instrument, OHLCV readout, reset, plot, legend, and visibility status in the chart column. The tool column contains Pattern Library, Candle Editor, and Probabilities. At widths below 992 CSS px, the columns stack in the same DOM order. The searchable list always opens below the search control. The selected card and Apply share one row. Apply is disabled until a pattern is selected.

The chart host mounts once for the lifetime of its editor Store. CSS changes the host dimensions, and Lightweight Charts observes the real plot width in each layout. The default still fits the forecast's 31 px reach on both sides and uses the existing adaptive range queue. Plot, price-scale, and logical-range behavior use the existing chart adapter. The primitive paints a faint forecast slot band below the data and the editable outline and handles above it. Its visibility result tracks paint geometry and drives an accessible status next to the chart. Prices outside ±1,000,000 take precedence over a forecast outside the viewport. A partially intersecting forecast retains normal clipping behavior. Both messages leave the current viewport and OHLC available.

Pattern Apply and drop use the established Store command and drag lifecycle. The bottom library works in the same page scroll as the chart. Drop rechecks the current client rectangle and Y-to-price mapping at release. Scrolling during a drag cancels the pending placement and releases capture. Ordinary vertical gestures outside the active drag scroll the page.

### Sizing and direction

- The editor shows Open, High, Low, and Close, the derived direction with a symbol, three accessible sliders with exact numeric values, and the full High–Low range. Native keyboard input offers quarter-point steps. Body size applies `resize-body`, and the wick controls apply `resize-upper-wick` or `resize-lower-wick`. Each field command validates and publishes through the existing Store. When a chart preview is active, the command uses its Begin snapshot, invalidates the token, and lets the chart release capture before delayed events can run.
- Each slider uses 0.00–8.00 by default. Above 8.00, round the inclusive ceiling up to a 4.00 boundary and cap it at the safe tick limit. Hold the ceiling for a pointer press or a keyboard key sequence, then recompute it from the displayed size. The local interaction state holds a ceiling and the observed committed revision. An external revision supersedes subsequent events in that sequence. An external size beyond the held range invalidates the interaction and displays a ceiling that contains the new value. Range changes alone perform no Store write.
- Chromium rounds long native range values above the precision needed for quarter-point prices. If an expanded ceiling exceeds 1,000,000,000,000 price units, a native track represents 10,000 normalized positions. Pointer input maps each position to the nearest safe tick with integer arithmetic. The visible value and accessible value and maximum retain the exact price dimensions. Arrow keys apply an exact tick, Page Up and Page Down apply ten ticks, and Home and End select the endpoints. At such spans a normal pointer movement can cover many ticks. Use the OHLC fields or keyboard for precise edits.
- Toggle direction applies the accepted domain operation. Bullish and Bearish swap Open and Close and preserve High and Low. Doji grows a one-tick Bullish body and preserves both wicks. Pointer activation submits the toggle before an open field draft can blur. The Store revision protects draft refresh and late blur. The current direction always reflects canonical OHLC. Rejected size or direction commands display inline feedback.
- Reset view cancels pending chart or pattern gestures, restores the adaptive range and price autoscale, and preserves committed OHLC. Reset candle returns to the original baseline and expires obsolete drafts and transactions.

### Probability contract

`ProbabilityDistribution` is a read-only `{ up, down, flat }` object in percentage points. The App Router page imports the immutable demo fixture and passes it to the presentational panel as a prop. The validator requires finite nonnegative entries and a sum within `1e-8` percentage points of 100. The chart and editor Store have no dependency on the fixture or panel. The panel renders a proportional strip, explicit labels and percentages, and both demo messages. An invalid distribution displays an unavailable message with both demo labels.

### Acceptance results

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Approved Dashboard design | PASS. Desktop and mobile screenshots show the approved layout, typography, panel hierarchy, and color and status treatment. |
| 2 | Chart is primary | PASS. The desktop uses a flexible plot column and a 296–344 px rail. The chart comes first on mobile. |
| 3 | Seven patterns available | PASS. Catalog previews, searchable options, keyboard selection, Apply, and drop verified. |
| 4 | Body slider | PASS. Browser checks cover a quarter tick, zero, and resizing after Apply. |
| 5 | Upper wick slider | PASS. Browser checks cover separate High changes, chart synchronization, and extended values. |
| 6 | Lower wick slider | PASS. Browser checks cover independent Low changes and zero. |
| 7 | Quarter-point step | PASS. All sliders expose step 0.25. Browser keyboard input includes the safe tick limit. |
| 8 | Safe slider ranges | PASS in REVIEW-007-R3. The trusted native input and recovery scenarios after tab blur pass at DPR 1 and 2. |
| 9 | Toggle direction | PASS. Both directions preserve the High and Low bounds. |
| 10 | Doji | PASS. Zero body and wick lengths display correctly. Toggle from Doji grows one tick and preserves the wicks. Rejected overflow retains Doji. |
| 11 | One Store | PASS. All editor entry points use the same Store and existing commands. |
| 12 | Synchronized plot, fields, and sliders | PASS. Browser assertions cover Store values, OHLC fields, native range values, and forecast pixels. |
| 13 | Stale drafts and transactions | PASS. Regressions cover Toggle with a pending draft, slider during chart capture, late pointer events, reset during slider input, and all prior draft cases. |
| 14 | Probabilities display UP, DOWN, and FLAT | PASS. Browser verifies 62%, 25%, and 13%. |
| 15 | Demo labels visible | PASS. Both exact labels are visible at all supported widths. |
| 16 | Independent probability source | PASS. The typed fixture and presentational panel are separate. The browser verifies that edits and pattern changes preserve the distribution. |
| 17 | Reset candle | PASS. Baseline restoration, expired drafts, and late pointer events are covered. |
| 18 | Reset view | PASS. Committed prices stay in place when the viewport and autoscale reset. |
| 19 | History and volumes preserved | PASS. The 500 candle and volume values, independent volume scale, and empty slot data were checked. |
| 20 | Chart identity and viewport | PASS. Resize and editor actions preserve chart identity. All 30 viewport replays pass, including wide-range restoration and queued writes. |
| 21 | Responsive layout | PASS in REVIEW-007-R2. Chromium text geometry confirmed the full signed OHLC values at 320, 390, 768, 1280, and 1440 CSS px. |
| 22 | Keyboard access | PASS. Focus, picker and Apply, OHLC inputs, sliders, Toggle direction, and Reset verified. |
| 23 | Automated regression suites | PASS in REVIEW-007-R3. 97 Vitest tests, 108 Playwright runs, and 30 viewport scenarios. |
| 24 | Static checks | PASS. ESLint, Next.js route type generation, TypeScript, and whitespace checks. |
| 25 | Documentation | PASS in REVIEW-007-R3. This record includes the review findings, fixes, regression evidence, and final acceptance. |

### Verification and limits

Use the [existing browser and viewport commands](TASK-005.md#browser-verification). The browser suite ran with Chromium 158.0.8127.108 on macOS at DPR 1 and 2. All 76 prior runs remain in the suite. The updated assertions use the approved colors, the current accessible editor title, and the actual scrolled position of the mobile pattern source. The viewport replay retains all 30 scenarios. Its clipped-range expectation uses the actual plot width. The 320 px layout now clips the wide range to [61, 504] and restores [−18, 504] on widening.

| Viewport width | Plot width | Tool placement |
| ---: | ---: | --- |
| 320 px | 222 px | Below the plot |
| 390 px | 292 px | Below the plot |
| 768 px | 642 px | Below the plot |
| 1280 px | 834 px | Beside the plot |
| 1440 px | 958 px | Beside the plot |

The direct browser check exercised `/` at all five required widths and opened `/spike` to commit an OHLC edit. No console or page errors were reported. The final screenshots show the baseline with Hammer selected, the initial desktop state, and the mobile search results. The design uses the same bundled Geist fonts on supported widths. Browser evidence covers Chromium and emulated touch. Physical touch, pen, and other browser engines were outside this verification. The production build was pending at this stage.

This verification preceded REVIEW-007.

## REVIEW-007

**CHANGES REQUIRED.** The independent review confirmed 22 of 25 criteria on `feat/dashboard-ui` at HEAD `cc9ebf55206c85745960049e1d82bb75b3c87173` with TASK-007-B in the working tree. It confirmed 97 Vitest tests, 96 Playwright runs, 30 viewport scenarios, and all static checks. Criteria 8 and 21 failed, and criterion 25 was partial because the implementation record reported both as passing.

| Criterion | Finding |
| --- | --- |
| 8, P3 | Releasing ArrowDown ended the keyboard hold even while ArrowLeft stayed pressed. At 7.75 the ceiling dropped from 12 to 8. |
| 8, P3 | External field commits while a pointer was down changed the upper wick from 15.25 to 17 and then to 1. The revision check blocked obsolete edits, but the old held ceiling of 16 returned until pointerup. |
| 21, P2 | High `2251799813685247.75` was exact in the Store but visibly clipped at 320, 390, 1280, and 1440 CSS px. It fit the wider editor at 768 px. |

## TASK-007-FIX-01

### OHLC field width

Each field requests enough width for its canonical value in Geist Mono at the input's current font size. The flex layout starts with two equal columns. When a price exceeds its column, the field can wrap onto a wider line in the same tab order. The minimum includes the characters of the full signed decimal with two fractional digits, one spare character, and room for the input padding, border, and native stepper. A reset or later shorter price restores the two-column layout. Native number editing, validation, and committed revision handling use the established field path.

### Range hold lifecycle

A keyboard hold owns a set of pressed range keys. Repeat events reuse their key entry. Releasing a key removes only that entry. Releasing the final key, leaving the input, losing window focus, or unmounting clears the keyboard hold. Repeats from an ended interaction are ignored. The existing quarter-tick behavior and projection for extreme values continue to apply.

Each active hold tracks its committed Store revision. Local slider edits update that revision while preserving the ceiling. An external revision, or a displayed size that exceeds the held ceiling, ends the hold and recomputes the maximum from the displayed dimension. Range updates perform no Store write. If the old pointer stays down, its native input remains blocked until release. A new keyboard interaction can proceed during that period, and the old pointerup only clears the old pointer tracking.

### Regression evidence

| Scenario | Fixed behavior in Chromium at DPR 1 and 2 | Isolated pre-fix control |
| --- | --- | --- |
| Readable OHLC | The rendered string fits the actual Chromium text viewport after Enter and Tab blur at all five supported widths. Positive High and signed values in all four fields were checked. Ordinary values return to two columns and the page fits horizontally. | Failed on both DPRs at 320 px. High text was about 182.4 CSS px wide with 99 px available. |
| Keyboard hold | Two overlapping keys and repeated keydown hold 12 until the last release. Input blur and window blur release the hold. New key presses remain effective. | Failed on both DPRs. Releasing ArrowDown changed the ceiling to 8 while ArrowLeft stayed down. |
| Superseded pointer | External High edits change the ceiling from 16 to 20 to 8 before pointerup. Delayed movement and release preserve the committed candle and revision. A new keyboard hold survives release of the old pointer. | Failed on both DPRs. The second external commit brought back the stale ceiling of 16. |

The controls ran the three regressions against an isolated copy of the pre-fix implementation. Each scenario failed on the intended assertion at both DPRs. The Playwright probe measures rendered text with a DOM Range inside the native editing viewport and observes the Store revision through the existing test-only instrumentation.

At 320 CSS px, the fixed High field gives the 182.4 px string 256 px of usable text width. The ordinary and long-price screenshots accompany the FIX-01 handoff.

### Verification

- `pnpm test` passed all 97 Vitest tests. The range formula and candle domain retain their existing coverage.
- `pnpm test:e2e` passed all 102 runs on Chromium 158.0.8127.108 at DPR 1 and 2. All 96 earlier runs passed alongside the six new runs. The dashboard and the existing `/spike` smoke flow reported no browser console or page errors.
- `scripts/check-viewport-races.mjs` passed all 30 scenarios. ESLint, Next.js route type generation, TypeScript, and whitespace checks passed.
- Physical touch, pen, and other browser engines were outside this verification. The production build was pending at this stage.

This verification preceded REVIEW-007-R2.

## REVIEW-007-R2

**CHANGES REQUIRED.** The independent review confirmed 23 of 25 criteria. It closed all three original findings from REVIEW-007. Criterion 21 passed. Criterion 8 failed on a new P2, and criterion 25 was partial because the documented protection did not cover a real tab blur. The review confirmed 97 Vitest tests, 102 Playwright runs, 30 viewport scenarios, and all static checks.

After a mouse drag was superseded by two High field commits, the upper wick was 1 with a ceiling of 8 and revision 5. Switching to another tab and returning with the mouse button held triggered four trusted native range input events. Chromium changed High from 129.50 to 134.25, the wick from 1 to 5.75, and the revision from 5 to 9 on both DPRs. Window blur cleared the pointer ID while Chromium could still deliver native input from the old drag. With no tracked pointer and no active hold, the input handler treated those events as fresh edits.

## TASK-007-FIX-02

Window blur ends the live interaction and releases the frozen ceiling immediately. The physical pointer stays tracked independently so native input from that drag remains blocked after focus returns. A matching pointerup or pointercancel clears that tracking. It cannot end a keyboard interaction. A fresh primary press on the slider can replace cancelled tracking, including a different pointer ID when the previous release occurred outside the tab. This recovery needs no timeout. The keyboard continues to use exact quarter-tick commands while old pointer input is blocked.

### Browser regressions

- The superseded drag scenario uses two real Chromium tabs and disables test focus emulation on the dashboard. It requires a trusted blur and trusted native input after refocus, then checks all four prices, the revision, the slider value, and its ceiling.
- A tab switch during a live drag releases the ceiling even before any external edit. The test then receives late native input and releases the old pointer while a new quarter-tick keyboard interaction holds its own ceiling.
- An off-tab mouse release leaves the dashboard without a matching pointer termination. The test exercises a new keyboard edit and a fresh native pointer press with a different ID. Ordinary native mouse drag is covered by the slider regressions.

The isolated pre-fix copy failed the main regression at both DPRs on the expected OHLC comparison. High became 134.25, the wick became 5.75, and the revision advanced to 9. After restoring the fix in that copy, the same test passed at both DPRs with High 129.50, wick 1, ceiling 8, and revision 5 through the trusted late input and release.

A second isolated control kept the blur protection and restored the old condition that rejected a different pointer ID. The off-tab release scenario then failed on both DPRs because the fresh touch press could not edit the wick. Both controls used temporary copies.

### Verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. All 97 Vitest tests. |
| `pnpm test:e2e` | PASS. 108 runs in Chromium 158.0.8127.108 on macOS at DPR 1 and 2. All 102 previous runs and six new runs passed. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 scenarios. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, and `git diff --check` | PASS. |

The earlier compact OHLC layout assertion now samples the four field positions in one browser layout snapshot. The production build was pending at this stage. Physical touch, pen, and other browser engines were outside this verification.

This verification preceded REVIEW-007-R3.

## REVIEW-007-R3 final acceptance

**APPROVED.** The independent review confirmed all 25 TASK-007 criteria and closed all findings from REVIEW-007 and REVIEW-007-R2. It independently confirmed 97 Vitest tests, 108 Playwright runs, and 30 viewport regression scenarios. The user reported a successful local production build and smoke check.

TASK-007 is complete and accepted. **Feature Freeze** is in effect. The agreed MVP functionality is implemented. Further changes are limited to defect fixes, testing, and release preparation.

The next stage is **TASK-008 — Integration Testing & QA**.
