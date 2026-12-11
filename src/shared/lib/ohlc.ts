export const PRICE_STEP = 0.25;

export function snapToTicks(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const ticks = Math.round(value / PRICE_STEP);
  return Number.isSafeInteger(ticks) ? ticks : null;
}

export type Ohlc = Readonly<{
  open: number;
  high: number;
  low: number;
  close: number;
}>;
