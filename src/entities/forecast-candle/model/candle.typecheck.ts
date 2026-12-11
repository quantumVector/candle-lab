import type { Ohlc } from "../../../shared/lib/ohlc";
import {
  applyCandleEdit,
  candleDimensions,
  candleDirection,
  createForecastCandle,
  restoreForecastCandle,
  type ForecastCandle,
} from "./candle";

// Checked by the project's tsc command. This function is never executed.
export function checkForecastCandleTypes(valid: ForecastCandle) {
  // @ts-expect-error A spread copy is not a validated snapshot.
  const spread: ForecastCandle = { ...valid, high: 11 };
  void spread;

  const draft = { ...valid, low: 11 };
  const prices: Ohlc = draft;
  const checked = createForecastCandle(prices);
  if (checked) candleDimensions(checked);

  // @ts-expect-error Measurements require a validated snapshot.
  candleDimensions(draft);
  // @ts-expect-error Restore cannot promote a plain OHLC object.
  restoreForecastCandle(draft);
  // @ts-expect-error Edits start from a validated snapshot.
  applyCandleEdit(draft, { type: "move", delta: 0.25 });

  const projection: Pick<ForecastCandle, keyof ForecastCandle> = valid;
  // @ts-expect-error A structural projection loses the class's private field.
  candleDirection(projection);
  // @ts-expect-error Validated OHLC properties are readonly.
  valid.high = 11;
}
