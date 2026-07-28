import Plot from 'react-plotly.js';
import type { GdpFactor, GdpMacroSettings } from '@landscape/shared';
import { computeFactorTotal, computeGrandTotal, computePctOfGrowthGapExplained } from '@landscape/shared';
import { ChartCard } from '../charts/ChartCard';
import type { Column } from '../charts/csv';
import { GdpGrowthBarChart } from './GdpGrowthBarChart';
import { GdpUpswingWaterfallChart } from './GdpUpswingWaterfallChart';

const TEAL = '#17A2AE';

interface FactorTotalRow {
  name: string;
  total: number;
}

const columns: Column<FactorTotalRow>[] = [
  { key: 'name', label: 'Upswing factor' },
  { key: 'total', label: 'Monetized value ($Bn)' },
];

export function GdpRollupSummary({ factors, macro }: { factors: GdpFactor[]; macro: GdpMacroSettings }) {
  const rows: FactorTotalRow[] = factors.map((f) => ({ name: f.name, total: Math.round(computeFactorTotal(f.indicators) * 100) / 100 }));
  const grandTotal = computeGrandTotal(factors);
  // The growth gap upswing factors explain is (aspirational - BAU), not (aspirational - today) — see GdpMacroHeader for the same fix.
  const pctExplained =
    macro.gdpBau2047.value !== null && macro.gdpProjection2047.value !== null
      ? computePctOfGrowthGapExplained(grandTotal, macro.gdpBau2047.value, macro.gdpProjection2047.value)
      : null;

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-accent-orange/40 bg-accent-orange/5 p-3 text-xs text-slate-text">
        <strong className="text-accent-orange">Overlap not netted out.</strong> Factors and indicators can double-count the same
        underlying income gains (e.g. enrollment and FLN both touch lifetime income). Totals below are a straight sum — review
        for overlap and use the per-indicator override if a number looks inflated.
      </div>

      <ChartCard title="Factor contributions to the growth gap" sourceKey="gdp_factor_model" data={rows} columns={columns}>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-muted">No upswing factors yet.</p>
        ) : (
          <Plot
            data={[
              {
                type: 'bar',
                x: rows.map((r) => r.name),
                y: rows.map((r) => r.total),
                marker: { color: TEAL },
              },
            ]}
            layout={{
              autosize: true,
              height: 280,
              margin: { l: 50, r: 20, t: 10, b: 80 },
              yaxis: { title: { text: '$Bn' } },
              font: { family: 'inherit', size: 11 },
            }}
            style={{ width: '100%' }}
            config={{ displayModeBar: false, responsive: true }}
          />
        )}
      </ChartCard>

      <div className="rounded-lg border border-slate-border bg-white p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">% of growth gap explained</p>
        <p className="mt-1 font-serif text-2xl font-semibold text-navy">{pctExplained !== null ? `${pctExplained.toFixed(1)}%` : '—'}</p>
        <p className="mt-1 text-xs text-slate-faint">Modeled factor total: ${grandTotal.toLocaleString(undefined, { maximumFractionDigits: 1 })}Bn</p>
      </div>

      <GdpGrowthBarChart macro={macro} grandTotalUpswingBn={grandTotal} />

      <GdpUpswingWaterfallChart factors={factors} />
    </div>
  );
}
