import type { Metadata } from "next";
import { SpikeEditor } from "@/features/interactive-candle-spike/spike-editor";

export const metadata: Metadata = {
  title: "Candlestick Technical Spike | CandleLab",
};

export default function SpikePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-semibold">Candlestick Technical Spike</h1>
        <p className="mt-1 text-sm font-medium">Synthetic market data</p>
      </header>
      <p className="text-sm">
        Drag the outlined candle body to move it. Drag the labeled handles to edit individual prices.
        Use the mouse wheel to zoom, drag the plot to pan, or press Escape to cancel a candle drag.
      </p>
      <SpikeEditor />
    </main>
  );
}
