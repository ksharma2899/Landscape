import { useMemo, useState } from 'react';
import type { Domain, Indicator } from '@landscape/shared';
import { useIndicators } from '../api/useIndicators';
import { useCoverageAll } from '../api/useCoverage';
import { useObservations } from '../api/useObservations';
import { useStates } from '../api/useGeography';
import { useSelection, useSelectionDispatch } from '../context/SelectionContext';
import { IndiaChoropleth, type ChoroplethValue } from '../components/charts/IndiaChoropleth';
import { ChartCard } from '../components/charts/ChartCard';
import { TrendLineChart, type TrendSeries } from '../components/charts/TrendLineChart';
import { InsightsChatPanel } from '../components/insights/InsightsChatPanel';
import { FilterBar } from '../components/layout/FilterBar';
import type { Column } from '../components/charts/csv';
import { comparisonColor } from '../theme/colors';
import { IndicatorPanel } from '../components/indicators/IndicatorPanel';
import { StateDossierCard } from '../components/dossier/StateDossierCard';
import { latestPerEntity } from '../lib/observations';

const DOMAIN_ORDER: Domain[] = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
];

interface TrendTableRow {
  series: string;
  period: string;
  value: number;
}

/** Short per-point source tag for the trend chart's x-axis — the full
 * sourceName is a long descriptive string (and the derived NFHS-4 rows
 * append a "derived: ..." note), so pull just the survey/instrument name. */
function shortSourceLabel(sourceName: string): string {
  if (sourceName.includes('NFHS-4')) return 'NFHS-4';
  if (sourceName.includes('NFHS-5')) return 'NFHS-5';
  const parenMatch = sourceName.match(/\(([^)]+)\)/);
  return parenMatch ? parenMatch[1] : sourceName;
}

/** One trend card per selected indicator (small-multiples, per the design
 * doc's rule for decomposing a multi-indicator selection rather than
 * blending it into a single composite line). Each card fetches its own
 * indicator's observations — a separate component per list item so the
 * hook call stays outside any loop. */
function IndicatorTrendCard({
  indicator,
  selectedStates,
  stateNameByCode,
}: {
  indicator: Indicator;
  selectedStates: string[];
  stateNameByCode: Map<string, string>;
}) {
  const { data: observations } = useObservations({ indicatorId: indicator.indicatorId });
  const stateLevel = (observations ?? []).filter((o) => o.districtLgdCode === null);

  const nationalByPeriod = new Map<string, { total: number; count: number }>();
  stateLevel.forEach((o) => {
    const agg = nationalByPeriod.get(o.referencePeriod) ?? { total: 0, count: 0 };
    agg.total += o.value;
    agg.count += 1;
    nationalByPeriod.set(o.referencePeriod, agg);
  });
  const nationalPoints = [...nationalByPeriod.entries()].map(([period, { total, count }]) => ({
    period,
    value: Math.round((total / count) * 10) / 10,
  }));

  const series: TrendSeries[] = [
    { key: 'india', label: 'India (avg)', color: '#0A2E4C', dashed: true, points: nationalPoints },
    ...selectedStates.map((code, i) => ({
      key: code,
      label: stateNameByCode.get(code) ?? code,
      color: comparisonColor(i),
      points: stateLevel.filter((o) => o.stateLgdCode === code).map((o) => ({ period: o.referencePeriod, value: o.value })),
    })),
  ];

  const tableRows: TrendTableRow[] = series.flatMap((s) => s.points.map((p) => ({ series: s.label, period: p.period, value: p.value })));
  const columns: Column<TrendTableRow>[] = [
    { key: 'series', label: 'Series' },
    { key: 'period', label: 'Reference period' },
    { key: 'value', label: `Value (${indicator.unit})` },
  ];

  const sourceLabelByPeriod: Record<string, string> = {};
  stateLevel.forEach((o) => {
    if (!sourceLabelByPeriod[o.referencePeriod]) sourceLabelByPeriod[o.referencePeriod] = shortSourceLabel(o.sourceName);
  });

  return (
    <ChartCard
      title={indicator.indicatorName}
      sourceKey={indicator.sourceKey}
      referencePeriod={stateLevel[0]?.referencePeriod}
      data={tableRows}
      columns={columns}
      fullDatasetHref={`/api/export/full/${indicator.indicatorId}`}
    >
      <TrendLineChart series={series} unit={indicator.unit} sourceLabelByPeriod={sourceLabelByPeriod} />
    </ChartCard>
  );
}

