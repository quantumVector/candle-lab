"use client";

import { Provider } from "jotai";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPatternCandle, type Pattern } from "@/entities/candle-pattern/model/patterns";
import type { ForecastCandle } from "@/entities/forecast-candle/model/candle";
import { generateMarketHistory, PRICE_STEP, type MarketBar } from "@/entities/market/model/history";
import { CHART_PRICE_LIMIT } from "@/features/candle-editor/chart/chart-price-range";
import type { ForecastVisibility } from "@/features/candle-editor/chart/forecast-primitive";
import { committedOpenAtom, createEditorStore, editCandleAtom } from "@/features/candle-editor/model/editor-store";
import { CandleControls } from "@/features/candle-editor/ui/candle-controls";
import { PatternDragPreview, PatternPicker } from "@/features/pattern-library/ui/pattern-picker";
import { usePatternDrag } from "@/features/pattern-library/ui/use-pattern-drag";
import { candleDirectionColors } from "@/shared/ui/dashboard-theme";
import { mountMarketChart } from "./mount-market-chart";

const HISTORY = generateMarketHistory();
const LATEST = HISTORY[HISTORY.length - 1];
const FIELDS = [
  ["Open", "open"], ["High", "high"], ["Low", "low"], ["Close", "close"], ["Volume", "volume"],
] as const;

const numberFormat = new Intl.NumberFormat("en-US");
const visibilityMessages = {
  visible: "",
  "outside-view": "Forecast outside this view. Use Reset view.",
  "outside-price-range": `Forecast outside the chart price range (±${numberFormat.format(CHART_PRICE_LIMIT)}). Edit prices to show it.`,
} satisfies Record<ForecastVisibility, string>;

export function MarketChart({ probabilities }: { probabilities: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof mountMarketChart> | null>(null);
  const [activeBar, setActiveBar] = useState<MarketBar>(LATEST);
  const [visibility, setVisibility] = useState<ForecastVisibility>("visible");
  const [selectedPattern, setSelectedPattern] = useState<Pattern | null>(null);
  const [patternError, setPatternError] = useState("");
  const [store] = useState(() => createEditorStore({
    open: LATEST.close,
    high: LATEST.close + 8 * PRICE_STEP,
    low: LATEST.close - 4 * PRICE_STEP,
    close: LATEST.close + 4 * PRICE_STEP,
  }));

  function applyPattern(candle: ForecastCandle) {
    store.set(editCandleAtom, { type: "apply", candle });
    setPatternError("");
  }

  function applySelectedPattern(pattern: Pattern) {
    const open = store.get(committedOpenAtom);
    const candle = open === null ? null : createPatternCandle(pattern.id, open);
    if (candle) applyPattern(candle);
    else setPatternError("This pattern exceeds the supported price range at the current Open.");
  }

  const patternDrag = usePatternDrag(
    (x, y) => chart.current?.patternDropTargetAt(x, y) ?? null,
    applyPattern,
  );

  useEffect(() => {
    if (!host.current) return;

    const mounted = mountMarketChart(host.current, HISTORY, setActiveBar, store, setVisibility);
    chart.current = mounted;
    return () => {
      chart.current = null;
      mounted.dispose();
    };
  }, [store]);

  return (
    <div className="grid items-start gap-2 sm:gap-3 min-[62rem]:grid-cols-[minmax(0,1fr)_clamp(296px,24vw,344px)]">
      <section aria-labelledby="instrument" className="dashboard-panel overflow-hidden">
        <div className="border-b border-(--dashboard-border) px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 id="instrument" className="text-[19px] font-semibold tracking-tight sm:text-[23px]">
                Demo Index
              </h1>
              <span className="rounded-sm border border-[#304159] bg-[#1c2a3c] px-1.5 py-0.5 font-mono text-[11px] text-(--dashboard-muted)">1m</span>
            </div>
            <button
              type="button"
              onClick={() => {
                patternDrag.cancel();
                chart.current?.resetView();
              }}
              className="dashboard-button shrink-0"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset view
            </button>
          </div>
          <dl aria-label="Historical OHLCV" className="mt-2 grid grid-cols-5 gap-1 sm:mt-2.5 sm:grid-cols-[repeat(5,minmax(0,72px))] sm:gap-3">
            {FIELDS.map(([label, key]) => (
              <div key={key}>
                <dt className="text-[11px] text-(--dashboard-muted)">{label}</dt>
                <dd className="font-mono text-xs tracking-tight tabular-nums sm:text-[13px]">
                  {key === "volume" ? numberFormat.format(activeBar[key]) : activeBar[key].toFixed(2)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          ref={host}
          role="region"
          aria-label="Synthetic candlestick and volume chart"
          className="h-[clamp(16.5rem,40svh,25rem)] w-full bg-(--dashboard-plot) font-mono sm:h-[clamp(24rem,49svh,30rem)] min-[62rem]:h-[clamp(28rem,66svh,39rem)]"
        />

        <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-t border-(--dashboard-border) px-3 py-1.5 text-[11px] text-(--dashboard-muted) sm:gap-x-4 sm:px-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="flex gap-0.5" aria-hidden="true">
              <span className="h-2 w-1" style={{ backgroundColor: candleDirectionColors.Bullish }} />
              <span className="h-2 w-1" style={{ backgroundColor: candleDirectionColors.Bearish }} />
            </span>
            Volume
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 border border-dashed border-(--dashboard-accent)" />
            Forecast slot
          </span>
          <span className="ml-auto">Time in UTC</span>
        </div>
        <p role="status" className={visibility === "visible" ? "sr-only" : "border-t border-(--dashboard-border) px-3 py-2 text-xs text-(--dashboard-warning) sm:px-4"}>
          {visibilityMessages[visibility]}
        </p>
      </section>

      <aside aria-label="Candle tools" className="grid min-w-0 gap-2 sm:gap-3">
        <PatternPicker
          selected={selectedPattern}
          onSelect={(pattern) => {
            patternDrag.cancel();
            setSelectedPattern(pattern);
            setPatternError("");
          }}
          onApply={applySelectedPattern}
          drag={patternDrag}
          error={patternError}
        />
        <Provider store={store}>
          <CandleControls />
        </Provider>
        {probabilities}
      </aside>
      {patternDrag.preview && <PatternDragPreview preview={patternDrag.preview} />}
    </div>
  );
}
