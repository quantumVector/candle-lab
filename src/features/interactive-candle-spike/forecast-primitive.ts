import type {
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  PrimitiveHoveredItem,
  SeriesAttachedParameter,
} from "lightweight-charts";
import { candleDirection, type DragTarget, type PriceField } from "./candle";
import { candleAtom, type EditorStore } from "./editor-store";
import { forecastTime } from "./history";

const HANDLE_RADIUS = 8;
const COLORS = { Bullish: "#0b7666", Bearish: "#b43249", Doji: "#5955a4" };

export class ForecastPrimitive implements ISeriesPrimitive, IPrimitivePaneRenderer {
  private attachment: SeriesAttachedParameter | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly views: readonly IPrimitivePaneView[] = [
    { zOrder: () => "top", renderer: () => this },
  ];

  constructor(private readonly store: EditorStore) {}

  attached(attachment: SeriesAttachedParameter) {
    this.attachment = attachment;
    this.unsubscribe = this.store.sub(candleAtom, attachment.requestUpdate);
  }

  detached() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.attachment = null;
  }

  paneViews() {
    return this.views;
  }

  autoscaleInfo(start: number, end: number) {
    const index = this.attachment?.chart.timeScale().timeToIndex(forecastTime);
    if (index == null || index < start || index > end) return null;

    const { high, low } = this.store.get(candleAtom);
    return { priceRange: { minValue: low, maxValue: high } };
  }

  private geometry() {
    if (!this.attachment) return null;

    const { chart, series } = this.attachment;
    const candle = this.store.get(candleAtom);
    const timeScale = chart.timeScale();
    const x = timeScale.timeToCoordinate(forecastTime);
    const open = series.priceToCoordinate(candle.open);
    const close = series.priceToCoordinate(candle.close);
    const high = series.priceToCoordinate(candle.high);
    const low = series.priceToCoordinate(candle.low);

    if (x === null || open === null || close === null || high === null || low === null) return null;

    const barSpacing = timeScale.options().barSpacing;
    const halfWidth = Math.max(3, Math.min(10, barSpacing * 0.36));
    const wickOffset = low - high < 2 * HANDLE_RADIUS ? HANDLE_RADIUS + 1 : 0;
    const handles: { field: PriceField; label: string; x: number; y: number }[] = [
      { field: "open", label: "O", x: x - 24, y: open },
      { field: "close", label: "C", x: x + 24, y: close },
      { field: "high", label: "H", x: x - wickOffset, y: high },
      { field: "low", label: "L", x: x + wickOffset, y: low },
    ];

    return {
      x, high, low, handles, halfWidth,
      top: Math.min(open, close),
      height: Math.max(2, Math.abs(close - open)),
      color: COLORS[candleDirection(candle)],
    };
  }

  hitTest(x: number, y: number): (PrimitiveHoveredItem & { externalId: DragTarget }) | null {
    const geometry = this.geometry();
    if (!geometry) return null;

    let nearest = HANDLE_RADIUS;
    let target: DragTarget | null = null;

    for (const handle of geometry.handles) {
      const distance = Math.hypot(x - handle.x, y - handle.y);
      if (distance <= nearest) {
        nearest = distance;
        target = handle.field;
      }
    }

    if (target) {
      return {
        externalId: target,
        zOrder: "top",
        cursorStyle: "ns-resize",
        distance: nearest,
        hitTestPriority: 2,
        itemType: "marker",
      };
    }

    if (
      Math.abs(x - geometry.x) <= geometry.halfWidth + 3 &&
      y >= geometry.top - 2 &&
      y <= geometry.top + geometry.height + 2
    ) {
      return { externalId: "body", zOrder: "top", cursorStyle: "grab" };
    }

    return null;
  }

  draw(target: Parameters<IPrimitivePaneRenderer["draw"]>[0]) {
    const geometry = this.geometry();
    if (!geometry) return;

    const { x, high, low, handles, halfWidth, top, height, color } = geometry;
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const reach = 24 + HANDLE_RADIUS;
      if (x + reach < 0 || x - reach > mediaSize.width) return;

      context.strokeStyle = color;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(x, high);
      context.lineTo(x, low);
      for (const handle of handles) {
        context.moveTo(x, handle.y);
        context.lineTo(handle.x, handle.y);
      }
      context.stroke();

      context.fillStyle = "#eff6ff";
      context.fillRect(x - halfWidth, top, halfWidth * 2, height);
      context.strokeRect(x - halfWidth, top, halfWidth * 2, height);

      context.font = "bold 9px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      for (const handle of handles) {
        context.fillStyle = color;
        context.beginPath();
        context.arc(handle.x, handle.y, 7, 0, 2 * Math.PI);
        context.fill();
        context.fillStyle = "#fff";
        context.fillText(handle.label, handle.x, handle.y);
      }
    });
  }
}
