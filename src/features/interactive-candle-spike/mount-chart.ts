import { CandlestickSeries, createChart, type IChartApi, type ISeriesApi } from "lightweight-charts";
import { PRICE_STEP, type Candle, type DragTarget } from "./candle";
import { candleAtom, editCandleAtom, type EditorStore } from "./editor-store";
import { ForecastPrimitive } from "./forecast-primitive";
import { forecastTime, historicalBars } from "./history";

export function mountChart(host: HTMLDivElement, store: EditorStore): () => void {
  const chart = createChart(host, {
    autoSize: true,
    leftPriceScale: { visible: false },
    timeScale: { rightOffsetPixels: 56, barSpacing: 12 },
    kineticScroll: { touch: false },
  });
  const series = chart.addSeries(CandlestickSeries, {
    priceFormat: { type: "price", precision: 2, minMove: PRICE_STEP },
  });

  series.setData([...historicalBars, { time: forecastTime }]);
  const forecast = new ForecastPrimitive(store);
  series.attachPrimitive(forecast);
  const unbind = bindPointerEditor(host, chart, series, forecast, store);

  return () => {
    unbind();
    series.detachPrimitive(forecast);
    chart.remove();
  };
}

type Drag = {
  pointerId: number;
  start: Candle;
  target: DragTarget;
  startPrice: number;
  clientY: number;
  restore: () => void;
};

function bindPointerEditor(
  host: HTMLDivElement,
  chart: IChartApi,
  series: ISeriesApi<"Candlestick">,
  forecast: ForecastPrimitive,
  store: EditorStore,
): () => void {
  const priceScale = series.priceScale();
  const chartElement = chart.chartElement();
  const listeners = new AbortController();
  const { signal } = listeners;
  let drag: Drag | null = null;
  let frame: number | null = null;

  function update(active: Drag) {
    const y = active.clientY - chartElement.getBoundingClientRect().top;
    const price = series.coordinateToPrice(y);
    if (price === null) return;

    store.set(editCandleAtom, {
      type: "drag",
      start: active.start,
      target: active.target,
      delta: price - active.startPrice,
    });
  }

  function finish(commit: boolean, clientY?: number) {
    if (!drag) return;
    const active = drag;
    drag = null;

    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }

    if (commit && clientY !== undefined) {
      active.clientY = clientY;
      update(active);
    } else {
      store.set(editCandleAtom, { type: "cancel", start: active.start });
    }

    active.restore();
    if (host.hasPointerCapture(active.pointerId)) {
      host.releasePointerCapture(active.pointerId);
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (drag) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (!event.isPrimary || event.button !== 0) return;

    const bounds = chartElement.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const { width, height } = chart.paneSize();
    if (x < 0 || x >= width || y < 0 || y >= height) return;

    const target = forecast.hitTest(x, y)?.externalId;
    if (!target) return;

    const startPrice = series.coordinateToPrice(y);
    if (startPrice === null) return;

    const { handleScale, handleScroll } = chart.options();
    const navigation = structuredClone({ handleScale, handleScroll });
    const { autoScale } = priceScale.options();

    event.preventDefault();
    event.stopPropagation();
    host.setPointerCapture(event.pointerId);
    host.focus({ preventScroll: true });

    drag = {
      pointerId: event.pointerId,
      start: store.get(candleAtom),
      target,
      startPrice,
      clientY: event.clientY,
      restore: () => {
        priceScale.setAutoScale(autoScale);
        chart.applyOptions(navigation);
      },
    };

    priceScale.setAutoScale(false);
    chart.applyOptions({ handleScroll: false, handleScale: false });
  }

  function onPointerMove(event: PointerEvent) {
    if (drag?.pointerId !== event.pointerId) return;
    drag.clientY = event.clientY;

    if (frame === null) {
      frame = requestAnimationFrame(() => {
        frame = null;
        if (drag) update(drag);
      });
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) finish(true, event.clientY);
  }

  function onPointerCancel(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) finish(false);
  }

  host.addEventListener("pointerdown", onPointerDown, { capture: true, signal });
  host.addEventListener("pointermove", onPointerMove, { signal });
  host.addEventListener("pointerup", onPointerUp, { signal });
  host.addEventListener("pointercancel", onPointerCancel, { signal });
  host.addEventListener("lostpointercapture", onPointerCancel, { signal });
  host.addEventListener("touchstart", (event) => {
    if (drag) event.stopPropagation();
  }, { capture: true, passive: true, signal });
  host.addEventListener("wheel", (event) => {
    if (drag) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, passive: false, signal });
  window.addEventListener("blur", () => finish(false), { signal });
  window.addEventListener("keydown", (event) => {
    if (drag && event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  }, { signal });

  return () => {
    listeners.abort();
    finish(false);
  };
}
