import Plot from 'react-plotly.js';
import type { GdpFactor } from '@landscape/shared';
import { computeFactorTotal, computeGrandTotal } from '@landscape/shared';
import { ChartCard } from '../charts/ChartCard';
import type { Column } from '../charts/csv';

const NAVY = '#0A2E4C';
const TEAL = '#17A2AE';
const BAD = '#B4502F';

interface WaterfallRow {
  step: string;
  valueBn: number;
}

const columns: Column<WaterfallRow>[] = [
  { key: 'step', label: 'Step' },
  { key: 'valueBn', label: 'Value ($Bn)' },
];

/** Waterfall of the modelled upswing itself — how each factor's monetized contribution adds up to the total upswing. Deliberately excludes the BAU GDP baseline: at ~$24,000Bn it would dwarf the $20-400Bn factor contributions and make them invisible on a shared axis. */
export function GdpUpswingWaterfallChart({ factors }: { factors: GdpFactor[] }) {
  const factorTotals = factors.map((f) => ({ name: f.name, total: computeFactorTotal(f.indicators) }));
  const grandTotal = computeGrandTotal(factors);

  if (factorTotals.length === 0) {
    return <div className="rounded-lg border border-slate-border bg-white p-4 text-xs text-slate-muted">No upswing factors yet.</div>;
  }

  const x = [...factorTotals.map((f) => f.name), 'Total modelled upswing'];
  const y = [...factorTotals.map((f) => f.total), grandTotal];
  const measure: ('relative' | 'total')[] = [...factorTotals.map(() => 'relative' as const), 'total'];

  const rows: WaterfallRow[] = x.map((step, i) => ({ step, valueBn: y[i] }));

  return (
    <ChartCard title="How the total upswing breaks down by factor" sourceKey="gdp_factor_model" data={rows} columns={columns}>
      <Plot
        data={[
          {
            type: 'waterfall',
            orientation: 'v',
            x,
            y,
            measure,
            increasing: { marker: { color: TEAL } },
            decreasing: { marker: { color: BAD } },
            totals: { marker: { color: NAVY } },
            connector: { line: { color: '#DFE7EC', dash: 'dot', width: 1 } },
            text: y.map((v) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}Bn`),
            textposition: 'outside',
            hovertemplate: '%{x}<br>$%{y:,.2f}Bn<extra></extra>',
          } as any,
        ]}
        layout={{
          autosize: true,
          height: 340,
          margin: { l: 60, r: 20, t: 20, b: 100 },
          yaxis: { title: { text: '$Bn' } },
          font: { family: 'inherit', size: 11 },
          showlegend: false,
        }}
        style={{ width: '100%' }}
        config={{ displayModeBar: false, responsive: true }}
      />
    </ChartCard>
  );
}
