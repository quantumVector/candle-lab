"use client";

import { useAtomValue, useSetAtom, useStore } from "jotai";
import { ArrowUpDown } from "lucide-react";
import { useId, useState, type CSSProperties, type PointerEvent } from "react";
import type { PriceField } from "@/entities/forecast-candle/model/candle";
import { PRICE_STEP } from "@/shared/lib/ohlc";
import { candleDirectionColors } from "@/shared/ui/dashboard-theme";
import {
  candleAtom, candleDimensionsAtom, candleDirectionAtom, committedRevisionAtom, editCandleAtom,
} from "../model/editor-store";
import { CandleSizeSlider } from "./candle-size-slider";

const FIELDS = [
  ["Open", "open"], ["High", "high"], ["Low", "low"], ["Close", "close"],
] as const;
const directionSymbols = { Bullish: "↑", Bearish: "↓", Doji: "−" } as const;

function preservePriceDraft(event: PointerEvent<HTMLButtonElement>) {
  // The button's Store command gets the first chance to supersede the pending draft.
  if (event.isPrimary && event.button === 0) event.preventDefault();
}

type PriceInputState = { revision: number } & (
  { type: "draft"; text: string } | { type: "invalid" }
);

function PriceInput({ field, label, price }: { field: PriceField; label: string; price: number }) {
  const [state, setState] = useState<PriceInputState | null>(null);
  const revision = useAtomValue(committedRevisionAtom);
  const store = useStore();
  const errorId = useId();
  const activeState = state?.revision === revision ? state : null;
  const invalid = activeState?.type === "invalid";
  const formattedPrice = price.toFixed(2);
  const fieldStyle: CSSProperties & { "--price-text-width": string } = {
    "--price-text-width": `${formattedPrice.length + 1}ch`,
  };

  return (
    <div className="dashboard-price-field font-mono" style={fieldStyle}>
      <label className="flex flex-col gap-1 font-sans text-xs text-(--dashboard-muted)">
        {label}
        <input
          type="number"
          step={PRICE_STEP}
          value={activeState?.type === "draft" ? activeState.text : formattedPrice}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className="dashboard-input px-2 font-mono tabular-nums"
          onChange={(event) => {
            setState({ type: "draft", text: event.currentTarget.value, revision: store.get(committedRevisionAtom) });
          }}
          onBlur={(event) => {
            if (state?.type !== "draft") return;
            // The Store can commit a chart edit before React renders the new revision.
            const currentRevision = store.get(committedRevisionAtom);
            if (state.revision !== currentRevision) {
              setState(null);
              return;
            }
            const accepted = store.set(editCandleAtom, {
              type: "field",
              edit: { type: "set-price", field, price: event.currentTarget.valueAsNumber },
            });
            setState(accepted ? null : { type: "invalid", revision: currentRevision });
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
            if (event.key === "Escape" && !event.defaultPrevented) setState(null);
          }}
        />
      </label>
      {invalid && (
        <p className="mt-1 font-sans text-xs text-(--dashboard-invalid)" id={errorId} role="alert">
          Enter a representable price within the OHLC bounds.
        </p>
      )}
    </div>
  );
}

export function CandleControls() {
  const headingId = useId();
  const candle = useAtomValue(candleAtom);
  const direction = useAtomValue(candleDirectionAtom);
  const dimensions = useAtomValue(candleDimensionsAtom);
  const edit = useSetAtom(editCandleAtom);
  const revision = useAtomValue(committedRevisionAtom);
  const [directionErrorRevision, setDirectionErrorRevision] = useState<number | null>(null);
  if (!candle || !dimensions || !direction) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="dashboard-panel px-3 py-3 sm:px-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-[15px] font-semibold">Candle Editor</h2>
        <button
          type="button"
          onPointerDown={preservePriceDraft}
          onClick={() => edit({ type: "reset" })}
          className="dashboard-button dashboard-button-quiet"
        >
          Reset candle
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 border-b border-(--dashboard-border) pb-2.5">
        <dl>
          <dt className="text-[11px] text-(--dashboard-muted)">Direction</dt>
          <dd className="text-[13px] font-semibold" style={{ color: candleDirectionColors[direction] }}>
            <span aria-hidden="true">{directionSymbols[direction]}</span>{" "}<span>{direction}</span>
          </dd>
        </dl>
        <button
          type="button"
          className="dashboard-button"
          onPointerDown={preservePriceDraft}
          onClick={(event) => {
            const accepted = edit({ type: "field", edit: { type: "toggle-direction" } });
            setDirectionErrorRevision(accepted ? null : revision);
            if (accepted) event.currentTarget.focus({ preventScroll: true });
          }}
        >
          <ArrowUpDown size={14} aria-hidden="true" />
          Toggle direction
        </button>
      </div>
      {directionErrorRevision === revision && (
        <p role="alert" className="mt-1 text-xs text-(--dashboard-invalid)">The new direction exceeds the supported OHLC range.</p>
      )}
      <div className="mt-2.5 flex flex-wrap gap-x-2.5 gap-y-2">
        {FIELDS.map(([label, field]) => (
          <PriceInput key={field} field={field} label={label} price={candle[field]} />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-(--dashboard-muted)">Prices snap to {PRICE_STEP} on Enter or blur.</p>
      <dl className="mt-2.5 grid gap-1 border-t border-(--dashboard-border) pt-2">
        <CandleSizeSlider dimension="bodySize" size={dimensions.bodySize} />
        <CandleSizeSlider dimension="upperWickLength" size={dimensions.upperWickLength} />
        <CandleSizeSlider dimension="lowerWickLength" size={dimensions.lowerWickLength} />
        <div className="flex items-baseline justify-between gap-2 border-t border-(--dashboard-border) pt-2 text-xs">
          <dt className="text-(--dashboard-muted)">Full range</dt>
          <dd className="font-mono tabular-nums">{dimensions.range.toFixed(2)}</dd>
        </div>
      </dl>
    </section>
  );
}
