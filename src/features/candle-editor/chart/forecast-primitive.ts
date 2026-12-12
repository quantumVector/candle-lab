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
import { candleDirectionColors } from "@/shared/ui/dashboard-theme";
import { candleAtom } from "../model/editor-store";
import { canPlotForecast } from "./chart-price-range";

const HANDLE_RADIUS = 7;
const BODY_HANDLE_OFFSET = 24;
const SPLIT_WICK_OFFSET = 12;
const WICK_SPLIT_THRESHOLD = 2 * HANDLE_RADIUS + 2;
const STROKE_WIDTH = 1.5;
const SLOT_HALF_WIDTH = 15;

export const FORECAST_REACH = BODY_HANDLE_OFFSET + HANDLE_RADIUS;
export type DragTarget = PriceField | "body";
export type ForecastVisibility = "visible" | "outside-view" | "outside-price-range";

type Attachment = SeriesAttachedParameter<Time, "Candlestick">;

export class ForecastPrimitive implements ISeriesPrimitive<Time>, IPrimitivePaneRenderer {
  private attachment: Attachment | null = null;
  private unsubscribe: (() => void) | null = null;
  private visibility: ForecastVisibility | null = null;
  private readonly views: readonly IPrimitivePaneView[] = [
    {
      zOrder: () => "normal",
      renderer: () => ({
        draw() {},
        drawBackground: (target) => this.drawSlot(target),
      }),
    },
    { zOrder: () => "top", renderer: () => this },
  ];

  constructor(
    private readonly store: Store,
    private readonly time: UTCTimestamp,
    private readonly onVisibilityChange: (visibility: ForecastVisibility) => void,
    private readonly plotBackground: string,
    private readonly slotColor: string,
  ) {}

  attached(attachment: Attachment) {
    this.attachment = attachment;
    this.unsubscribe = this.store.sub(candleAtom, attachment.requestUpdate);
    attachment.requestUpdate();
  }

  detached() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.attachment = null;
    this.visibility = null;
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
      color: candleDirectionColors[candleDirection(candle)],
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

  private drawSlot(target: Parameters<IPrimitivePaneRenderer["draw"]>[0]) {
    const horizontal = this.horizontalGeometry();
    if (!horizontal) return;
    const { x, paneWidth, paneHeight } = horizontal;
    if (x + SLOT_HALF_WIDTH <= 0 || x - SLOT_HALF_WIDTH >= paneWidth) return;

    target.useMediaCoordinateSpace(({ context }) => {
      context.save();
      context.globalAlpha = 0.07;
      context.fillStyle = this.slotColor;
      context.fillRect(x - SLOT_HALF_WIDTH, 0, SLOT_HALF_WIDTH * 2, paneHeight);
      context.globalAlpha = 0.55;
      context.strokeStyle = this.slotColor;
      context.setLineDash([3, 4]);
      context.beginPath();
      context.moveTo(Math.floor(x) + 0.5, 0);
      context.lineTo(Math.floor(x) + 0.5, paneHeight);
      context.stroke();
      context.restore();
    });
  }

  private publishVisibility(visibility: ForecastVisibility) {
    if (this.visibility === visibility) return;
    this.visibility = visibility;
    const attachment = this.attachment;
    // Paint observes the final geometry after the chart's scale and layout updates.
    queueMicrotask(() => {
      if (attachment && this.attachment === attachment && this.visibility === visibility) {
        this.onVisibilityChange(visibility);
      }
    });
  }

  private isInViewport(geometry: NonNullable<ReturnType<ForecastPrimitive["geometry"]>>): boolean {
    const { x, high, low, halfWidth, top, height, handles, paneWidth, paneHeight } = geometry;
    const stroke = STROKE_WIDTH / 2;
    const intersects = (left: number, right: number, top: number, bottom: number) =>
      left < paneWidth && right > 0 && top < paneHeight && bottom > 0;

    return intersects(x - halfWidth - stroke, x + halfWidth + stroke, top - stroke, top + height + stroke) ||
      intersects(x - stroke, x + stroke, high, low) ||
      handles.some((handle) => {
        const dx = Math.max(0, -handle.x, handle.x - paneWidth);
        const dy = Math.max(0, -handle.y, handle.y - paneHeight);
        return Math.hypot(dx, dy) < HANDLE_RADIUS ||
          intersects(Math.min(x, handle.x), Math.max(x, handle.x), handle.y - stroke, handle.y + stroke);
      });
  }

  draw(target: Parameters<IPrimitivePaneRenderer["draw"]>[0]) {
    const candle = this.store.get(candleAtom);
    const geometry = this.geometry();
    if (candle && !canPlotForecast(candle)) {
      this.publishVisibility("outside-price-range");
    } else if (!geometry || !this.isInViewport(geometry)) {
      this.publishVisibility("outside-view");
    } else {
      this.publishVisibility("visible");
    }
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

      context.fillStyle = this.plotBackground;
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
        context.fillStyle = this.plotBackground;
        context.fillText(handle.label, handle.x, handle.y);
      }
    });
  }
}
