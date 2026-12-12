import { isProbabilityDistribution, type ProbabilityDistribution } from "@/entities/probability/model/distribution";
import { candleDirectionColors } from "@/shared/ui/dashboard-theme";

const outcomes = [
  { key: "up", label: "UP", symbol: "↑", color: candleDirectionColors.Bullish },
  { key: "down", label: "DOWN", symbol: "↓", color: candleDirectionColors.Bearish },
  { key: "flat", label: "FLAT", symbol: "−", color: candleDirectionColors.Doji },
] as const;

const format = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });

export function ProbabilityPanel({ distribution }: { distribution: ProbabilityDistribution }) {
  const valid = isProbabilityDistribution(distribution);

  return (
    <section aria-labelledby="probabilities" className="dashboard-panel px-3 py-3 sm:px-3.5">
      <h2 id="probabilities" className="text-[15px] font-semibold">Probabilities</h2>
      <p className="mt-0.5 text-xs text-(--dashboard-muted)">Illustrative demo data</p>
      {valid ? (
        <>
          <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-xs" aria-hidden="true">
            {outcomes.map(({ key, color }) => (
              <span key={key} style={{ backgroundColor: color, flexGrow: distribution[key], flexBasis: 0 }} />
            ))}
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-2">
            {outcomes.map(({ key, label, symbol, color }) => (
              <div key={key}>
                <dt className="text-[11px] text-(--dashboard-muted)">
                  <span aria-hidden="true" style={{ color }}>{symbol}</span>{" "}{label}
                </dt>
                <dd className="font-mono text-base font-semibold tabular-nums">{format.format(distribution[key] / 100)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p role="status" className="mt-2.5 text-xs text-(--dashboard-warning)">Probability distribution unavailable.</p>
      )}
      <p className="mt-2 border-t border-(--dashboard-border) pt-2 text-[11px] text-(--dashboard-muted)">
        Not a market forecast
      </p>
    </section>
  );
}
