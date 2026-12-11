import { expect, test } from "vitest";
import { PRICE_STEP } from "../../../shared/lib/ohlc";
import { candleDimensions, candleDirection, isForecastCandle } from "../../forecast-candle/model/candle";
import { CANDLE_PATTERNS, createPatternCandle } from "./patterns";

const templates = [
  ["bullish-marubozu", "Bullish Marubozu", "Bullish", 8, 0, 0],
  ["bearish-marubozu", "Bearish Marubozu", "Bearish", 8, 0, 0],
  ["doji", "Doji", "Doji", 0, 4, 4],
  ["hammer", "Hammer", "Bullish", 2, 1, 8],
  ["inverted-hammer", "Inverted Hammer", "Bullish", 2, 8, 1],
  ["shooting-star", "Shooting Star", "Bearish", 2, 8, 1],
  ["spinning-top", "Spinning Top", "Bullish", 2, 5, 5],
] as const;

test("lists the exact seven immutable patterns with unique stable identifiers and descriptions", () => {
  expect(CANDLE_PATTERNS.map(({ id, name, direction, bodyTicks, upperWickTicks, lowerWickTicks }) =>
    [id, name, direction, bodyTicks, upperWickTicks, lowerWickTicks],
  )).toEqual(templates);
  expect(new Set(CANDLE_PATTERNS.map(({ id }) => id)).size).toBe(7);
  expect(Object.isFrozen(CANDLE_PATTERNS)).toBe(true);
  for (const pattern of CANDLE_PATTERNS) {
    expect(pattern.description.trim().length).toBeGreaterThan(0);
    expect(Object.isFrozen(pattern)).toBe(true);
    expect(Reflect.set(pattern, "bodyTicks", 99)).toBe(false);
  }
});

test.each(templates)("generates %s with the supplied tick dimensions and anchor", (id, _name, direction, body, upper, lower) => {
  const candle = createPatternCandle(id, 25.25);
  if (!candle) throw new Error("Expected a valid pattern.");
  expect(PRICE_STEP).toBe(0.25);
  expect(candle.open).toBe(25.25);
  expect(candleDirection(candle)).toBe(direction);
  expect(candleDimensions(candle)).toEqual({
    bodySize: body * PRICE_STEP,
    upperWickLength: upper * PRICE_STEP,
    lowerWickLength: lower * PRICE_STEP,
    range: (body + upper + lower) * PRICE_STEP,
  });
  expect(isForecastCandle(candle)).toBe(true);
  expect(Object.isFrozen(candle)).toBe(true);
  expect(Reflect.set(candle, "high", 0)).toBe(false);
});

test("snaps fractional and signed anchors with the same tie rule as manual editing", () => {
  expect(createPatternCandle("doji", 1.125)).toEqual({ open: 1.25, close: 1.25, high: 2.25, low: 0.25 });
  expect(createPatternCandle("doji", -1.125)).toEqual({ open: -1, close: -1, high: 0, low: -2 });
  expect(createPatternCandle("bearish-marubozu", -2.38)).toEqual({ open: -2.5, close: -4.5, high: -2.5, low: -4.5 });
  expect(createPatternCandle("doji", -0.01)?.open).toBe(0);
});

test("rejects invalid identifiers and nonfinite or unrepresentable anchors", () => {
  for (const id of ["", "DOJI", "toString", "__proto__"]) {
    expect(createPatternCandle(id, 10)).toBeNull();
  }
  for (const input of [NaN, Infinity, -Infinity, Number.MAX_VALUE, Number.MIN_SAFE_INTEGER]) {
    expect(createPatternCandle("doji", input)).toBeNull();
  }
});

test("rejects overflow in the body or a wick and accepts the exact safe endpoints", () => {
  const limit = Number.MAX_SAFE_INTEGER * PRICE_STEP;
  expect(createPatternCandle("bullish-marubozu", limit)).toBeNull();
  expect(createPatternCandle("bearish-marubozu", -limit)).toBeNull();
  expect(createPatternCandle("doji", limit)).toBeNull();
  expect(createPatternCandle("doji", -limit)).toBeNull();
  expect(createPatternCandle("doji", limit - 1)?.high).toBe(limit);
  expect(createPatternCandle("doji", -limit + 1)?.low).toBe(-limit);
});
