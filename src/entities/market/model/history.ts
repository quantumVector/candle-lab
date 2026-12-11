import { PRICE_STEP, type Ohlc } from "../../../shared/lib/ohlc";

export { PRICE_STEP } from "../../../shared/lib/ohlc";
export const BAR_SECONDS = 60;

export type MarketBar = Ohlc & Readonly<{
  /** Unix timestamp in UTC seconds. */
  time: number;
  volume: number;
}>;

type HistoryOptions = Readonly<{
  count?: number;
  seed?: number;
  startTime?: number;
}>;

const SEED_RANGE = 2 ** 32;
const MAX_DATE_SECONDS = 8_640_000_000_000;
const REGIME_BARS = 64;
const DRIFT = [1, -1, 0] as const;

export function generateMarketHistory({
  count = 500,
  seed = 21,
  startTime = Date.UTC(2026, 0, 5, 9, 30) / 1000,
}: HistoryOptions = {}): readonly MarketBar[] {
  if (!Number.isSafeInteger(count) || count < 1 || count >= SEED_RANGE) {
    throw new RangeError("Bar count must be a positive array length.");
  }
  if (!Number.isInteger(seed) || seed < 0 || seed >= SEED_RANGE) {
    throw new RangeError("Seed must be an unsigned 32-bit integer.");
  }
  if (!Number.isSafeInteger(startTime) || startTime < -MAX_DATE_SECONDS ||
      startTime + count * BAR_SECONDS > MAX_DATE_SECONDS) {
    throw new RangeError("Start time and next slot must be valid UTC seconds.");
  }

  let randomState = seed;
  function nextInt(exclusiveMax: number): number {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return Math.floor(randomState / SEED_RANGE * exclusiveMax);
  }

  const bars: MarketBar[] = [];
  let close = 496;
  let target = close;

  for (let index = 0; index < count; index++) {
    // Drift sets the direction over a run of bars. Noise still allows pullbacks.
    target += DRIFT[Math.floor(index / REGIME_BARS) % DRIFT.length];
    const open = close;
    close = open + Math.round((target - open) / 6) + nextInt(11) - 5;
    const high = Math.max(open, close) + nextInt(5);
    const low = Math.min(open, close) - nextInt(5);
    const volume = 120 + nextInt(680) + Math.abs(close - open) * 100 + nextInt(8) ** 3;

    bars.push(Object.freeze({
      time: startTime + index * BAR_SECONDS,
      open: open * PRICE_STEP,
      high: high * PRICE_STEP,
      low: low * PRICE_STEP,
      close: close * PRICE_STEP,
      volume,
    }));
  }

  return Object.freeze(bars);
}
