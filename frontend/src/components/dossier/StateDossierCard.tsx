import type { Indicator } from '@landscape/shared';
import { useObservations } from '../../api/useObservations';
import { useDistricts } from '../../api/useGeography';
import { useSelectionDispatch } from '../../context/SelectionContext';
import { latestPerEntity } from '../../lib/observations';
import { formatIndianScale } from '../../lib/format';
import { comparisonColor } from '../../theme/colors';
import { DistrictChoropleth, type DistrictChoroplethValue } from '../charts/DistrictChoropleth';
import { RankingBarChart, type RankingRow } from '../charts/RankingBarChart';
import { computeCagrPct, parseYear, type TrendPoint } from '../charts/TrendLineChart';
import { SourceCitation } from '../citations/SourceCitation';
import { DistrictDepthTable, type DepthRow } from './DistrictDepthTable';
import { PeerBenchmarking } from './PeerBenchmarking';

/** Which Census 2011 population count is a defensible denominator for
 * "people/children impacted" — only where the indicator's own population
 * base is actually the one Census breaks out. Every other indicator (adult
 * women, birth cohorts, married-women subsets, etc.) has no matching Census
 * count, so it correctly shows "—" rather than guessing with the wrong base. */
const IMPACT_BASIS: Record<string, { field: 'population0To6' | 'populationTotal'; label: string }> = {
  stunting: { field: 'population0To6', label: 'Census 2011 age 0–6, proxy for under-5' },
  wasting: { field: 'population0To6', label: 'Census 2011 age 0–6, proxy for under-5' },
  child_anaemia: { field: 'population0To6', label: 'Census 2011 age 0–6, proxy for under-5' },
  improved_sanitation: { field: 'populationTotal', label: 'Census 2011 total population' },
  clean_cooking_fuel: { field: 'populationTotal', label: 'Census 2011 total population' },
  electricity_access: { field: 'populationTotal', label: 'Census 2011 total population' },
};

function StatBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-md border border-slate-border bg-[#F7FAFB] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-muted">{label}</p>
      <p className="mt-1 font-serif text-lg font-semibold text-navy">{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-slate-faint">{sub}</p>}
    </div>
  );
}

