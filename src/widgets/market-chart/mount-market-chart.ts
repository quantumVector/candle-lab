import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  type IRange,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Store } from "jotai/vanilla";
import { BAR_SECONDS, PRICE_STEP, type MarketBar } from "@/entities/market/model/history";
import { FORECAST_REACH, ForecastPrimitive, type ForecastVisibility } from "@/features/candle-editor/chart/forecast-primitive";
import { bindPointerEditor } from "@/features/candle-editor/chart/pointer-controller";
import type { PatternDropTarget } from "@/features/pattern-library/ui/use-pattern-drag";

const UP = "#33c49b";
const DOWN = "#f47180";
const INITIAL_BAR_COUNT = 80;
const FORECAST_GUTTER = FORECAST_REACH + 9;
const RANGE_EPSILON = 1e-6;

type MarketChartHandle = {
  patternDropTargetAt: (clientX: number, clientY: number) => PatternDropTarget | null;
  resetView: () => void;
  dispose: () => void;
};

type ResizedView = {
  requested: IRange<number> | null;
  displayed: IRange<number> | null;
};

type PendingRange = {
  range: IRange<number>;
  frame: number | null;
};

function sameRange(first: IRange<number>, second: IRange<number>): boolean {
  return Math.abs(first.from - second.from) < RANGE_EPSILON &&
    Math.abs(first.to - second.to) < RANGE_EPSILON;
}

