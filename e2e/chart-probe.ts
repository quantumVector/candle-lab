import { expect, type Page } from "@playwright/test";
import type { Store } from "jotai/vanilla";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import type { Ohlc } from "../src/shared/lib/ohlc";

type Point = { x: number; y: number };
type ChartProbe = {
  chart: IChartApi;
  candles: ISeriesApi<"Candlestick">;
  volume: ISeriesApi<"Histogram">;
  time: UTCTimestamp;
  host: HTMLElement;
  disposedWithCapture: boolean | null;
  captured: () => boolean;
  releaseCapture: () => void;
  readCandle: () => Ohlc | null;
  readRevision: () => number;
};

declare global {
  interface Window {
    editorChart?: ChartProbe;
    readEditorChart: () => ChartProbe;
    observeEditorStore: (store: Store, readCandle: () => Ohlc | null, readRevision: () => number) => void;
    observeEditorChart: (
      chart: IChartApi, candles: ISeriesApi<"Candlestick">,
      volume: ISeriesApi<"Histogram">, time: UTCTimestamp, store: Store,
    ) => void;
    next: { router: { push: (path: string) => void } };
  }
}

export async function observeChart(page: Page) {
  await page.addInitScript(() => {
    const editorReaders = new WeakMap<Store, Pick<ChartProbe, "readCandle" | "readRevision">>();
    window.observeEditorStore = (store, readCandle, readRevision) => {
      editorReaders.set(store, { readCandle, readRevision });
    };
    let pointerId = -1;
    window.addEventListener("pointerdown", (event) => { pointerId = event.pointerId; }, true);
    window.readEditorChart = () => {
      if (!window.editorChart) throw new Error("Chart is not mounted.");
      return window.editorChart;
    };
    window.observeEditorChart = (chart, candles, volume, time, store) => {
      const host = chart.chartElement().parentElement;
      if (!host) throw new Error("The chart has no host.");
      const readers = editorReaders.get(store);
      if (!readers) throw new Error("The chart's editor Store was not observed.");
      const probe: ChartProbe = {
        chart, candles, volume, time, host,
        disposedWithCapture: null,
        captured: () => host.hasPointerCapture(pointerId),
        releaseCapture: () => host.releasePointerCapture(pointerId),
        ...readers,
      };
      window.editorChart = probe;
      const remove = chart.remove.bind(chart);
      chart.remove = () => {
        probe.disposedWithCapture = probe.captured();
        remove();
      };
    };
  });

  // Observe the public chart APIs in this dev browser session only.
  await page.route(/\/_next\/static\/chunks\/src_[^/]+\.js$/, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    if (body.includes("function createEditorStore(")) {
      const anchor = "store.set(canonicalCandleAtom, candle);";
      if (!body.includes(anchor)) throw new Error("Missing Store observation point.");
      body = body.replace(anchor, anchor +
        " window.observeEditorStore(store, () => store.get(candleAtom), () => store.get(committedRevisionAtom));");
    }
    if (body.includes("function mountMarketChart(")) {
      const anchor = "let selected = latest;";
      if (!body.includes(anchor)) throw new Error("Missing chart observation point.");
      body = body.replace(anchor, "window.observeEditorChart(chart, candles, volume, forecastTime, store); " + anchor);
    }
    await route.fulfill({ response, body });
  });
}

export async function plot(page: Page) {
  return page.evaluate(() => {
    const { chart, candles, time } = window.readEditorChart();
    const { left, top } = chart.chartElement().getBoundingClientRect();
    const { width, height } = chart.paneSize();
    const scale = chart.timeScale();
    const x = scale.timeToCoordinate(time);
    if (x === null) throw new Error("Forecast slot has no coordinate.");
    return {
      left, top, width, height, x,
      spacing: scale.options().barSpacing,
      range: scale.getVisibleLogicalRange(),
      priceRange: candles.priceScale().getVisibleRange(),
      auto: candles.priceScale().options().autoScale,
    };
  });
}

export async function priceY(page: Page, price: number) {
  return page.evaluate((value) => {
    const probe = window.readEditorChart();
    const y = probe.candles.priceToCoordinate(value);
    if (y === null) throw new Error("Price is not projectable.");
    return probe.chart.chartElement().getBoundingClientRect().top + y;
  }, price);
}

export async function forecastPoint(page: Page, price: number, offset = 0): Promise<Point> {
  const { left, x } = await plot(page);
  return { x: Math.round(left + x + offset), y: Math.round(await priceY(page, price)) };
}

export async function captured(page: Page) {
  return page.evaluate(() => window.editorChart?.captured() ?? false);
}

export async function beginDrag(page: Page, point: Point) {
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await expect.poll(() => captured(page)).toBe(true);
}

export async function hasInk(page: Page, { x, y }: Point, rgb: readonly number[]) {
  return page.evaluate(({ x, y, rgb }) => {
    const canvas = window.editorChart?.host.querySelector("canvas");
    const cell = canvas?.parentElement;
    if (!cell) return false;

    return Array.from(cell.querySelectorAll("canvas")).some((layer) => {
      const box = layer.getBoundingClientRect();
      const px = Math.round((x - box.left) * layer.width / box.width);
      const py = Math.round((y - box.top) * layer.height / box.height);
      const ctx = layer.getContext("2d");
      if (!ctx || px < 0 || py < 0 || px >= layer.width || py >= layer.height) return false;

      const { data } = ctx.getImageData(px - 1, py - 1, 3, 3);
      for (let index = 0; index < data.length; index += 4) {
        if (data[index] === rgb[0] && data[index + 1] === rgb[1] &&
            data[index + 2] === rgb[2] && data[index + 3] === 255) return true;
      }
      return false;
    });
  }, { x, y, rgb });
}
