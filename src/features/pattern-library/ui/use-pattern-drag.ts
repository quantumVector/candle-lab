"use client";

import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { createPatternCandle, type Pattern } from "@/entities/candle-pattern/model/patterns";
import type { ForecastCandle } from "@/entities/forecast-candle/model/candle";
import { canPlotForecast } from "@/features/candle-editor/chart/chart-price-range";

export type PatternDropTarget = {
  left: number;
  top: number;
  width: number;
  height: number;
  price: number | null;
};

type Drag = {
  source: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  pattern: Pattern;
  moved: boolean;
};

function placeableCandle(pattern: Pattern, target: PatternDropTarget | null): ForecastCandle | null {
  if (target?.price == null) return null;
  const candle = createPatternCandle(pattern.id, target.price);
  return candle && canPlotForecast(candle) ? candle : null;
}

export function usePatternDrag(
  targetAt: (x: number, y: number) => PatternDropTarget | null,
  apply: (candle: ForecastCandle) => void,
) {
  const active = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{
    pattern: Pattern;
    x: number;
    y: number;
    target: PatternDropTarget | null;
    canDrop: boolean;
  } | null>(null);

  const release = useCallback(() => {
    const drag = active.current;
    active.current = null;
    if (drag?.source.hasPointerCapture(drag.pointerId)) {
      drag.source.releasePointerCapture(drag.pointerId);
    }
  }, []);

  const cancel = useCallback(() => {
    if (!active.current) return;
    release();
    setPreview(null);
  }, [release]);

  useLayoutEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && active.current) {
        event.preventDefault();
        cancel();
      }
    }, { capture: true, signal });
    window.addEventListener("blur", cancel, { signal });
    window.addEventListener("resize", cancel, { signal });
    window.addEventListener("scroll", cancel, { capture: true, passive: true, signal });
    return () => {
      listeners.abort();
      // A cached route can be hidden and later reactivated with its React state intact.
      cancel();
    };
  }, [cancel]);

  function owns(event: PointerEvent<HTMLElement>) {
    const drag = active.current;
    return drag?.pointerId === event.pointerId && drag.source === event.currentTarget ? drag : null;
  }

  function moved(drag: Drag, event: PointerEvent<HTMLElement>) {
    return drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 5;
  }

  return {
    preview,
    cancel,
    start(event: PointerEvent<HTMLElement>, pattern: Pattern) {
      if (active.current || !event.isPrimary || event.button !== 0) return;
      const source = event.currentTarget;
      try {
        source.setPointerCapture(event.pointerId);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
        return;
      }
      // Keep a focused price draft pending until a successful Store command.
      event.preventDefault();
      active.current = {
        source, pointerId: event.pointerId, pattern,
        startX: event.clientX, startY: event.clientY, moved: false,
      };
    },
    move(event: PointerEvent<HTMLElement>) {
      const drag = owns(event);
      if (!drag) return;
      if (!drag.source.hasPointerCapture(drag.pointerId)) {
        cancel();
        return;
      }
      if (!moved(drag, event)) return;
      drag.moved = true;
      const { clientX: x, clientY: y } = event;
      const target = targetAt(x, y);
      setPreview({ pattern: drag.pattern, x, y, target, canDrop: placeableCandle(drag.pattern, target) !== null });
    },
    end(event: PointerEvent<HTMLElement>) {
      const drag = owns(event);
      if (!drag) return;
      const candle = drag.source.hasPointerCapture(drag.pointerId) && moved(drag, event)
        ? placeableCandle(drag.pattern, targetAt(event.clientX, event.clientY))
        : null;
      cancel();
      if (candle) apply(candle);
    },
    pointerCancel(event: PointerEvent<HTMLElement>) {
      if (owns(event)) cancel();
    },
    lostCapture(event: PointerEvent<HTMLElement>) {
      const drag = owns(event);
      if (drag && !drag.source.hasPointerCapture(drag.pointerId)) cancel();
    },
  };
}
