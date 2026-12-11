import type {
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  PrimitiveHoveredItem,
  SeriesAttachedParameter,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import type { Store } from "jotai/vanilla";
import { candleDirection, type PriceField } from "@/entities/forecast-candle/model/candle";
import { candleAtom } from "../model/editor-store";
import { canPlotForecast } from "./chart-price-range";

const HANDLE_RADIUS = 7;
const BODY_HANDLE_OFFSET = 24;
const SPLIT_WICK_OFFSET = 12;
const WICK_SPLIT_THRESHOLD = 2 * HANDLE_RADIUS + 2;
const STROKE_WIDTH = 1.5;
const COLORS = { Bullish: "#167b69", Bearish: "#b83e60", Doji: "#6653b6" };

export const FORECAST_REACH = BODY_HANDLE_OFFSET + HANDLE_RADIUS;
export type DragTarget = PriceField | "body";

type Attachment = SeriesAttachedParameter<Time, "Candlestick">;

export class ForecastPrimitive implements ISeriesPrimitive<Time>, IPrimitivePaneRenderer {
  private attachment: Attachment | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly views: readonly IPrimitivePaneView[] = [
    { zOrder: () => "top", renderer: () => this },
  ];

  constructor(private readonly store: Store, private readonly time: UTCTimestamp) {}

  attached(attachment: Attachment) {
    this.attachment = attachment;
    this.unsubscribe = this.store.sub(candleAtom, attachment.requestUpdate);
    attachment.requestUpdate();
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
    const candle = this.store.get(candleAtom);
    if (!candle || !canPlotForecast(candle) || !this.horizontalGeometry()) return null;

    return { priceRange: { minValue: candle.low, maxValue: candle.high } };
  }

  private horizontalGeometry() {
    if (!this.attachment) return null;

    const { chart } = this.attachment;
    const timeScale = chart.timeScale();
    const x = timeScale.timeToCoordinate(this.time);
    const { width, height } = chart.paneSize();
    if (x === null || !Number.isFinite(x) || width <= 0 ||
        x + FORECAST_REACH <= 0 || x - FORECAST_REACH >= width) return null;

    const halfWidth = Math.max(3, Math.min(10, timeScale.options().barSpacing * 0.36));
    return { x, halfWidth, paneWidth: width, paneHeight: height };
  }

  private geometry() {
    const horizontal = this.horizontalGeometry();
    const candle = this.store.get(candleAtom);
    if (!horizontal || !this.attachment || !candle || !canPlotForecast(candle)) return null;

    const { series } = this.attachment;
    const { x } = horizontal;
    const open = series.priceToCoordinate(candle.open);
    const close = series.priceToCoordinate(candle.close);
    const high = series.priceToCoordinate(candle.high);
    const low = series.priceToCoordinate(candle.low);
    if (open === null || close === null || high === null || low === null ||
        ![open, close, high, low].every(Number.isFinite)) return null;

    const wickOffset = Math.abs(low - high) < WICK_SPLIT_THRESHOLD ? SPLIT_WICK_OFFSET : 0;
    const handles: { field: PriceField; label: string; x: number; y: number }[] = [
      { field: "open", label: "O", x: x - BODY_HANDLE_OFFSET, y: open },
      { field: "high", label: "H", x: x - wickOffset, y: high },
      { field: "low", label: "L", x: x + wickOffset, y: low },
      { field: "close", label: "C", x: x + BODY_HANDLE_OFFSET, y: close },
    ];
    const bodyTop = Math.min(open, close);
    const bodyBottom = Math.max(open, close);
    const height = Math.max(2, bodyBottom - bodyTop);

    return {
      ...horizontal, high, low, handles, bodyTop, bodyBottom, height,
      top: (bodyTop + bodyBottom - height) / 2,
      color: COLORS[candleDirection(candle)],
    };
  }

  hitTest(x: number, y: number): (PrimitiveHoveredItem & { externalId: DragTarget }) | null {
    const geometry = this.geometry();
    if (!geometry || x < 0 || x >= geometry.paneWidth || y < 0 || y >= geometry.paneHeight) return null;

    let nearest = HANDLE_RADIUS;
    let field: PriceField | null = null;
    for (const handle of geometry.handles) {
      const distance = Math.hypot(x - handle.x, y - handle.y);
      if (distance <= nearest) {
        nearest = distance;
        field = handle.field;
      }
    }

    if (field) {
      return {
        externalId: field,
        zOrder: "top",
        cursorStyle: "ns-resize",
        distance: nearest,
        hitTestPriority: 2,
        itemType: "marker",
      };
    }

    const halfStroke = STROKE_WIDTH / 2;
    if (Math.abs(x - geometry.x) <= geometry.halfWidth + halfStroke &&
        y >= geometry.top - halfStroke &&
        y <= geometry.top + geometry.height + halfStroke) {
      return { externalId: "body", zOrder: "top", cursorStyle: "grab" };
    }

    return null;
  }

  draw(target: Parameters<IPrimitivePaneRenderer["draw"]>[0]) {
    const geometry = this.geometry();
    if (!geometry) return;

    const { x, high, low, bodyTop, bodyBottom, handles, halfWidth, top, height, color } = geometry;
    target.useMediaCoordinateSpace(({ context }) => {
      context.strokeStyle = color;
      context.lineWidth = STROKE_WIDTH;
      context.beginPath();
      if (high !== bodyTop) {
        context.moveTo(x, high);
        context.lineTo(x, bodyTop);
      }
      if (low !== bodyBottom) {
        context.moveTo(x, low);
        context.lineTo(x, bodyBottom);
      }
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
