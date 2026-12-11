import type { Store } from "jotai/vanilla";
import type { IChartApi, ISeriesApi } from "lightweight-charts";
import { activeEditTokenAtom, beginEditAtom, candleAtom, editCandleAtom, type EditToken } from "../model/editor-store";
import type { DragTarget, ForecastPrimitive } from "./forecast-primitive";

type Geometry = {
  left: number;
  top: number;
  width: number;
  height: number;
  hostWidth: number;
  hostHeight: number;
  topPrice: number | null;
  bottomPrice: number | null;
  scrollPosition: number;
  barSpacing: number;
};

type Gesture = {
  pointerId: number;
  timeStamp: number;
  token: EditToken;
  target: DragTarget;
  geometry: Geometry;
  startPrice: number;
  handleOffset: number;
  autoScale: boolean;
};

export function bindPointerEditor(
  host: HTMLDivElement,
  chart: IChartApi,
  series: ISeriesApi<"Candlestick">,
  primitive: ForecastPrimitive,
  store: Store,
) {
  const priceScale = series.priceScale();
  const timeScale = chart.timeScale();
  const chartElement = chart.chartElement();
  const listeners = new AbortController();
  const { signal } = listeners;
  let gesture: Gesture | null = null;

  function readGeometry(): Geometry {
    const { width, height } = chart.paneSize();
    const { left, top } = chartElement.getBoundingClientRect();
    const { width: hostWidth, height: hostHeight } = host.getBoundingClientRect();
    return {
      left, top, width, height, hostWidth, hostHeight,
      topPrice: series.coordinateToPrice(0),
      bottomPrice: series.coordinateToPrice(height),
      scrollPosition: timeScale.scrollPosition(),
      barSpacing: timeScale.options().barSpacing,
    };
  }

  function geometryChanged(start: Geometry) {
    const current = readGeometry();
    return start.left !== current.left || start.top !== current.top ||
      start.width !== current.width || start.height !== current.height ||
      start.hostWidth !== current.hostWidth || start.hostHeight !== current.hostHeight ||
      start.topPrice !== current.topPrice || start.bottomPrice !== current.bottomPrice ||
      start.scrollPosition !== current.scrollPosition || start.barSpacing !== current.barSpacing;
  }

  function cancel() {
    if (gesture) store.set(editCandleAtom, { type: "cancel", token: gesture.token });
  }

  const unsubscribe = store.sub(activeEditTokenAtom, () => {
    if (!gesture || store.get(activeEditTokenAtom) === gesture.token) return;
    const finished = gesture;
    gesture = null;
    priceScale.setAutoScale(finished.autoScale);
    if (host.hasPointerCapture(finished.pointerId)) {
      host.releasePointerCapture(finished.pointerId);
    }
  });

  function cancelIfGeometryChanged() {
    if (gesture && geometryChanged(gesture.geometry)) cancel();
  }

  function afterPlotLayout() {
    const active = gesture;
    if (active) {
      // Native time-scale notifications can precede the pane layout.
      queueMicrotask(() => {
        if (gesture === active) cancelIfGeometryChanged();
      });
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (gesture) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!event.isPrimary || event.button !== 0) return;

    const geometry = readGeometry();
    const y = event.clientY - geometry.top;
    const target = primitive.hitTest(event.clientX - geometry.left, y)?.externalId;
    const candle = store.get(candleAtom);
    if (!target || !candle) return;

    const startPrice = series.coordinateToPrice(y);
    const anchorY = target === "body" ? y : series.priceToCoordinate(candle[target]);
    if (startPrice === null || anchorY === null || !Number.isFinite(startPrice) || !Number.isFinite(anchorY)) return;

    const token = store.set(beginEditAtom);
    if (!token) return;

    try {
      host.setPointerCapture(event.pointerId);
    } catch (error) {
      store.set(editCandleAtom, { type: "cancel", token });
      if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    gesture = {
      pointerId: event.pointerId,
      timeStamp: event.timeStamp,
      token, target, geometry, startPrice,
      handleOffset: anchorY - y,
      autoScale: priceScale.options().autoScale,
    };
    priceScale.setAutoScale(false);
  }

  function owns(event: PointerEvent, active: Gesture) {
    return event.pointerId === active.pointerId && event.timeStamp >= active.timeStamp;
  }

  function update(event: PointerEvent) {
    const active = gesture;
    if (!active || !owns(event, active)) return;
    if (!host.hasPointerCapture(active.pointerId) || geometryChanged(active.geometry)) {
      cancel();
      return;
    }

    const price = series.coordinateToPrice(event.clientY - active.geometry.top + active.handleOffset);
    if (price === null || !Number.isFinite(price)) return;

    store.set(editCandleAtom, {
      type: "update",
      token: active.token,
      edit: active.target === "body"
        ? { type: "move", delta: price - active.startPrice }
        : { type: "set-price", field: active.target, price },
    });
  }

  const resizeObserver = new ResizeObserver(cancelIfGeometryChanged);
  resizeObserver.observe(host);
  timeScale.subscribeSizeChange(afterPlotLayout);
  timeScale.subscribeVisibleLogicalRangeChange(afterPlotLayout);

  host.addEventListener("pointerdown", onPointerDown, { capture: true, signal });
  host.addEventListener("pointermove", update, { signal });
  host.addEventListener("pointerup", (event) => {
    const active = gesture;
    if (!active || !owns(event, active)) return;
    update(event);
    if (gesture === active) store.set(editCandleAtom, { type: "commit", token: active.token });
  }, { signal });
  host.addEventListener("pointercancel", (event) => {
    if (gesture && owns(event, gesture)) cancel();
  }, { signal });
  host.addEventListener("lostpointercapture", (event) => {
    if (gesture && owns(event, gesture) && !host.hasPointerCapture(gesture.pointerId)) cancel();
  }, { signal });

  // The chart listens to legacy mouse and touch starts. Pointerdown cancels the
  // compatible mouse start. Consume touchstart to prevent chart and browser
  // gestures only over an active edit, while keeping page scroll elsewhere.
  host.addEventListener("touchstart", (event) => {
    if (!gesture) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, passive: false, signal });
  host.addEventListener("wheel", (event) => {
    if (!gesture) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, passive: false, signal });
  window.addEventListener("blur", cancel, { signal });
  window.addEventListener("scroll", cancelIfGeometryChanged, { capture: true, passive: true, signal });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && gesture) {
      // The chart owns this Escape, including when a price input still has focus.
      event.preventDefault();
      cancel();
    }
  }, { capture: true, signal });

  return {
    cancel,
    dispose() {
      listeners.abort();
      resizeObserver.disconnect();
      timeScale.unsubscribeSizeChange(afterPlotLayout);
      timeScale.unsubscribeVisibleLogicalRangeChange(afterPlotLayout);
      cancel();
      unsubscribe();
    },
  };
}
