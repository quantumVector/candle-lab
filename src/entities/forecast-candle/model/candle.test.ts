import { describe, expect, test } from "vitest";
import { PRICE_STEP, type Ohlc } from "../../../shared/lib/ohlc";
import {
  applyCandleEdit,
  candleDimensions,
  candleDirection,
  createForecastCandle,
  restoreForecastCandle,
  type CandleEdit,
} from "./candle";

const bullish = { open: 10, high: 13, low: 9.5, close: 12 };
const bearish = { ...bullish, open: 12, close: 10 };
const doji = { ...bullish, close: 10 };
const flat = { open: 0, high: 0, low: 0, close: 0 };
const maxPrice = Number.MAX_SAFE_INTEGER * PRICE_STEP;

function validCandle(prices: Ohlc) {
  const result = createForecastCandle(prices);
  if (!result) throw new Error("Expected valid fixture OHLC.");
  return result;
}

describe("forecast candle validation and dimensions", () => {
  test("validates structural copies before creating a new forecast snapshot", () => {
    const initial = validCandle(bullish);
    expect(createForecastCandle({ ...initial, high: 11 })).toBeNull();
    expect(createForecastCandle({ ...initial, low: 11 })).toBeNull();

    const draft = { ...initial, high: 12.5, low: 9 };
    const checked = validCandle(draft);
    expect(Object.isFrozen(checked)).toBe(true);
    expect(candleDimensions(checked)).toEqual({
      bodySize: 2, upperWickLength: 0.5, lowerWickLength: 1, range: 3.5,
    });
    expect(initial).toEqual(bullish);
  });

  test("rejects generic copies that retain the static type but lose the private field", () => {
    const initial = validCandle(bullish);
    const assigned = Object.assign({}, initial, { high: 11 });
    const cloned = structuredClone(initial);

    for (const copy of [assigned, cloned]) {
      expect(() => candleDimensions(copy)).toThrow(TypeError);
      expect(() => candleDirection(copy)).toThrow(TypeError);
      expect(() => applyCandleEdit(copy, { type: "move", delta: 1 })).toThrow(TypeError);
      expect(() => restoreForecastCandle(copy)).toThrow(TypeError);
    }
    expect(createForecastCandle(assigned)).toBeNull();
    expect(createForecastCandle(cloned)).toEqual(initial);
  });

  test("rejects indirect construction outside the factory", () => {
    const initial = validCandle(bullish);
    expect(() => Reflect.construct(initial.constructor, [10, 11, 9.5, 12])).toThrow(TypeError);
  });

  test.each([
    { prices: bullish, direction: "Bullish", dimensions: [2, 1, 0.5, 3.5] },
    { prices: bearish, direction: "Bearish", dimensions: [2, 1, 0.5, 3.5] },
    { prices: doji, direction: "Doji", dimensions: [0, 3, 0.5, 3.5] },
    { prices: flat, direction: "Doji", dimensions: [0, 0, 0, 0] },
    { prices: { open: -2, high: -1, low: -2, close: -1 }, direction: "Bullish", dimensions: [1, 0, 0, 1] },
  ])("derives $direction metrics for $prices", ({ prices, direction, dimensions }) => {
    const candle = validCandle(prices);
    const [bodySize, upperWickLength, lowerWickLength, range] = dimensions;
    expect(candleDirection(candle)).toBe(direction);
    expect(candleDimensions(candle)).toEqual({ bodySize, upperWickLength, lowerWickLength, range });
  });

  test.each([
    { name: "high below the body", prices: { ...bullish, high: 11 } },
    { name: "low above the body", prices: { ...bearish, low: 10.25 } },
    { name: "off-grid baseline", prices: { ...bullish, open: 10.1 } },
    { name: "NaN", prices: { ...bullish, close: NaN } },
    { name: "positive infinity", prices: { ...bullish, high: Infinity } },
    { name: "negative infinity", prices: { ...bullish, low: -Infinity } },
    { name: "unsafe endpoint", prices: { ...bullish, high: maxPrice + PRICE_STEP } },
    { name: "unsafe range with safe endpoints", prices: { ...flat, low: -PRICE_STEP, high: maxPrice } },
  ])("rejects $name", ({ prices }) => {
    expect(createForecastCandle(prices)).toBeNull();
  });

  test("keeps the full safe range and the smallest body near its upper boundary exact", () => {
    const candle = validCandle({ open: maxPrice - PRICE_STEP, high: maxPrice, low: 0, close: maxPrice });
    expect(candleDimensions(candle)).toEqual({
      bodySize: PRICE_STEP, upperWickLength: 0, lowerWickLength: maxPrice - PRICE_STEP, range: maxPrice,
    });
  });
});

