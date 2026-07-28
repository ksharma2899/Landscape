import Plot from 'react-plotly.js';
import type { GdpMacroSettings } from '@landscape/shared';
import { computeCagr } from '@landscape/shared';
import { ChartCard } from '../charts/ChartCard';
import type { Column } from '../charts/csv';

const NAVY = '#0A2E4C';
const TEAL = '#17A2AE';

interface GrowthRow {
  year: string;
  bauGdpBn: number;
  totalUpswingBn: number;
  totalGdpBn: number;
}

const columns: Column<GrowthRow>[] = [
  { key: 'year', label: 'Year' },
  { key: 'bauGdpBn', label: 'BAU GDP ($Bn)' },
  { key: 'totalUpswingBn', label: 'Total modelled upswing ($Bn)' },
  { key: 'totalGdpBn', label: 'GDP incl. upswing ($Bn)' },
];

/**
 * GDP today -> GDP {targetYear}, with the {targetYear} bar split into the BAU
 * baseline (navy, same color as the "today" bar) and the total modelled
 * upswing (teal) stacked on top — so the chart reads as "this much growth is
 * already assumed, this much is what the model adds." The dotted connector
 * plus its CAGR annotation reflects the growth rate implied by reaching the
 * WITH-upswing total, not just the BAU baseline.
 */
export function GdpGrowthBarChart({ macro, grandTotalUpswingBn }: { macro: GdpMacroSettings; grandTotalUpswingBn: number }) {
  const gdpToday = macro.gdpToday.value;
  const bauGdp = macro.gdpBau2047.value;

  if (gdpToday === null || bauGdp === null) {
    return (
      <div className="rounded-lg border border-slate-border bg-white p-4 text-xs text-slate-muted">
        Set "GDP today" and research/set "GDP BAU {macro.targetYear}" above to see the growth chart.
      </div>
    );
  }

  const totalGdp = bauGdp + grandTotalUpswingBn;
  const currentYear = new Date().getFullYear();
  const years = macro.targetYear - currentYear;
  const totalCagr = years > 0 ? computeCagr(gdpToday, totalGdp, currentYear, macro.targetYear) : null;

  const rows: GrowthRow[] = [
    { year: String(currentYear), bauGdpBn: gdpToday, totalUpswingBn: 0, totalGdpBn: gdpToday },
    { year: String(macro.targetYear), bauGdpBn: bauGdp, totalUpswingBn: grandTotalUpswingBn, totalGdpBn: totalGdp },
  ];

  const xCategories = [String(currentYear), String(macro.targetYear)];

  return (
    <ChartCard title={`GDP ${currentYear} → ${macro.targetYear}, BAU vs. modelled upswing`} sourceKey="gdp_factor_model" data={rows} columns={columns}>
      <Plot
        data={[
          {
            type: 'bar',
            name: 'GDP (BAU)',
            x: xCategories,
            y: [gdpToday, bauGdp],
            marker: { color: NAVY },
            text: [gdpToday, bauGdp].map((v) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}Bn`),
            textposition: 'inside',
            insidetextfont: { color: '#fff' },
            hovertemplate: '%{x}<br>BAU GDP: $%{y:,.0f}Bn<extra></extra>',
          },
          {
            type: 'bar',
            name: 'Total modelled upswing',
            x: [String(macro.targetYear)],
            y: [grandTotalUpswingBn],
            marker: { color: TEAL },
            text: [`+$${grandTotalUpswingBn.toLocaleString(undefined, { maximumFractionDigits: 1 })}Bn`],
            textposition: 'outside',
            hovertemplate: `%{x}<br>Total upswing: $%{y:,.2f}Bn<extra></extra>`,
          },
          {
            type: 'scatter',
            mode: 'lines',
            name: 'Growth path',
            x: xCategories,
            y: [gdpToday, totalGdp],
            line: { color: '#5E7488', width: 2, dash: 'dot' },
            hoverinfo: 'skip',
            showlegend: false,
          },
        ]}
        layout={{
          autosize: true,
          height: 320,
          barmode: 'stack',
          margin: { l: 60, r: 20, t: 40, b: 50 },
          yaxis: { title: { text: '$Bn' } },
          font: { family: 'inherit', size: 11 },
          legend: { orientation: 'h', y: -0.15 },
          annotations:
            totalCagr !== null
              ? [
                  {
                    xref: 'paper',
                    yref: 'paper',
                    x: 0.5,
                    y: 1.12,
                    showarrow: false,
                    text: `Total CAGR (incl. modelled upswing): <b>${(totalCagr * 100).toFixed(1)}%</b>`,
                    font: { size: 12, color: '#37506A' },
                  },
                ]
              : [],
        }}
        style={{ width: '100%' }}
        config={{ displayModeBar: false, responsive: true }}
      />
    </ChartCard>
  );
}
