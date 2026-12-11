import { expect, test } from "vitest";
import { createForecastCandle } from "../../../entities/forecast-candle/model/candle";
import { canPlotForecast, CHART_PRICE_LIMIT } from "./chart-price-range";

const extremes = { open: 0, high: CHART_PRICE_LIMIT, low: -CHART_PRICE_LIMIT, close: 0 };

test("includes both endpoints of the supported chart price range", () => {
  expect(canPlotForecast(extremes)).toBe(true);
});

test.each([
  { ...extremes, high: CHART_PRICE_LIMIT + 0.25 },
  { ...extremes, low: -CHART_PRICE_LIMIT - 0.25 },
])("keeps valid off-chart prices in the domain", (prices) => {
  expect(createForecastCandle(prices)).not.toBeNull();
  expect(canPlotForecast(prices)).toBe(false);
});
