import type { Ohlc } from "@/shared/lib/ohlc";

// Keep the chart's normal price scale and axis labels in a practical numeric range.
export const CHART_PRICE_LIMIT = 1_000_000;

export function canPlotForecast({ low, high }: Ohlc): boolean {
  return low >= -CHART_PRICE_LIMIT && high <= CHART_PRICE_LIMIT;
}
