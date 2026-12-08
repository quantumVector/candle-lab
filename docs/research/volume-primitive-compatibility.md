# TASK-003 volume and forecast primitive compatibility

## Setup

Tested on macOS with Chrome 158.0.8127.108, Lightweight Charts 5.3.0, and the available Playwright runtime. The browser ran with forced DPR 1 and DPR 2. The development probe instrumented served JavaScript in the browser session to expose the chart APIs, observe renderer calls, and temporarily attach the existing spike `ForecastPrimitive` to the main candle series. The probe supplied the reserved minute and fixed OHLC of 147, 190, 60, and 151. The main route and the spike source contain no probe code.

Both chart series were in the same pane. The candle used the right price scale, and volume used an overlay scale in the bottom band. The historical series held 500 OHLC and 500 volume records. A time-only item on the candle series reserved the next minute at logical index 500.

## Browser results

| Check | Result | Observation |
| --- | --- | --- |
| Alignment and whitespace | PASS | The 500 time and value pairs matched the fixture. The forecast coordinate was one bar spacing beyond the last historical candle. Converting it back returned Unix time `1767635400`. Both calls to `dataByIndex(500)` returned null. |
| Independent scales | PASS | The initial price range was 126.50–139.25, with the same range when volume was temporarily removed. The visible primitive expanded the price range to 60–190. The volume scale stayed at 0–1700 at the same viewport. |
| Plot bounds and coordinates | PASS | The chart reported one pane. The initial plot was 958 × 524 CSS pixels at a viewport of 1100 × 850. The renderer used the next-minute X coordinate and candle-scale Y coordinates. Time and price round-tripped during wheel zoom, plot drag, and resize. The volume baseline stayed in the lower band. |
| Partial drawing and hit testing | PASS | At 29 CSS pixels past either pane edge, the intersecting handle produced visible pixels inside the pane, received an interior hit, and kept the price range at 60–190. The same hit test rejected points outside the pane. |
| Full clipping and autoscale | PASS | At 33 CSS pixels past either edge, the renderer omitted the forecast, hit testing returned null, and the visible range returned to the history range for that viewport. |
| DPR 1 and 2 | PASS | The same edge cases passed at bar spacings of 1, 12, and 48 CSS pixels at both DPRs. The initial 958 CSS-pixel canvas measured 958 and 1916 backing pixels, respectively. After resizing the viewport to 900 × 700 the plot was 758 CSS pixels wide, with 758 and 1516 backing pixels. |
| Cleanup | PASS | Detached the probe and restored the original fixtures through the series APIs. The main chart retained one active crosshair subscription after Strict Mode replay and return from `/spike`. Earlier subscriptions were removed and chart resize observers disconnected. |

## Reproduce the probe

1. Start the Next.js development server and open `/` in Chrome. Run the probe at forced DPR 1 and 2 with a 1100 × 850 viewport. Read both series and the next-minute coordinate via the public chart APIs. Compare the candle price range with volume present and temporarily cleared.
2. Temporarily attach the spike primitive to the candle series. Supply the latest historical timestamp plus 60 seconds and the fixed OHLC above. Call the attachment's `requestUpdate()`. Record the painted coordinates, both scale ranges, and the CSS and backing dimensions. Wheel zoom, drag the plot, and resize to 900 × 700. Compare the renderer with `timeToCoordinate()` and `priceToCoordinate()`.
3. In the isolated browser session, append 650 paired test bars to the series after the reserved minute. This gives the probe room to reach both edges under the native scroll limits. Keep the reserved minute whitespace on the candle series and absent from the volume series. At each tested bar spacing, position the forecast centre 29 and 33 CSS pixels outside each edge via `scrollToPosition()`. Wait for a frame after changing the spacing and before measuring. Read the price range, sample the intersecting handle pixels, and test both an interior point at handle height and a point outside the plot.
4. Detach the primitive, restore the original series data, and reset the viewport. Confirm that the main chart returns to its historical price range and the next minute still round-trips without series values.

## Findings for editor integration

- When attaching to an already painted chart, the installed version registered the primitive but left the last price range and canvas in place until an invalidation. Calling the attachment's `requestUpdate()` rendered the primitive and updated autoscale on the next paint. Call it during attachment if the editor must display immediately.
- The 31 CSS-pixel horizontal reach comes from the spike's current handle geometry. Keep drawing, hit testing, and autoscale on the same footprint as that geometry changes. The experiment covers one pane and a hidden left axis.
- REVIEW-002-R2 reproduced right-axis growth with extreme price labels in the spike. TASK-003 used ordinary test prices. Combined extreme-label behavior, other browser engines, and physical input devices remain **NOT VERIFIED**.

## TASK-003-FIX-01 default viewport

REVIEW-003 found that a gutter of six logical bars still let the spike handle clip at 320 and 390 CSS px, despite the earlier compatibility checks. The implementation now derives the default logical range from the actual pane width. The installed `rightOffsetPixels` option can set a pixel offset and also changes how the library carries offsets through zoom. The fix applies the pixel budget only to the default range via `setVisibleLogicalRange()`, so custom navigation retains its existing behavior.

The fix probe checked the horizontal bounds of the body and wick strokes, connectors, and all four marker disks. At 320 CSS px the right edge of Close moved from 14.31 px outside the pane to 11.05 px inside it. The other tested widths through 1440 CSS px also passed after initial load, Reset view, and resize in both directions at DPR 1 and 2. Native pan could still take the entire primitive out of view. At 29 and 33 CSS px outside either edge, the repeated volume compatibility probe confirmed the partial and fully clipped cases, respectively. See the [measurement matrix](../tasks/TASK-003.md#browser-evidence).