export function StateDossierCard({
  stateLgdCode,
  stateName,
  indicator,
  allStateValues,
  colorIndex,
}: {
  stateLgdCode: string;
  stateName: string;
  indicator: Indicator;
  allStateValues: { stateLgdCode: string; stateName: string; value: number }[];
  colorIndex: number;
}) {
  const dispatch = useSelectionDispatch();
  const { data: districts } = useDistricts(stateLgdCode);
  const { data: rawObservations } = useObservations({ indicatorId: indicator.indicatorId, stateLgdCode });

  const observations = rawObservations ?? [];
  const stateLevelObs = observations.filter((o) => o.districtLgdCode === null);
  const districtLevelLatest = latestPerEntity(observations.filter((o) => o.districtLgdCode !== null));
  const districtByCode = new Map((districts ?? []).map((d) => [d.districtLgdCode, d]));
  const isStateOnly = indicator.resolvedScope === 'state_only';
  const stateColor = comparisonColor(colorIndex);

  const impactBasis = IMPACT_BASIS[indicator.indicatorId];
  const stateValue = allStateValues.find((s) => s.stateLgdCode === stateLgdCode)?.value;

  const sortedStates = [...allStateValues].sort((a, b) => b.value - a.value);
  const rank = sortedStates.findIndex((s) => s.stateLgdCode === stateLgdCode) + 1;
  const nationalAvg = allStateValues.length ? allStateValues.reduce((a, v) => a + v.value, 0) / allStateValues.length : null;

  let impactedCount: number | null = null;
  if (impactBasis && stateValue !== undefined) {
    const basePop = (districts ?? []).reduce((sum, d) => sum + (d[impactBasis.field] ?? 0), 0);
    impactedCount = Math.round((stateValue / 100) * basePop);
  }

  const cagrPoints: TrendPoint[] = stateLevelObs.map((o) => ({ period: o.referencePeriod, value: o.value }));
  const cagr = computeCagrPct(cagrPoints);
  const earliestPeriod = [...stateLevelObs].sort((a, b) => (parseYear(a.referencePeriod) ?? 0) - (parseYear(b.referencePeriod) ?? 0))[0]
    ?.referencePeriod;

  const depthRows: DepthRow[] = districtLevelLatest.map((o) => ({
    name: o.sourceDistrictName ?? o.districtLgdCode ?? '',
    value: o.value,
    headcount:
      impactBasis && o.districtLgdCode
        ? Math.round((o.value / 100) * (districtByCode.get(o.districtLgdCode)?.[impactBasis.field] ?? 0))
        : null,
  }));

  const quantumRows: RankingRow[] = depthRows.filter((r) => r.headcount !== null).map((r) => ({ name: r.name, value: r.headcount! }));
  const depthBarRows: RankingRow[] = depthRows.map((r) => ({ name: r.name, value: r.value }));

  const choroplethValues: DistrictChoroplethValue[] = districtLevelLatest
    .filter((o) => o.districtLgdCode)
    .map((o) => ({ districtLgdCode: o.districtLgdCode!, districtName: o.sourceDistrictName ?? o.districtLgdCode!, value: o.value }));

  const latestPeriod = stateLevelObs[stateLevelObs.length - 1]?.referencePeriod ?? stateLevelObs[0]?.referencePeriod;
  const districtAvg = depthRows.length ? depthRows.reduce((a, r) => a + r.value, 0) / depthRows.length : 0;
  const popTotalMn = (districts ?? []).reduce((sum, d) => sum + (d.populationTotal ?? 0), 0) / 1_000_000;

  return (
    <section className="mb-8 rounded-lg border border-slate-border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-navy">
          {stateName} · {indicator.indicatorName}
        </h2>
        <button
          onClick={() => dispatch({ type: 'REMOVE_STATE', stateLgdCode })}
          className="text-xs font-semibold text-teal-dark hover:underline"
        >
          Remove
        </button>
      </div>

      {isStateOnly ? (
        <p className="rounded-md border border-slate-border bg-[#F7FAFB] p-4 text-sm text-slate-muted">
          {indicator.indicatorName} is state-level only — no district breakdown to map or rank.
        </p>
      ) : (
        <>
          {/* C: district choropleth + the two need-ranking panels */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-1 font-serif text-sm font-semibold text-navy">District choropleth</h3>
              <p className="mb-2 text-[11px] text-slate-muted">
                {indicator.indicatorName} ({latestPeriod}) · click a district to add it to comparison
              </p>
              <div className="mb-2 flex items-center gap-1.5 text-xs">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: stateColor }} />
                <span className="font-semibold text-slate-text">{stateName}</span>
                <span className="text-slate-faint">· {choroplethValues.length} districts</span>
              </div>
              {choroplethValues.length ? (
                <DistrictChoropleth
                  stateAbbr={stateLgdCode}
                  values={choroplethValues}
                  selectedDistrictLgdCodes={[]}
                  onSelectDistrict={(code) => dispatch({ type: 'ADD_DISTRICT', districtLgdCode: code })}
                />
              ) : (
                <p className="rounded-md border border-slate-border bg-[#F7FAFB] p-4 text-sm text-slate-muted">
                  No district-level data available for this indicator in {stateName}.
                </p>
              )}
              <p className="mt-2 text-[11px] italic text-slate-faint">
                Real district boundaries (Census 2011) · shading = {indicator.indicatorName} ({latestPeriod})
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="rounded-md border border-slate-border p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-muted">Greatest quantum of need</h3>
                <p className="mb-2 text-[11px] text-slate-faint">Top 10 districts in {stateName} by affected population</p>
                {impactBasis ? (
                  quantumRows.length ? (
                    <RankingBarChart rows={quantumRows} unit="people" barColor="#0A2E4C" limit={10} formatValue={formatIndianScale} />
                  ) : (
                    <p className="text-xs text-slate-faint">No data.</p>
                  )
                ) : (
                  <p className="text-xs text-slate-faint">Not available — no defensible Census 2011 population base for this indicator.</p>
                )}
              </div>
              <div className="rounded-md border border-slate-border p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-muted">Greatest depth of need</h3>
                <p className="mb-2 text-[11px] text-slate-faint">Top 10 districts in {stateName} by {indicator.indicatorName}</p>
                {depthBarRows.length ? (
                  <RankingBarChart rows={depthBarRows} unit={indicator.unit} barColor="#0F7E8B" limit={10} />
                ) : (
                  <p className="text-xs text-slate-faint">No data.</p>
                )}
              </div>
            </div>
          </div>

          {/* D: state dossier — 4 stat boxes, depth table, peer benchmarking */}
          <div className="mt-6 border-t border-slate-border/60 pt-4">
            <h3 className="font-serif text-base font-semibold text-navy">{stateName} — state dossier</h3>
            <p className="mb-3 text-[11px] text-slate-muted">
              pop ~{popTotalMn.toFixed(1)} mn · {choroplethValues.length} districts loaded ·{' '}
              {stateLevelObs.some((o) => o.isPlaceholder) ? 'includes placeholder demo data' : 'real data'}
            </p>

            <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatBox
                label={`Need level · ${latestPeriod ?? ''}`}
                value={stateValue !== undefined ? `${stateValue} ${indicator.unit}` : '—'}
                sub={nationalAvg !== null && stateValue !== undefined ? `${(stateValue - nationalAvg > 0 ? '+' : '') + (stateValue - nationalAvg).toFixed(1)} vs national` : undefined}
              />
              <StatBox label="National rank" value={rank > 0 ? `#${rank}` : '—'} sub={`of ${sortedStates.length} states/UTs`} />
              <StatBox
                label="Headcount affected"
                value={impactedCount !== null ? formatIndianScale(impactedCount) : '—'}
                sub={impactBasis ? 'need-weighted population' : 'no defensible population base'}
              />
              <StatBox
                label="Trajectory"
                value={cagr !== null ? `${cagr > 0 ? '+' : ''}${cagr.toFixed(2)}%/yr` : 'n/a'}
                sub={cagr !== null ? `${cagr < 0 ? 'declining' : 'rising'} since ${earliestPeriod}` : 'single reference period'}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">
                  Districts by depth of need · {indicator.indicatorName}
                </h4>
                {depthRows.length ? (
                  <DistrictDepthTable rows={depthRows} stateAvg={districtAvg} unit={indicator.unit} />
                ) : (
                  <p className="text-xs text-slate-faint">No data.</p>
                )}
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-muted">Peer benchmarking · {indicator.indicatorName}</h4>
                <p className="mb-2 text-[11px] text-slate-faint">Peers picked by closest need profile</p>
                <PeerBenchmarking stateLgdCode={stateLgdCode} stateName={stateName} allStateValues={allStateValues} unit={indicator.unit} />
              </div>
            </div>
          </div>
        </>
      )}

      <div className="mt-3 border-t border-slate-border/60 pt-2">
        <SourceCitation sourceKey={indicator.sourceKey} referencePeriod={latestPeriod} />
      </div>
    </section>
  );
}
