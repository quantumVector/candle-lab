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

const HANDLE_RADIUS = 7;
const BODY_HANDLE_OFFSET = 24;
const SPLIT_WICK_OFFSET = 9;
const WICK_SPLIT_THRESHOLD = 16;
const STROKE_WIDTH = 1.5;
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

  autoscaleInfo() {
    if (!this.horizontalGeometry()) return null;

    const { high, low } = this.store.get(candleAtom);
    return { priceRange: { minValue: low, maxValue: high } };
  }

  private horizontalGeometry() {
    if (!this.attachment) return null;

    const { chart } = this.attachment;
    const timeScale = chart.timeScale();
    const x = timeScale.timeToCoordinate(forecastTime);
    const { width, height } = chart.paneSize();
    if (x === null || width <= 0) return null;

    const halfWidth = Math.max(3, Math.min(10, timeScale.options().barSpacing * 0.36));
    const handleReach = Math.max(BODY_HANDLE_OFFSET, SPLIT_WICK_OFFSET) + HANDLE_RADIUS;
    const reach = Math.max(halfWidth + STROKE_WIDTH / 2, handleReach);
    if (x + reach <= 0 || x - reach >= width) return null;

    return { x, halfWidth, paneWidth: width, paneHeight: height };
  }

  private geometry() {
    const horizontal = this.horizontalGeometry();
    if (!horizontal || !this.attachment) return null;

    const { series } = this.attachment;
    const candle = this.store.get(candleAtom);
    const { x } = horizontal;
    const open = series.priceToCoordinate(candle.open);
    const close = series.priceToCoordinate(candle.close);
    const high = series.priceToCoordinate(candle.high);
    const low = series.priceToCoordinate(candle.low);

    if (open === null || close === null || high === null || low === null) return null;

    const wickOffset = low - high < WICK_SPLIT_THRESHOLD ? SPLIT_WICK_OFFSET : 0;
    const handles: { field: PriceField; label: string; x: number; y: number }[] = [
      { field: "open", label: "O", x: x - BODY_HANDLE_OFFSET, y: open },
      { field: "close", label: "C", x: x + BODY_HANDLE_OFFSET, y: close },
      { field: "high", label: "H", x: x - wickOffset, y: high },
      { field: "low", label: "L", x: x + wickOffset, y: low },
    ];

    return {
      ...horizontal, high, low, handles,
      top: Math.min(open, close),
      height: Math.max(2, Math.abs(close - open)),
      color: COLORS[candleDirection(candle)],
    };
  }

  hitTest(x: number, y: number): (PrimitiveHoveredItem & { externalId: DragTarget }) | null {
    const geometry = this.geometry();
    if (!geometry || x < 0 || x >= geometry.paneWidth || y < 0 || y >= geometry.paneHeight) return null;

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

    const halfStroke = STROKE_WIDTH / 2;
    if (
      Math.abs(x - geometry.x) <= geometry.halfWidth + halfStroke &&
      y >= geometry.top - halfStroke &&
      y <= geometry.top + geometry.height + halfStroke
    ) {
      return { externalId: "body", zOrder: "top", cursorStyle: "grab" };
    }

    return null;
  }

  draw(target: Parameters<IPrimitivePaneRenderer["draw"]>[0]) {
    const geometry = this.geometry();
    if (!geometry) return;

    const { x, high, low, handles, halfWidth, top, height, color } = geometry;
    target.useMediaCoordinateSpace(({ context }) => {
      context.strokeStyle = color;
      context.lineWidth = STROKE_WIDTH;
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
        context.arc(handle.x, handle.y, HANDLE_RADIUS, 0, 2 * Math.PI);
        context.fill();
        context.fillStyle = "#fff";
        context.fillText(handle.label, handle.x, handle.y);
      }
    });
  }
}
