import type { CandlestickData, UTCTimestamp } from "lightweight-charts";
import { PRICE_STEP, type Candle } from "./candle";

const BAR_COUNT = 150;
const BAR_SECONDS = 24 * 60 * 60;
const START_SECONDS = Date.UTC(2026, 0, 1) / 1000;

function barTime(index: number): UTCTimestamp {
  return (START_SECONDS + index * BAR_SECONDS) as UTCTimestamp;
}

function createHistory(): { bars: readonly Readonly<CandlestickData>[]; lastClose: number } {
  const bars: CandlestickData[] = [];
  let seed = 21;
  let close = 400;

  function nextInt(max: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * max);
  }

  for (let index = 0; index < BAR_COUNT; index++) {
    const open = close + nextInt(5) - 2;
    close = open + nextInt(17) - 8;
    const high = Math.max(open, close) + 1 + nextInt(6);
    const low = Math.min(open, close) - 1 - nextInt(6);
    bars.push(Object.freeze({
      time: barTime(index),
      open: open * PRICE_STEP,
      high: high * PRICE_STEP,
      low: low * PRICE_STEP,
      close: close * PRICE_STEP,
    }));
  }

  return { bars: Object.freeze(bars), lastClose: close * PRICE_STEP };
}

const history = createHistory();
export const historicalBars = history.bars;
export const forecastTime = barTime(BAR_COUNT);

export const initialCandle: Candle = {
  open: history.lastClose,
  high: history.lastClose + 4,
  low: history.lastClose - 2,
  close: history.lastClose + 2,
};