export function mountMarketChart(
  host: HTMLDivElement,
  history: readonly MarketBar[],
  onBarChange: (bar: MarketBar) => void,
  store: Store,
  onVisibilityChange: (visibility: ForecastVisibility) => void,
): MarketChartHandle {
  const latest = history.at(-1);
  if (!latest) throw new RangeError("The market chart requires historical bars.");

  const style = getComputedStyle(host);
  const plotBackground = style.getPropertyValue("--dashboard-plot").trim();
  const gridColor = style.getPropertyValue("--dashboard-grid").trim();
  const borderColor = style.getPropertyValue("--dashboard-border").trim();
  const chart = createChart(host, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: plotBackground },
      textColor: style.getPropertyValue("--dashboard-muted").trim(),
      fontFamily: style.fontFamily,
      fontSize: 11,
      attributionLogo: false,
    },
    grid: {
      vertLines: { color: gridColor },
      horzLines: { color: gridColor },
    },
    crosshair: { mode: CrosshairMode.Normal },
    handleScroll: { vertTouchDrag: false },
    leftPriceScale: { visible: false },
    rightPriceScale: {
      borderColor,
      minimumWidth: 76,
      scaleMargins: { top: 0.09, bottom: 0.22 },
    },
    timeScale: {
      borderColor,
      timeVisible: true,
      secondsVisible: false,
      lockVisibleTimeRangeOnResize: true,
    },
  });
  const timeScale = chart.timeScale();

  const volume = chart.addSeries(HistogramSeries, {
    priceScaleId: "volume",
    priceFormat: { type: "volume" },
    lastValueVisible: false,
    priceLineVisible: false,
  });
  volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0.03 } });

  const candles = chart.addSeries(CandlestickSeries, {
    priceScaleId: "right",
    upColor: UP,
    downColor: DOWN,
    wickUpColor: UP,
    wickDownColor: DOWN,
    borderVisible: false,
    priceFormat: { type: "price", precision: 2, minMove: PRICE_STEP },
  });

  const forecastTime = (latest.time + BAR_SECONDS) as UTCTimestamp;
  const byTime = new Map(history.map((bar) => [bar.time, bar]));
  candles.setData([
    ...history.map(({ time, open, high, low, close }) => ({
      time: time as UTCTimestamp,
      open,
      high,
      low,
      close,
    })),
    { time: forecastTime },
  ]);
  volume.setData(history.map(({ time, open, close, volume }) => ({
    time: time as UTCTimestamp,
    value: volume,
    color: close >= open ? "#33c49b80" : "#f4718080",
  })));

  const forecast = new ForecastPrimitive(
    store, forecastTime, onVisibilityChange, plotBackground,
    style.getPropertyValue("--dashboard-accent").trim(),
  );
  candles.attachPrimitive(forecast);
  const editor = bindPointerEditor(host, chart, candles, forecast, store);

  let selected = latest;
  const onCrosshairMove = ({ time, point }: MouseEventParams<Time>) => {
    const bar = (point && typeof time === "number" ? byTime.get(time) : undefined) ?? latest;
    if (bar === selected) return;

    selected = bar;
    onBarChange(bar);
  };

  let plotWidth = chart.paneSize().width;
  let defaultRange: IRange<number> | null = null;
  let resizedView: ResizedView | null = null;
  let pendingRange: PendingRange | null = null;

  function clearPendingRange() {
    if (pendingRange && pendingRange.frame !== null) {
      cancelAnimationFrame(pendingRange.frame);
    }
    pendingRange = null;
  }

  function queueRange(range: IRange<number>) {
    clearPendingRange();
    const write: PendingRange = { range, frame: null };
    pendingRange = write;
    // The time scale replaces its queued range, then applies it in its draw frame.
    timeScale.setVisibleLogicalRange(range);
    if (pendingRange !== write) return;

    write.frame = requestAnimationFrame(() => {
      if (pendingRange === write) pendingRange = null;
    });
  }

  function setDefaultRange(width: number) {
    if (width <= 0) return;

    const gutter = Math.min(FORECAST_GUTTER, width / 2);
    const barCount = Math.min(INITIAL_BAR_COUNT, history.length);
    // Allocate the usable width to history and the forecast slot, then express the gutter in bars.
    const spacing = (width - gutter) / (barCount + 1);
    defaultRange = { from: history.length - barCount, to: history.length + gutter / spacing };
    queueRange(defaultRange);
  }

  function onLogicalRangeChange(range: IRange<number> | null) {
    if (!range || resizedView?.displayed === null) return;

    if (resizedView && !sameRange(range, resizedView.displayed)) {
      resizedView = null;
    }
    // Keep replacing the queued write until the draw frame runs. Several
    // navigation events can change the range before that single frame.
    if (pendingRange && !sameRange(range, pendingRange.range)) {
      queueRange(range);
    }
  }

  function onPlotSizeChange(width: number) {
    if (width <= 0 || width === plotWidth) return;
    plotWidth = width;

    // The size notification precedes the model's width update.
    const visible = timeScale.getVisibleLogicalRange();
    const useDefault = !defaultRange || pendingRange?.range === defaultRange ||
      (!pendingRange && !resizedView && visible && sameRange(visible, defaultRange));
    const requested = useDefault ? null : pendingRange?.range ?? resizedView?.requested ?? visible;
    const view: ResizedView = { requested, displayed: null };
    resizedView = view;
    if (useDefault) setDefaultRange(width);

    // Read the native resize result after layout. Range events during that layout
    // belong to the resize, including when the default range is being adapted.
    queueMicrotask(() => {
      if (resizedView !== view) return;

      const displayed = timeScale.getVisibleLogicalRange();
      if (!requested || !displayed || sameRange(displayed, requested)) {
        resizedView = null;
        return;
      }
      view.displayed = displayed;

      const spacing = width / (requested.to - requested.from + 1);
      if (spacing >= timeScale.options().minBarSpacing && resizedView === view) {
        queueRange(requested);
      }
    });
  }

  function resetView() {
    editor.cancel();
    resizedView = null;
    setDefaultRange(chart.paneSize().width);
    candles.priceScale().setAutoScale(true);
  }

  resetView();
  onBarChange(latest);
  chart.subscribeCrosshairMove(onCrosshairMove);
  timeScale.subscribeVisibleLogicalRangeChange(onLogicalRangeChange);
  timeScale.subscribeSizeChange(onPlotSizeChange);

  return {
    patternDropTargetAt(clientX, clientY) {
      const element = chart.chartElement();
      const rect = element.getBoundingClientRect();
      const { width, height } = chart.paneSize();
      if (width <= 0 || height <= 0) return null;
      const left = rect.left + chart.priceScale("left").width();
      const top = rect.top;
      const x = clientX - left;
      const y = clientY - top;
      const hit = document.elementFromPoint(clientX, clientY);
      const inside = x >= 0 && x < width && y >= 0 && y < height && element.contains(hit);
      return { left, top, width, height, price: inside ? candles.coordinateToPrice(y) : null };
    },
    resetView,
    dispose() {
      editor.dispose();
      resizedView = null;
      clearPendingRange();
      timeScale.unsubscribeSizeChange(onPlotSizeChange);
      timeScale.unsubscribeVisibleLogicalRangeChange(onLogicalRangeChange);
      chart.unsubscribeCrosshairMove(onCrosshairMove);
      candles.detachPrimitive(forecast);
      chart.remove();
    },
  };
}