describe("forecast candle edits", () => {
  const start = validCandle(bullish);

  test.each([
    { field: "open", price: 10.125, rounded: 10.25 },
    { field: "close", price: 11.12, rounded: 11 },
    { field: "high", price: 13.375, rounded: 13.5 },
    { field: "low", price: -1.125, rounded: -1 },
  ] satisfies { field: keyof Ohlc; price: number; rounded: number }[])(
    "snaps and changes only $field", ({ field, price, rounded }) => {
      expect(applyCandleEdit(start, { type: "set-price", field, price })).toEqual({ ...bullish, [field]: rounded });
    },
  );

  test("lets open and close cross within the wick bounds", () => {
    expect(applyCandleEdit(start, { type: "set-price", field: "open", price: 12.25 }))
      .toEqual({ ...bullish, open: 12.25 });
    expect(applyCandleEdit(start, { type: "set-price", field: "open", price: 13.25 })).toBeNull();
    expect(applyCandleEdit(start, { type: "set-price", field: "high", price: 11.75 })).toBeNull();
  });

  test("moves all prices together by a snapped delta across zero", () => {
    const moved = applyCandleEdit(start, { type: "move", delta: -11.13 });
    expect(moved).toEqual({ open: -1.25, high: 1.75, low: -1.75, close: 0.75 });
    if (!moved) throw new Error("Expected the move to succeed.");
    expect(candleDimensions(moved)).toEqual(candleDimensions(start));
    expect(applyCandleEdit(moved, { type: "move", delta: 11.24 })).toEqual(start);
  });

  test("anchors Open and keeps wick lengths when growing either body direction", () => {
    const edit = { type: "resize-body", size: 2.88 } as const;
    expect(applyCandleEdit(start, edit)).toEqual({ open: 10, high: 14, low: 9.5, close: 13 });
    expect(applyCandleEdit(validCandle(bearish), edit)).toEqual({ open: 12, high: 13, low: 8.5, close: 9 });
  });

  test("shrinks to Doji and grows from equal prices as Bullish", () => {
    const shrunk = applyCandleEdit(validCandle(bearish), { type: "resize-body", size: 0 });
    expect(shrunk).toEqual({ open: 12, high: 13, low: 11.5, close: 12 });
    if (!shrunk) throw new Error("Expected the Doji to be valid.");
    expect(candleDirection(shrunk)).toBe("Doji");
    expect(applyCandleEdit(shrunk, { type: "resize-body", size: 2 }))
      .toEqual({ open: 12, high: 15, low: 11.5, close: 14 });
  });

  test("changes each wick alone and allows a zero-length wick", () => {
    expect(applyCandleEdit(start, { type: "resize-upper-wick", length: 0 }))
      .toEqual({ ...bullish, high: 12 });
    expect(applyCandleEdit(start, { type: "resize-lower-wick", length: 0 }))
      .toEqual({ ...bullish, low: 10 });
    expect(applyCandleEdit(validCandle(bearish), { type: "resize-upper-wick", length: 1.37 }))
      .toEqual({ ...bearish, high: 13.25 });
    expect(applyCandleEdit(validCandle(bearish), { type: "resize-lower-wick", length: 0.63 }))
      .toEqual({ ...bearish, low: 9.25 });
  });

  test("toggles direction by swapping Open and Close and keeping both wicks", () => {
    const reversed = applyCandleEdit(start, { type: "toggle-direction" });
    expect(reversed).toEqual(bearish);
    if (!reversed) throw new Error("Expected the direction change to succeed.");
    expect(applyCandleEdit(reversed, { type: "toggle-direction" })).toEqual(bullish);
  });

  test("toggles a Doji to a one-tick Bullish body with its original wicks", () => {
    expect(applyCandleEdit(validCandle(doji), { type: "toggle-direction" }))
      .toEqual({ ...doji, close: 10.25, high: 13.25 });
  });

  test.each([
    { type: "set-price", field: "high", price: 12 },
    { type: "move", delta: -11.25 },
    { type: "resize-body", size: 0 },
    { type: "resize-upper-wick", length: 0 },
    { type: "resize-lower-wick", length: 0 },
    { type: "toggle-direction" },
  ] satisfies CandleEdit[])("returns a frozen snapshot with nonnegative dimensions after $type", (edit) => {
    const result = applyCandleEdit(start, edit);
    if (!result) throw new Error("Expected a valid edited snapshot.");
    expect(Object.isFrozen(result)).toBe(true);
    for (const dimension of Object.values(candleDimensions(result))) {
      expect(dimension).toBeGreaterThanOrEqual(0);
    }
  });

  test.each([
    { type: "set-price", field: "low", price: NaN },
    { type: "move", delta: Infinity },
    { type: "move", delta: Number.MAX_VALUE },
    { type: "resize-body", size: -0.01 },
    { type: "resize-upper-wick", length: -0.01 },
    { type: "resize-lower-wick", length: -Infinity },
  ] satisfies CandleEdit[])("rejects invalid $type input", (edit) => {
    expect(applyCandleEdit(start, edit)).toBeNull();
  });

  test("rejects overflow from otherwise safe edit inputs", () => {
    expect(applyCandleEdit(start, { type: "resize-body", size: maxPrice })).toBeNull();
    expect(applyCandleEdit(start, { type: "resize-upper-wick", length: maxPrice })).toBeNull();
    expect(applyCandleEdit(start, { type: "resize-lower-wick", length: maxPrice })).toBeNull();
    expect(applyCandleEdit(start, { type: "set-price", field: "low", price: -maxPrice })).toBeNull();
    const edge = validCandle({ open: -maxPrice, high: -maxPrice, low: -maxPrice, close: -maxPrice });
    expect(applyCandleEdit(edge, { type: "move", delta: -PRICE_STEP })).toBeNull();
    expect(applyCandleEdit(edge, { type: "move", delta: PRICE_STEP }))
      .toEqual({ open: -maxPrice + PRICE_STEP, high: -maxPrice + PRICE_STEP,
        low: -maxPrice + PRICE_STEP, close: -maxPrice + PRICE_STEP });
    const ceiling = validCandle({ open: maxPrice, high: maxPrice, low: maxPrice, close: maxPrice });
    expect(applyCandleEdit(ceiling, { type: "toggle-direction" })).toBeNull();
  });

  test("leaves the input and its immutable snapshot intact through edit and restore", () => {
    const input = { ...bullish };
    const initial = validCandle(input);
    const moved = applyCandleEdit(initial, { type: "move", delta: 2 });
    expect(moved).toEqual({ open: 12, high: 15, low: 11.5, close: 14 });
    expect(Object.isFrozen(moved)).toBe(true);
    expect(input).toEqual(bullish);
    input.open = 11;
    expect(initial).toEqual(bullish);
    expect(Object.isFrozen(initial)).toBe(true);
    const restored = restoreForecastCandle(initial);
    expect(restored).toBe(initial);
    expect(Object.isFrozen(restored)).toBe(true);
  });
});
