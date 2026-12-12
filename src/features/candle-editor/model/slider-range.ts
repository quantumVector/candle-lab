import { PRICE_STEP } from "../../../shared/lib/ohlc";

const DEFAULT_MAX = 8;
const EXTENSION = 4;
const MAX_NATIVE_PRICE = 1_000_000_000_000;
const PROJECTED_TICKS = BigInt(10_000);
const PROJECTED_MAX = Number(PROJECTED_TICKS) * PRICE_STEP;

/** The size is a nonnegative, safe tick dimension derived from canonical OHLC. */
export function sliderMaximum(size: number): number {
  const roundedSize = Math.ceil(size / EXTENSION) * EXTENSION;
  return Math.min(Number.MAX_SAFE_INTEGER * PRICE_STEP, Math.max(DEFAULT_MAX, roundedSize));
}

export function usesProjectedRange(maximum: number): boolean {
  // Native range values can round long decimal strings before delivering an input event.
  return maximum > MAX_NATIVE_PRICE;
}

export function sliderTrackMaximum(maximum: number): number {
  return usesProjectedRange(maximum) ? PROJECTED_MAX : maximum;
}

export function sliderPosition(size: number, maximum: number): number {
  if (!usesProjectedRange(maximum)) return size;
  const sizeTicks = BigInt(size / PRICE_STEP);
  const maxTicks = BigInt(maximum / PRICE_STEP);
  return Number((sizeTicks * PROJECTED_TICKS + maxTicks / BigInt(2)) / maxTicks) * PRICE_STEP;
}

export function sliderSize(position: number, maximum: number): number {
  if (!usesProjectedRange(maximum)) return position;
  if (!Number.isFinite(position)) return position;
  const positionTicks = BigInt(Math.round(position / PRICE_STEP));
  const maxTicks = BigInt(maximum / PRICE_STEP);
  return Number((positionTicks * maxTicks + PROJECTED_TICKS / BigInt(2)) / PROJECTED_TICKS) * PRICE_STEP;
}
