# Requirements

These requirements describe the completed proof of concept. See [Project scope](PROJECT.md) for boundaries and [Roadmap](ROADMAP.md) for delivery order.

## Functional requirements

### Chart

- Display a candlestick series from synthetic OHLCV history and a volume histogram aligned to the same timestamps.
- Support zooming and scrolling, visible time and price scales, and a crosshair.
- Label the history as synthetic. Display the instrument, timeframe, and the OHLCV of the historical bar under the crosshair. Show the latest historical bar when the crosshair leaves history.
- Keep candle price scaling independent of volume. Reserve the next minute without a candle or volume value, and provide a control that restores the initial time range and automatic price scaling.
- Highlight the reserved next minute. Distinguish a forecast outside the current viewport from OHLC prices outside the practical chart interval. Keep the confirmed candle when resetting the view.

### Pattern library

- Provide a searchable dropdown with a visual preview for every pattern.
- Include Bullish Marubozu, Bearish Marubozu, Doji, Hammer, Inverted Hammer, Shooting Star, and Spinning Top.
- Let users select a template independently of its placement. Apply uses the committed Open and supports keyboard activation.

### Candle editor

- Accept a candle pattern dragged from the panel onto the chart and snap it to the next time position after the historical series.
- Snap the drop's vertical position to the nearest 0.25 price step for Open. Accept placement inside the plot when all pattern prices are within the practical chart price range.
- Let the user move the candle along the price scale, resize its body, adjust each wick independently, and switch between bullish and bearish directions.
- Maintain alignment between the candle, its handles, and the chart scales while zooming, scrolling, or resizing the chart.

### Candle controls

- Display and edit Open, High, Low, and Close. Provide sliders for body size and both wick lengths with a zero minimum, 0.25 step, and a held range during active input. Display exact canonical dimensions when they exceed the ordinary slider range. Use the shared direction operation, including one-tick Bullish growth from Doji.
- Synchronize chart edits and panel edits in both directions. Provide a reset action that restores the candle's baseline parameters.
- Accept only finite OHLC values satisfying `Low <= min(Open, Close)` and `max(Open, Close) <= High`. Allow equal prices for Doji bodies or zero-length wicks. Give clear feedback on invalid field input and keep the last valid candle while the input is invalid.

### Probability panel

- Display fixed UP 62%, DOWN 25%, and FLAT 13% with **Illustrative demo data** and **Not a market forecast**. Validate the distribution before displaying its values.
- Keep the panel's data input independent of its source so a future source can supply the same values with minimal UI changes.

## Non-functional requirements

- Preserve historical OHLCV throughout placement, dragging, editing, direction changes, and reset. The editable candle has a separate lifecycle.
- Keep interactions responsive during chart navigation and editing. React state updates must preserve the existing chart instance and its viewport.
- Keep the chart first in the responsive layout. Place the tools beside the chart on desktop and below it on narrow screens. Verify that vertical scrolling and pattern placement still work at phone widths.
- Provide accessible labels for inputs, sliders, and actions. Keep search and form controls keyboard-operable, with visible focus and field validation feedback.
- Keep domain rules independently testable. Verify chart coordinates and gestures in a real browser before relying on them in the editor.
