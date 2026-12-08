"use client";

import { createStore, Provider, useAtomValue, useSetAtom, useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { candleDirection, PRICE_FIELDS, PRICE_STEP, type PriceField } from "./candle";
import { candleAtom, editCandleAtom } from "./editor-store";
import { mountChart } from "./mount-chart";

function Chart() {
  const host = useRef<HTMLDivElement>(null);
  const store = useStore();

  useEffect(() => {
    if (host.current) return mountChart(host.current, store);
  }, [store]);

  return (
    <div
      ref={host}
      role="region"
      aria-label="Synthetic candlestick chart"
      tabIndex={-1}
      className="h-[clamp(20rem,58vh,36rem)] w-full touch-none border border-neutral-300"
    />
  );
}

const LABELS: Record<PriceField, string> = {
  open: "Open",
  high: "High",
  low: "Low",
  close: "Close",
};

function PriceInput({ field, value }: { field: PriceField; value: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const edit = useSetAtom(editCandleAtom);
  const errorId = `spike-${field}-error`;

  function commit(input: HTMLInputElement) {
    if (draft === null) return;

    setInvalid(!edit({ type: "field", field, value: input.valueAsNumber }));
    setDraft(null);
  }

  return (
    <div className="min-w-0 text-sm">
      <label className="flex flex-col gap-1">
        {LABELS[field]}
        <input
          type="number"
          step={PRICE_STEP}
          value={draft ?? value.toFixed(2)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className="w-full rounded border border-neutral-400 px-2 py-1"
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            setInvalid(false);
          }}
          onBlur={(event) => commit(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(null);
              setInvalid(false);
            }
          }}
        />
      </label>
      {invalid && <span id={errorId}>Enter a finite price within the OHLC bounds.</span>}
    </div>
  );
}

function Controls() {
  const candle = useAtomValue(candleAtom);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-medium">Forecast candle</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {PRICE_FIELDS.map((field) => <PriceInput key={field} field={field} value={candle[field]} />)}
      </div>
      <p className="text-sm">{candleDirection(candle)} · Prices snap to 0.25 on Enter or blur.</p>
    </fieldset>
  );
}

export function SpikeEditor() {
  const [store] = useState(createStore);

  return (
    <Provider store={store}>
      <Chart />
      <Controls />
    </Provider>
  );
}
