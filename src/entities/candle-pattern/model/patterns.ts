import { PRICE_STEP, snapToTicks } from "../../../shared/lib/ohlc";
import { createForecastCandle, type CandleDirection, type ForecastCandle } from "../../forecast-candle/model/candle";

type CandlePattern = Readonly<{
  id: string;
  name: string;
  description: string;
  direction: CandleDirection;
  bodyTicks: number;
  upperWickTicks: number;
  lowerWickTicks: number;
}>;

export const CANDLE_PATTERNS = Object.freeze(([
  {
    id: "bullish-marubozu",
    name: "Bullish Marubozu",
    description: "Long rising body with no wicks.",
    direction: "Bullish", bodyTicks: 8, upperWickTicks: 0, lowerWickTicks: 0,
  },
  {
    id: "bearish-marubozu",
    name: "Bearish Marubozu",
    description: "Long falling body with no wicks.",
    direction: "Bearish", bodyTicks: 8, upperWickTicks: 0, lowerWickTicks: 0,
  },
  {
    id: "doji",
    name: "Doji",
    description: "Open equals Close, with balanced wicks.",
    direction: "Doji", bodyTicks: 0, upperWickTicks: 4, lowerWickTicks: 4,
  },
  {
    id: "hammer",
    name: "Hammer",
    description: "Small rising body above a long lower wick.",
    direction: "Bullish", bodyTicks: 2, upperWickTicks: 1, lowerWickTicks: 8,
  },
  {
    id: "inverted-hammer",
    name: "Inverted Hammer",
    description: "Small rising body below a long upper wick.",
    direction: "Bullish", bodyTicks: 2, upperWickTicks: 8, lowerWickTicks: 1,
  },
  {
    id: "shooting-star",
    name: "Shooting Star",
    description: "Small falling body below a long upper wick.",
    direction: "Bearish", bodyTicks: 2, upperWickTicks: 8, lowerWickTicks: 1,
  },
  {
    id: "spinning-top",
    name: "Spinning Top",
    description: "Small rising body with balanced wicks.",
    direction: "Bullish", bodyTicks: 2, upperWickTicks: 5, lowerWickTicks: 5,
  },
] as const satisfies readonly CandlePattern[]).map((pattern) => Object.freeze(pattern)));

export type Pattern = (typeof CANDLE_PATTERNS)[number];

export function createPatternCandle(id: string, anchorPrice: number): ForecastCandle | null {
  const pattern = CANDLE_PATTERNS.find((entry) => entry.id === id);
  const open = snapToTicks(anchorPrice);
  if (!pattern || open === null) return null;

  const close = open + (pattern.direction === "Bearish" ? -pattern.bodyTicks : pattern.bodyTicks);
  const high = Math.max(open, close) + pattern.upperWickTicks;
  const low = Math.min(open, close) - pattern.lowerWickTicks;
  return createForecastCandle({
    open: open * PRICE_STEP,
    close: close * PRICE_STEP,
    high: high * PRICE_STEP,
    low: low * PRICE_STEP,
  });
}
