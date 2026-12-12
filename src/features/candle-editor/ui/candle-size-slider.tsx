"use client";

import { useAtomValue, useStore } from "jotai";
import { useCallback, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { CandleDimensions, CandleEdit } from "@/entities/forecast-candle/model/candle";
import { PRICE_STEP } from "@/shared/lib/ohlc";
import { candleDimensionsAtom, committedRevisionAtom, editCandleAtom } from "../model/editor-store";
import { sliderMaximum, sliderPosition, sliderSize, sliderTrackMaximum, usesProjectedRange } from "../model/slider-range";

type Size = Exclude<keyof CandleDimensions, "range">;
type InputSource = { kind: "pointer" } | { kind: "keyboard"; keys: Set<string> };
type Interaction = InputSource & {
  revision: number;
  maximum: number;
};

const controls = {
  bodySize: { label: "Body size", edit: (size: number): CandleEdit => ({ type: "resize-body", size }) },
  upperWickLength: { label: "Upper wick length", edit: (length: number): CandleEdit => ({ type: "resize-upper-wick", length }) },
  lowerWickLength: { label: "Lower wick length", edit: (length: number): CandleEdit => ({ type: "resize-lower-wick", length }) },
} satisfies Record<Size, { label: string; edit: (size: number) => CandleEdit }>;

const rangeDeltas: Readonly<Partial<Record<string, number>>> = {
  ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10,
};

function rangeKey(key: string): boolean {
  return key === "Home" || key === "End" || Object.hasOwn(rangeDeltas, key);
}

export function CandleSizeSlider({ dimension, size }: { dimension: Size; size: number }) {
  const id = useId();
  const store = useStore();
  const revision = useAtomValue(committedRevisionAtom);
  const interaction = useRef<Interaction | null>(null);
  const pointerId = useRef<number | null>(null);
  const applyingSize = useRef(false);
  const [heldMaximum, setHeldMaximum] = useState<number | null>(null);
  const [errorRevision, setErrorRevision] = useState<number | null>(null);
  const maximum = heldMaximum !== null && size <= heldMaximum ? heldMaximum : sliderMaximum(size);
  const invalid = errorRevision === revision;
  const control = controls[dimension];
  const style: CSSProperties & { "--range-fill": string } = { "--range-fill": `${size / maximum * 100}%` };

  const finishInteraction = useCallback(() => {
    interaction.current = null;
    setHeldMaximum(null);
  }, []);

  useLayoutEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    function finishPointer(event: PointerEvent) {
      if (event.pointerId !== pointerId.current) return;
      pointerId.current = null;
      if (interaction.current?.kind === "pointer") finishInteraction();
    }
    function invalidateSupersededRange() {
      const active = interaction.current;
      if (!active || applyingSize.current) return;
      const currentSize = store.get(candleDimensionsAtom)?.[dimension] ?? 0;
      if (store.get(committedRevisionAtom) !== active.revision || currentSize > active.maximum) {
        // Keep tracking a cancelled pointer until release so its native input is ignored.
        finishInteraction();
      }
    }
    const unsubscribeRevision = store.sub(committedRevisionAtom, invalidateSupersededRange);
    const unsubscribeDimensions = store.sub(candleDimensionsAtom, invalidateSupersededRange);
    window.addEventListener("pointerup", finishPointer, { capture: true, signal });
    window.addEventListener("pointercancel", finishPointer, { capture: true, signal });
    // A native range drag can still emit input after the window regains focus.
    window.addEventListener("blur", finishInteraction, { signal });
    return () => {
      listeners.abort();
      unsubscribeRevision();
      unsubscribeDimensions();
      pointerId.current = null;
      finishInteraction();
    };
  }, [dimension, finishInteraction, store]);

  function begin(source: InputSource, input: HTMLInputElement): Interaction {
    const currentSize = store.get(candleDimensionsAtom)?.[dimension] ?? size;
    const maximum = sliderMaximum(currentSize);
    // Focus can commit a price draft before the native range default action.
    input.max = String(sliderTrackMaximum(maximum));
    input.value = String(sliderPosition(currentSize, maximum));
    const active = { ...source, maximum, revision: store.get(committedRevisionAtom) };
    interaction.current = active;
    setHeldMaximum(maximum);
    return active;
  }

  function finishKeyboard() {
    if (interaction.current?.kind === "keyboard") finishInteraction();
  }

  function applySize(next: number) {
    const active = interaction.current;
    const currentRevision = store.get(committedRevisionAtom);
    if (active && active.revision !== currentRevision) return;
    applyingSize.current = true;
    try {
      const accepted = store.set(editCandleAtom, { type: "field", edit: control.edit(next) });
      const resultingRevision = store.get(committedRevisionAtom);
      if (active) active.revision = resultingRevision;
      setErrorRevision(accepted ? null : resultingRevision);
    } finally {
      applyingSize.current = false;
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2">
      <dt className="text-xs text-(--dashboard-muted)"><label htmlFor={id}>{control.label}</label></dt>
      <dd className="contents">
        <span className="font-mono text-xs tabular-nums">{size.toFixed(2)}</span>
        <input
          id={id}
          type="range"
          min={0}
          max={sliderTrackMaximum(maximum)}
          step={PRICE_STEP}
          value={sliderPosition(size, maximum)}
          aria-valuenow={size}
          aria-valuemax={maximum}
          aria-valuetext={`${size.toFixed(2)} price units`}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className="dashboard-range col-span-2 rounded-sm"
          style={style}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            if (interaction.current) {
              event.preventDefault();
              return;
            }
            event.currentTarget.focus({ preventScroll: true });
            // A fresh press can replace a cancelled pointer whose release happened off-tab.
            pointerId.current = event.pointerId;
            begin({ kind: "pointer" }, event.currentTarget);
          }}
          onKeyDown={(event) => {
            if (!rangeKey(event.key)) return;
            const key = event.code || event.key;
            const current = interaction.current;
            if (current?.kind === "pointer" || (event.repeat && !current?.keys.has(key))) {
              event.preventDefault();
              return;
            }
            const active = current ?? begin({ kind: "keyboard", keys: new Set() }, event.currentTarget);
            if (active.kind === "keyboard") active.keys.add(key);
            const projected = usesProjectedRange(active.maximum);
            if (!projected && pointerId.current === null) return;

            // A cancelled native drag can still dispatch input while a new keyboard edit runs.
            event.preventDefault();
            const currentSize = store.get(candleDimensionsAtom)?.[dimension] ?? size;
            const delta = rangeDeltas[event.key] ?? 0;
            const increment = !projected && Math.abs(delta) === 10 ?
              Math.sign(delta) * Math.max(PRICE_STEP, active.maximum / 10) : delta * PRICE_STEP;
            const next = event.key === "Home" ? 0 : event.key === "End" ? active.maximum :
              currentSize + increment;
            applySize(Math.max(0, Math.min(active.maximum, next)));
          }}
          onKeyUp={(event) => {
            const active = interaction.current;
            if (active?.kind === "keyboard" && active.keys.delete(event.code || event.key) && active.keys.size === 0) {
              finishInteraction();
            }
          }}
          onBlur={finishKeyboard}
          onChange={(event) => {
            const active = interaction.current;
            if (pointerId.current !== null && active?.kind !== "pointer") return;
            applySize(sliderSize(event.currentTarget.valueAsNumber, active?.maximum ?? maximum));
          }}
        />
      </dd>
      {invalid && (
        <dd id={`${id}-error`} role="alert" className="col-span-2 text-xs text-(--dashboard-invalid)">
          This size exceeds the supported OHLC range.
        </dd>
      )}
    </div>
  );
}
