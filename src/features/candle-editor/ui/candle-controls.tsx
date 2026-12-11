"use client";

import { useAtomValue, useSetAtom, useStore } from "jotai";
import { useId, useState } from "react";
import type { PriceField } from "@/entities/forecast-candle/model/candle";
import { PRICE_STEP } from "@/shared/lib/ohlc";
import { canPlotForecast, CHART_PRICE_LIMIT } from "../chart/chart-price-range";
import {
  candleAtom, candleDimensionsAtom, candleDirectionAtom, committedRevisionAtom, editCandleAtom,
} from "../model/editor-store";

const FIELDS = [
  ["Open", "open"], ["High", "high"], ["Low", "low"], ["Close", "close"],
] as const;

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

  return (
    <div className="min-w-0">
      <label className="flex flex-col gap-1.5 text-xs text-slate-300">
        {label}
        <input
          type="number"
          step={PRICE_STEP}
          value={activeState?.type === "draft" ? activeState.text : price.toFixed(2)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className="w-full min-w-0 rounded-md border border-slate-700 bg-[#101925] px-2.5 py-2 font-mono text-sm text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-emerald-400 aria-invalid:border-rose-400"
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
        <p className="mt-1 text-xs text-rose-300" id={errorId} role="alert">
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
  if (!candle || !dimensions) return null;

  const metrics = [
    ["Direction", direction],
    ["Body size", dimensions.bodySize.toFixed(2)],
    ["Upper wick length", dimensions.upperWickLength.toFixed(2)],
    ["Lower wick length", dimensions.lowerWickLength.toFixed(2)],
    ["Full range", dimensions.range.toFixed(2)],
  ];

  return (
    <section
      aria-labelledby={headingId}
      className="border-t border-[#263548] bg-[#121e2b] px-3 py-3 sm:px-5 sm:py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={headingId} className="font-sans text-base font-semibold">Forecast candle</h2>
        <button
          type="button"
          onClick={() => edit({ type: "reset" })}
          className="min-h-9 cursor-pointer rounded-md border border-slate-700 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 sm:text-sm"
        >
          Reset candle
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Drag the outlined body or an OHLC handle. Fields snap to {PRICE_STEP} on Enter or blur.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
        {FIELDS.map(([label, field]) => (
          <PriceInput key={field} field={field} label={label} price={candle[field]} />
        ))}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="text-slate-400">{label}</dt>
            <dd className="font-mono text-slate-100 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!canPlotForecast(candle) && (
        <p role="status" className="mt-2 text-xs text-amber-300">
          To show the candle on the chart, keep all prices within ±{CHART_PRICE_LIMIT.toLocaleString("en-US")}.
        </p>
      )}
    </section>
  );
}
