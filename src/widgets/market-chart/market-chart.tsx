"use client";

import { Provider } from "jotai";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { generateMarketHistory, PRICE_STEP, type MarketBar } from "@/entities/market/model/history";
import { createEditorStore } from "@/features/candle-editor/model/editor-store";
import { CandleControls } from "@/features/candle-editor/ui/candle-controls";
import { mountMarketChart } from "./mount-market-chart";

const HISTORY = generateMarketHistory();
const LATEST = HISTORY[HISTORY.length - 1];
const FIELDS = [
  ["Open", "open"],
  ["High", "high"],
  ["Low", "low"],
  ["Close", "close"],
  ["Volume", "volume"],
] as const;

const volumeFormat = new Intl.NumberFormat("en-US");

export function MarketChart() {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof mountMarketChart> | null>(null);
  const [activeBar, setActiveBar] = useState<MarketBar>(LATEST);
  const [store] = useState(() => createEditorStore({
    open: LATEST.close,
    high: LATEST.close + 8 * PRICE_STEP,
    low: LATEST.close - 4 * PRICE_STEP,
    close: LATEST.close + 4 * PRICE_STEP,
  }));

  useEffect(() => {
    if (!host.current) return;

    const mounted = mountMarketChart(host.current, HISTORY, setActiveBar, store);
    chart.current = mounted;
    return () => {
      chart.current = null;
      mounted.dispose();
    };
  }, [store]);

  return (
    <section
      aria-labelledby="instrument"
      className="min-w-0 overflow-hidden rounded-xl border border-[#263548] bg-[#101925]"
    >
      <div className="border-b border-[#263548] px-3 py-3 sm:px-5 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 id="instrument" className="font-sans text-lg font-semibold sm:text-xl">
              Demo Index
            </h1>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-200">1m</span>
          </div>
          <button
            type="button"
            onClick={() => chart.current?.resetView()}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 sm:text-sm"
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset view
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-5 gap-1 text-xs sm:flex sm:gap-7">
          {FIELDS.map(([label, key]) => (
            <div key={key} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
              <dt className="text-slate-400">{label}</dt>
              <dd className="font-mono text-slate-100 tabular-nums">
                {key === "volume" ? volumeFormat.format(activeBar[key]) : activeBar[key].toFixed(2)}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div
        ref={host}
        role="region"
        aria-label="Synthetic candlestick and volume chart"
        className="h-[clamp(20rem,65dvh,44rem)] w-full"
      />

      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#263548] px-3 py-3 text-xs text-slate-400 sm:px-5">
        <p className="flex items-center gap-2">
          <span className="flex gap-0.5" aria-hidden="true">
            <span className="h-2 w-1 rounded-xs bg-[#33c49b]" />
            <span className="h-2 w-1 rounded-xs bg-[#f47180]" />
          </span>
          Volume <span className="text-slate-500" aria-hidden="true">·</span> Time in UTC
        </p>
        <a
          href="https://www.tradingview.com/"
          className="rounded-sm underline underline-offset-2 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          TradingView Lightweight Charts™ · Copyright (c) 2025 TradingView, Inc.
        </a>
      </footer>

      <Provider store={store}>
        <CandleControls />
      </Provider>
    </section>
  );
}
