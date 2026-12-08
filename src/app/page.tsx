import type { Metadata } from "next";
import { ChartCandlestick } from "lucide-react";
import { MarketChart } from "@/widgets/market-chart/market-chart";

export const metadata: Metadata = {
  title: "CandleLab",
  description: "Explore synthetic minute candles and volume in an interactive financial chart.",
};

export default function Home() {
  return (
    <div className="min-h-dvh bg-[#0a1018] text-slate-100 [color-scheme:dark]">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-2.5 font-sans text-base font-semibold">
            <span className="rounded-md bg-emerald-400/10 p-1.5 text-emerald-400">
              <ChartCandlestick size={18} aria-hidden="true" />
            </span>
            CandleLab
          </div>
          <p className="text-right text-xs font-medium text-slate-400 sm:text-sm">
            Synthetic market data
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-8 sm:py-8">
        <MarketChart />
      </main>
    </div>
  );
}
