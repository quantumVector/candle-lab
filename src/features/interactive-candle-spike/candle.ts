export type PriceField = "open" | "high" | "low" | "close";
export type Candle = Readonly<Record<PriceField, number>>;
export type DragTarget = PriceField | "body";

export const PRICE_STEP = 0.25;
export const PRICE_FIELDS: readonly PriceField[] = ["open", "high", "low", "close"];

function snapPrice(value: number): number {
  return Math.round(value / PRICE_STEP) * PRICE_STEP;
}

function validate(candle: Candle): Candle | null {
  const { open, high, low, close } = candle;
  if (
    !PRICE_FIELDS.every((field) => Number.isSafeInteger(candle[field] / PRICE_STEP)) ||
    high < Math.max(open, close) ||
    low > Math.min(open, close)
  ) {
    return null;
  }
  return candle;
}

export function editPrice(candle: Candle, field: PriceField, value: number): Candle | null {
  return validate({ ...candle, [field]: snapPrice(value) });
}

export function dragCandle(start: Candle, target: DragTarget, delta: number): Candle | null {
  const offset = snapPrice(delta);
  const { open, high, low, close } = start;

  if (!Number.isFinite(offset)) return null;

  switch (target) {
    case "body":
      return validate({
        open: open + offset,
        high: high + offset,
        low: low + offset,
        close: close + offset,
      });
    case "high":
      return editPrice(start, target, Math.max(high + offset, open, close));
    case "low":
      return editPrice(start, target, Math.min(low + offset, open, close));
    case "open":
    case "close":
      return editPrice(start, target, Math.max(low, Math.min(high, start[target] + offset)));
  }
}

export function candleDirection({ open, close }: Candle): "Bullish" | "Bearish" | "Doji" {
  if (close === open) return "Doji";
  return close > open ? "Bullish" : "Bearish";
}