export function ThematicIndicatorsPage() {
  const { domainFilter, selectedStates, selectedIndicatorIds } = useSelection();
  const dispatch = useSelectionDispatch();

  const { data: indicators, isLoading: indicatorsLoading } = useIndicators();
  const { data: coverageList } = useCoverageAll();
  const { data: states } = useStates();

  const [mapIndicatorId, setMapIndicatorId] = useState('stunting');
  const { data: mapObservations } = useObservations({ indicatorId: mapIndicatorId });

  const coverageByIndicator = useMemo(
    () => new Map((coverageList ?? []).map((c) => [c.indicatorId, c])),
    [coverageList]
  );

  const stateNameByCode = useMemo(() => new Map((states ?? []).map((s) => [s.stateLgdCode, s.stateName])), [states]);

  // latestPerEntity: some indicators now carry a real NFHS-4 point alongside
  // NFHS-5 (see TrendLineChart), but the state map can only shade one
  // snapshot at a time — always the latest.
  const latestMapObservations = latestPerEntity(mapObservations ?? []).filter((o) => o.districtLgdCode === null);
  const mapValues: ChoroplethValue[] = latestMapObservations.map((o) => ({
    stateLgdCode: o.stateLgdCode,
    stateName: stateNameByCode.get(o.stateLgdCode) ?? o.stateLgdCode,
    value: o.value,
  }));

  const mapIndicator = (indicators ?? []).find((i) => i.indicatorId === mapIndicatorId);
  const mapColumns: Column<ChoroplethValue>[] = [
    { key: 'stateName', label: 'State' },
    { key: 'value', label: `Value (${mapIndicator?.unit ?? ''})` },
  ];

  // No domain picked -> every domain's every indicator, as before. Domain
  // picked -> only the indicators checked in the filter bar (defaults to
  // all of that domain's indicators; see FilterBar's default-select effect).
  const domains = domainFilter ? [domainFilter as Domain] : DOMAIN_ORDER;
  const activeIndicatorIds = domainFilter ? new Set(selectedIndicatorIds) : null;
  const indicatorsByDomain = new Map<Domain, Indicator[]>();
  (indicators ?? []).forEach((ind) => {
    const list = indicatorsByDomain.get(ind.domain) ?? [];
    list.push(ind);
    indicatorsByDomain.set(ind.domain, list);
  });

  const selectedIndicators = domainFilter ? (indicators ?? []).filter((i) => activeIndicatorIds!.has(i.indicatorId)) : [];

  function toggleState(code: string) {
    if (selectedStates.includes(code)) {
      dispatch({ type: 'REMOVE_STATE', stateLgdCode: code });
    } else {
      dispatch({ type: 'ADD_STATE', stateLgdCode: code });
    }
  }

  const latestPeriod = latestMapObservations[0]?.referencePeriod;
  const anyPlaceholder = latestMapObservations.some((o) => o.isPlaceholder);

  return (
    <main className="mx-auto max-w-7xl px-6 py-6">
      <FilterBar mapIndicator={mapIndicator} mapValues={mapValues} latestPeriod={latestPeriod} />

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div>
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-lg border border-slate-border bg-white p-4">
              <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-serif text-base font-semibold text-navy">India · state view</h2>
                  <p className="text-[11px] text-slate-muted">
                    {mapIndicator?.indicatorName ?? ''} · {latestPeriod ?? ''} · {mapIndicator?.unit ?? ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-teal-dark">click states to compare</span>
                  <select
                    value={mapIndicatorId}
                    onChange={(e) => setMapIndicatorId(e.target.value)}
                    className="rounded-md border border-slate-border px-2 py-1 text-xs text-slate-text"
                  >
                    {(indicators ?? []).map((ind) => (
                      <option key={ind.indicatorId} value={ind.indicatorId}>
                        {ind.indicatorName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {mapValues.length > 0 && mapIndicator && (
                <ChartCard
                  title={mapIndicator.indicatorName}
                  sourceKey={mapIndicator.sourceKey}
                  referencePeriod={latestPeriod}
                  data={mapValues}
                  columns={mapColumns}
                  fullDatasetHref={`/api/export/full/${mapIndicator.indicatorId}`}
                >
                  <IndiaChoropleth values={mapValues} selectedStateLgdCodes={selectedStates} onSelectState={toggleState} />
                </ChartCard>
              )}
              <p className="mt-2 text-xs italic text-slate-muted">
                Geographic choropleth · shading = {mapIndicator?.indicatorName ?? '—'} ({latestPeriod ?? '—'}) ·{' '}
                {anyPlaceholder ? 'includes placeholder demo data for partial coverage' : 'real data'}
              </p>
            </section>

            <section className="flex flex-col gap-4">
              {selectedIndicators.length === 0 ? (
                <div className="rounded-lg border border-slate-border bg-white p-4 text-sm text-slate-muted">
                  Pick a domain and at least one indicator above to see its trend across reference periods.
                </div>
              ) : (
                selectedIndicators.map((ind) => (
                  <IndicatorTrendCard key={ind.indicatorId} indicator={ind} selectedStates={selectedStates} stateNameByCode={stateNameByCode} />
                ))
              )}
            </section>
          </div>

          {indicatorsLoading && <p className="text-sm text-slate-faint">Loading indicators…</p>}

          {selectedStates.length > 0 && mapIndicator ? (
            // A state is selected — the dossier (district grid + KPIs + rank
            // charts, all for the current map indicator) replaces the per-domain
            // ranking grid below; one stacked card per selected state.
            selectedStates.map((code, i) => (
              <StateDossierCard
                key={code}
                stateLgdCode={code}
                stateName={stateNameByCode.get(code) ?? code}
                indicator={mapIndicator}
                allStateValues={mapValues}
                colorIndex={i}
              />
            ))
          ) : (
            domains.map((domain) => {
              const domainIndicators = (indicatorsByDomain.get(domain) ?? []).filter(
                (ind) => !activeIndicatorIds || activeIndicatorIds.has(ind.indicatorId)
              );
              if (!domainIndicators.length) return null;
              return (
                <section key={domain} className="mb-8">
                  <h2 className="mb-3 font-serif text-lg font-semibold text-navy">{domain}</h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {domainIndicators.map((ind) => (
                      <IndicatorPanel key={ind.indicatorId} indicator={ind} coverage={coverageByIndicator.get(ind.indicatorId)} />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Same panel persists as the user scrolls the district/dossier
            sections below — sticky within the page, not a floating overlay. */}
        <div className="lg:sticky lg:top-4">
          <InsightsChatPanel mapIndicator={mapIndicator} mapValues={mapValues} stateNameByCode={stateNameByCode} />
        </div>
      </div>
    </main>
  );
}
