import { ChartCandlestick, Database } from "lucide-react";
import { demoDistribution } from "@/entities/probability/model/demo-distribution";
import { MarketChart } from "@/widgets/market-chart/market-chart";
import { ProbabilityPanel } from "@/widgets/probability-panel/probability-panel";
import { createPageMetadata } from "./page-metadata";

export const metadata = createPageMetadata(
  "/",
  "CandleLab | Interactive Candlestick Editor",
  "Explore synthetic OHLCV charts, place candlestick patterns, and edit the next candle directly on the chart or with synchronized price controls.",
);

export default function Home() {
  return (
    <div className="dashboard min-h-dvh font-sans">
      <header className="border-b border-(--dashboard-border)">
        <div className="mx-auto flex min-h-12 max-w-[1536px] items-center justify-between gap-2.5 px-2.5 sm:min-h-13 sm:px-6">
          <div className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-[5px] bg-[#1a2b3e] text-(--dashboard-accent)">
              <ChartCandlestick size={17} aria-hidden="true" />
            </span>
            CandleLab
          </div>
          <p className="flex items-center gap-1.5 text-xs text-(--dashboard-muted)">
            <Database size={13} aria-hidden="true" className="shrink-0" />
            Synthetic market data
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-[1536px] px-2.5 pt-2 pb-3 sm:px-6 sm:pt-4">
        <MarketChart probabilities={<ProbabilityPanel distribution={demoDistribution} />} />
        <footer className="mt-3 text-[11px] text-(--dashboard-muted)">
          <a href="https://www.tradingview.com/" className="rounded-sm underline underline-offset-2 hover:text-(--dashboard-text)">
            TradingView Lightweight Charts™ · Copyright (c) 2025 TradingView, Inc.
          </a>
        </footer>
      </main>
    </div>
  );
}
