import { useMemo, useState } from 'react';
import type { Domain, Indicator } from '@landscape/shared';
import { useIndicators } from '../api/useIndicators';
import { useObservations } from '../api/useObservations';
import { useDistricts, useStates } from '../api/useGeography';
import { useSelection } from '../context/SelectionContext';
import { ChartCard } from '../components/charts/ChartCard';
import { ComparisonBarChart } from '../components/charts/ComparisonBarChart';
import { GeographyScopeBadge } from '../components/indicators/GeographyScopeBadge';
import { DownloadButton } from '../components/common/DownloadButton';
import { downloadCsv, type Column } from '../components/charts/csv';
import { latestPerEntity } from '../lib/observations';

const DOMAIN_ORDER: Domain[] = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
];

interface ComparisonTableRow {
  name: string;
  value: number;
  unit: string;
  referencePeriod: string;
}

/** Flat row shape for the dossier's CSV export and its "Source" column — one row per indicator. */
interface DossierRow extends Record<string, string> {
  domain: string;
  indicator: string;
  stateValue: string;
  scope: string;
  sourceName: string;
  sourceUrl: string;
}

export function StateDossierPage() {
  const { selectedStates, selectedDistricts } = useSelection();
  const stateLgdCode = selectedStates[0] ?? null;

  const { data: indicators } = useIndicators();
  const { data: states } = useStates();
  const { data: allDistricts } = useDistricts();
  const { data: rawStateObservations } = useObservations({ stateLgdCode: stateLgdCode ?? undefined });
  // Dossier shows current values, not a trend — collapse indicators with
  // real multi-period history (NFHS-4 + NFHS-5) to their latest point.
  const stateObservations = useMemo(() => latestPerEntity(rawStateObservations ?? []), [rawStateObservations]);

  const stateName = states?.find((s) => s.stateLgdCode === stateLgdCode)?.stateName ?? stateLgdCode;
  const districtsInState = (allDistricts ?? []).filter(
    (d) => selectedDistricts.includes(d.districtLgdCode) && d.stateLgdCode === stateLgdCode
  );

  const indicatorsByDomain = useMemo(() => {
    const m = new Map<Domain, Indicator[]>();
    (indicators ?? []).forEach((ind) => {
      const list = m.get(ind.domain) ?? [];
      list.push(ind);
      m.set(ind.domain, list);
    });
    return m;
  }, [indicators]);

  function findObs(indicatorId: string, districtLgdCode: string | null) {
    return (stateObservations ?? []).find((o) => o.indicatorId === indicatorId && o.districtLgdCode === districtLgdCode);
  }

  // One flat row per indicator, spanning every domain — feeds both the CSV
  // export and the visible "Source" column, so the export can never drift
  // from what the accordion actually shows (requirement 4).
  const dossierRows: DossierRow[] = useMemo(() => {
    if (!stateLgdCode) return [];
    return DOMAIN_ORDER.flatMap((domain) =>
      (indicatorsByDomain.get(domain) ?? []).map((ind) => {
        const stateRow = findObs(ind.indicatorId, null);
        const row: DossierRow = {
          domain,
          indicator: ind.indicatorName,
          stateValue: stateRow ? `${stateRow.value} ${ind.unit}` : '—',
          scope: ind.resolvedScope,
          sourceName: stateRow?.sourceName ?? '',
          sourceUrl: stateRow?.sourceUrl ?? '',
        };
        districtsInState.forEach((d) => {
          const dRow = findObs(ind.indicatorId, d.districtLgdCode);
          row[d.districtName] = dRow ? `${dRow.value} ${ind.unit}` : ind.resolvedScope === 'state_only' ? 'n/a (state-only)' : '—';
        });
        return row;
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateLgdCode, stateObservations, indicatorsByDomain, districtsInState]);

  const dossierColumns: Column<DossierRow>[] = [
    { key: 'domain', label: 'Domain' },
    { key: 'indicator', label: 'Indicator' },
    { key: 'stateValue', label: `${stateName ?? 'State'} (state)` },
    ...districtsInState.map((d) => ({ key: d.districtName as keyof DossierRow, label: d.districtName })),
    { key: 'scope', label: 'Geography scope' },
    { key: 'sourceName', label: 'Source' },
  ];

  const [comparisonIndicatorId, setComparisonIndicatorId] = useState('stunting');
  const comparisonIndicator = (indicators ?? []).find((i) => i.indicatorId === comparisonIndicatorId);
  const { data: rawComparisonObservations } = useObservations({ indicatorId: comparisonIndicatorId });
  const comparisonObservations = useMemo(() => latestPerEntity(rawComparisonObservations ?? []), [rawComparisonObservations]);

  const comparisonRows = comparisonObservations
    .filter((o) => o.districtLgdCode && selectedDistricts.includes(o.districtLgdCode))
    .map((o) => ({ id: o.districtLgdCode!, name: o.sourceDistrictName ?? o.districtLgdCode!, value: o.value }));

  const comparisonTableRows: ComparisonTableRow[] = comparisonRows.map((r) => {
    const obs = comparisonObservations?.find((o) => o.districtLgdCode === r.id);
    return { name: r.name, value: r.value, unit: comparisonIndicator?.unit ?? '', referencePeriod: obs?.referencePeriod ?? '' };
  });

  const comparisonColumns: Column<ComparisonTableRow>[] = [
    { key: 'name', label: 'District' },
    { key: 'value', label: `Value (${comparisonIndicator?.unit ?? ''})` },
    { key: 'referencePeriod', label: 'Reference period' },
  ];

  return (
    <main className="mx-auto max-w-6xl px-6 py-6">
      <section className="mb-8 rounded-lg border border-slate-border bg-white p-4">
        <h2 className="mb-3 font-serif text-lg font-semibold text-navy">Multi-district comparison</h2>
        {selectedDistricts.length === 0 ? (
          <p className="text-sm text-slate-muted">
            No districts selected yet. On the Thematic Indicators tab, select a state and click a district bar to add it
            here — selections persist as you move between tabs.
          </p>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Indicator</label>
              <select
                value={comparisonIndicatorId}
                onChange={(e) => setComparisonIndicatorId(e.target.value)}
                className="rounded-md border border-slate-border px-2 py-1 text-xs text-slate-text"
              >
                {(indicators ?? [])
                  .filter((i) => i.resolvedScope !== 'state_only')
                  .map((ind) => (
                    <option key={ind.indicatorId} value={ind.indicatorId}>
                      {ind.indicatorName}
                    </option>
                  ))}
              </select>
            </div>
            {comparisonIndicator && (
              <ChartCard
                title={comparisonIndicator.indicatorName}
                sourceKey={comparisonIndicator.sourceKey}
                referencePeriod={comparisonObservations?.[0]?.referencePeriod}
                data={comparisonTableRows}
                columns={comparisonColumns}
                fullDatasetHref={`/api/export/full/${comparisonIndicator.indicatorId}`}
              >
                <ComparisonBarChart rows={comparisonRows} unit={comparisonIndicator.unit} orderedIds={selectedDistricts} />
              </ChartCard>
            )}
          </>
        )}
      </section>

      <section className="rounded-lg border border-slate-border bg-white p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-navy">State dossier</h2>
          {stateLgdCode && (
            <DownloadButton
              label="Download dossier CSV"
              onClick={() => downloadCsv(`${stateName}-dossier.csv`, dossierColumns, dossierRows)}
            />
          )}
        </div>
        {!stateLgdCode ? (
          <p className="text-sm text-slate-muted">
            Select a state on the Thematic Indicators map or filter bar to see its full dossier across every domain.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-muted">
              {stateName} · every indicator, every domain
              {districtsInState.length ? ` · comparing ${districtsInState.map((d) => d.districtName).join(', ')}` : ''}
            </p>
            {DOMAIN_ORDER.map((domain) => {
              const domainIndicators = indicatorsByDomain.get(domain) ?? [];
              if (!domainIndicators.length) return null;
              return (
                <details key={domain} className="mb-2 overflow-hidden rounded-md border border-slate-border" open>
                  <summary className="cursor-pointer bg-[#F7FAFB] px-3 py-2 font-serif text-sm font-semibold text-navy">
                    {domain}
                  </summary>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-t border-slate-border/60">
                        <th className="px-3 py-1.5 font-semibold text-slate-muted">Indicator</th>
                        <th className="px-3 py-1.5 font-semibold text-slate-muted">{stateName} (state)</th>
                        {districtsInState.map((d) => (
                          <th key={d.districtLgdCode} className="px-3 py-1.5 font-semibold text-slate-muted">
                            {d.districtName}
                          </th>
                        ))}
                        <th className="px-3 py-1.5 font-semibold text-slate-muted">Scope</th>
                        <th className="px-3 py-1.5 font-semibold text-slate-muted">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {domainIndicators.map((ind) => {
                        const stateRow = findObs(ind.indicatorId, null);
                        return (
                          <tr key={ind.indicatorId} className="border-t border-slate-border/40">
                            <td className="px-3 py-1.5 text-slate-text">{ind.indicatorName}</td>
                            <td className="px-3 py-1.5 text-slate-text">
                              {stateRow ? `${stateRow.value} ${ind.unit}` : '—'}
                            </td>
                            {districtsInState.map((d) => {
                              const dRow = findObs(ind.indicatorId, d.districtLgdCode);
                              return (
                                <td key={d.districtLgdCode} className="px-3 py-1.5 text-slate-text">
                                  {dRow ? `${dRow.value} ${ind.unit}` : ind.resolvedScope === 'state_only' ? 'n/a (state-only)' : '—'}
                                </td>
                              );
                            })}
                            <td className="px-3 py-1.5">
                              <GeographyScopeBadge scope={ind.resolvedScope} />
                            </td>
                            <td className="px-3 py-1.5">
                              {stateRow ? (
                                <a
                                  href={stateRow.sourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-teal-dark underline decoration-slate-faint hover:text-navy"
                                >
                                  {stateRow.sourceName}
                                </a>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </details>
              );
            })}
          </>
        )}
      </section>
    </main>
  );
}
