import { CandlestickSeries, createChart, type IChartApi, type ISeriesApi } from "lightweight-charts";
import { PRICE_STEP, type Candle, type DragTarget } from "./candle";
import { cancelChartDragAtom, candleAtom, editCandleAtom, type EditorStore } from "./editor-store";
import { ForecastPrimitive } from "./forecast-primitive";
import { forecastTime, historicalBars } from "./history";

export function mountChart(host: HTMLDivElement, store: EditorStore): () => void {
  const chart = createChart(host, {
    autoSize: true,
    leftPriceScale: { visible: false },
    // Leave room for forecast labels so an extra digit does not move the pane edge.
    rightPriceScale: { minimumWidth: 76 },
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

type PlotGeometry = {
  left: number;
  top: number;
  width: number;
  height: number;
  hostWidth: number;
  hostHeight: number;
};

type Drag = {
  pointerId: number;
  start: Candle;
  target: DragTarget;
  startPrice: number;
  geometry: PlotGeometry;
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
  const timeScale = chart.timeScale();
  const chartElement = chart.chartElement();
  const listeners = new AbortController();
  const { signal } = listeners;
  let drag: Drag | null = null;
  let frame: number | null = null;

  function readGeometry(): PlotGeometry {
    const { width, height } = chart.paneSize();
    const { left, top } = chartElement.getBoundingClientRect();
    const hostBounds = host.getBoundingClientRect();
    return { left, top, width, height, hostWidth: hostBounds.width, hostHeight: hostBounds.height };
  }

  function geometryChanged(start: PlotGeometry): boolean {
    const current = readGeometry();
    return start.left !== current.left || start.top !== current.top ||
      start.width !== current.width || start.height !== current.height ||
      start.hostWidth !== current.hostWidth || start.hostHeight !== current.hostHeight;
  }

  function update(active: Drag) {
    const y = active.clientY - active.geometry.top;
    const price = series.coordinateToPrice(y);
    if (price === null) return;

    store.set(editCandleAtom, {
      type: "drag",
      start: active.start,
      target: active.target,
      delta: price - active.startPrice,
    });
  }

  function finish(clientY?: number) {
    if (!drag) return;
    const active = drag;
    drag = null;

    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }

    if (clientY !== undefined && !geometryChanged(active.geometry)) {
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

  function cancelDrag() {
    finish();
  }

  function onSizeChange() {
    if (drag && geometryChanged(drag.geometry)) cancelDrag();
  }

  function onPointerDown(event: PointerEvent) {
    if (drag) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (!event.isPrimary || event.button !== 0) return;

    const geometry = readGeometry();
    const { left, top, width, height } = geometry;
    const x = event.clientX - left;
    const y = event.clientY - top;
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
      geometry,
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
    const active = drag;
    if (active?.pointerId !== event.pointerId) return;
    active.clientY = event.clientY;

    if (frame === null) {
      frame = requestAnimationFrame(() => {
        if (drag !== active) return;
        frame = null;
        if (geometryChanged(active.geometry)) cancelDrag();
        else update(active);
      });
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) finish(event.clientY);
  }

  function onPointerCancel(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) cancelDrag();
  }

  store.set(cancelChartDragAtom, () => cancelDrag);
  const resizeObserver = new ResizeObserver(onSizeChange);
  resizeObserver.observe(host);
  timeScale.subscribeSizeChange(onSizeChange);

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
  window.addEventListener("blur", cancelDrag, { signal });
  window.addEventListener("keydown", (event) => {
    if (drag && event.key === "Escape") {
      event.preventDefault();
      cancelDrag();
    }
  }, { signal });

  return () => {
    listeners.abort();
    resizeObserver.disconnect();
    timeScale.unsubscribeSizeChange(onSizeChange);
    store.set(cancelChartDragAtom, null);
    cancelDrag();
  };
}
