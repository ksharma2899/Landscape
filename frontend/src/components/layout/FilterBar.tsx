import { useEffect, useMemo, useState } from 'react';
import type { Domain, Indicator } from '@landscape/shared';
import { useSelection, useSelectionDispatch } from '../../context/SelectionContext';
import { useIndicators } from '../../api/useIndicators';
import { useObservations } from '../../api/useObservations';
import { useStates } from '../../api/useGeography';
import { SourceTagsRow } from './SourceTagsRow';

const DOMAINS: Domain[] = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
];

/** Every cut except "All" needs a real per-subgroup value to be honest —
 * checked against the workbook: NFHS-5 (our current-period source) has no
 * rural/urban split at all, and SC/ST is only a population share, not an
 * outcome rate. So these stay visible but disabled until that data exists,
 * rather than silently doing nothing or fabricating a breakdown. */
const POPULATION_CUTS = ['All', 'Female', 'Male', 'Rural', 'Urban', 'SC/ST'] as const;

export function FilterBar({
  mapIndicator,
  mapValues,
  latestPeriod,
}: {
  mapIndicator?: Indicator;
  mapValues: { stateLgdCode: string; stateName: string; value: number }[];
  latestPeriod?: string;
}) {
  const { domainFilter, selectedIndicatorIds, selectedPeriods, selectedStates } = useSelection();
  const dispatch = useSelectionDispatch();
  const [populationCut, setPopulationCut] = useState<(typeof POPULATION_CUTS)[number]>('All');

  const { data: domainIndicators } = useIndicators(domainFilter ?? undefined);
  const { data: states } = useStates();
  // Domain-scoped, not per-indicator — one fetch gives every selected
  // indicator's observations so the period chips reflect real data instead
  // of a fabricated multi-year axis.
  const { data: domainObservations } = useObservations({ domain: domainFilter ?? undefined });

  const stateNameByCode = useMemo(() => new Map((states ?? []).map((s) => [s.stateLgdCode, s.stateName])), [states]);

  const availablePeriods = useMemo(() => {
    if (!selectedIndicatorIds.length) return [];
    const periods = new Set<string>();
    (domainObservations ?? [])
      .filter((o) => o.districtLgdCode === null && selectedIndicatorIds.includes(o.indicatorId))
      .forEach((o) => periods.add(o.referencePeriod));
    return [...periods];
  }, [domainObservations, selectedIndicatorIds]);

  // Default-select-all: as soon as a domain's indicators load with nothing
  // chosen yet, check every one of them (confirmed default), then once their
  // periods are known, check every period too.
  useEffect(() => {
    if (domainFilter && domainIndicators?.length && selectedIndicatorIds.length === 0) {
      dispatch({ type: 'SET_INDICATOR_IDS', indicatorIds: domainIndicators.map((i) => i.indicatorId) });
    }
  }, [domainFilter, domainIndicators, selectedIndicatorIds.length, dispatch]);

  useEffect(() => {
    if (availablePeriods.length && selectedPeriods.length === 0) {
      dispatch({ type: 'SET_PERIODS', periods: availablePeriods });
    }
  }, [availablePeriods, selectedPeriods.length, dispatch]);

  const nationalAvg = mapValues.length ? mapValues.reduce((a, v) => a + v.value, 0) / mapValues.length : null;

  const sourceKeys = (selectedIndicatorIds.length ? (domainIndicators ?? []).filter((i) => selectedIndicatorIds.includes(i.indicatorId)) : mapIndicator ? [mapIndicator] : []).map(
    (i) => i.sourceKey
  );

  return (
    <div className="flex flex-col gap-3 border-b border-slate-border bg-white px-6 py-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Domain</label>
        <button
          onClick={() => dispatch({ type: 'SET_DOMAIN_FILTER', domain: null })}
          className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
            domainFilter === null ? 'border-navy bg-navy text-white' : 'border-slate-border text-slate-text'
          }`}
        >
          All
        </button>
        {DOMAINS.map((d) => (
          <button
            key={d}
            onClick={() => dispatch({ type: 'SET_DOMAIN_FILTER', domain: d })}
            className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
              domainFilter === d ? 'border-navy bg-navy text-white' : 'border-slate-border text-slate-text'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {domainFilter && (
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Indicators · multi-select</label>
          <button
            onClick={() => dispatch({ type: 'SET_INDICATOR_IDS', indicatorIds: (domainIndicators ?? []).map((i) => i.indicatorId) })}
            className="text-[11px] font-semibold text-teal-dark hover:underline"
          >
            All
          </button>
          <button
            onClick={() => dispatch({ type: 'SET_INDICATOR_IDS', indicatorIds: [] })}
            className="text-[11px] font-semibold text-slate-muted hover:underline"
          >
            None
          </button>
          {(domainIndicators ?? []).map((ind) => {
            const checked = selectedIndicatorIds.includes(ind.indicatorId);
            return (
              <button
                key={ind.indicatorId}
                onClick={() => dispatch({ type: 'TOGGLE_INDICATOR', indicatorId: ind.indicatorId })}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  checked ? 'border-teal-dark bg-teal-dark/10 text-teal-dark' : 'border-slate-border text-slate-muted'
                }`}
              >
                {checked ? '✓ ' : ''}
                {ind.indicatorName}
              </button>
            );
          })}
        </div>
      )}

      {domainFilter && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Periods · multi-select</label>
            {availablePeriods.map((period) => {
              const checked = selectedPeriods.includes(period);
              return (
                <button
                  key={period}
                  onClick={() => dispatch({ type: 'TOGGLE_PERIOD', period })}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    checked ? 'border-teal-dark bg-teal-dark/10 text-teal-dark' : 'border-slate-border text-slate-muted'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {period}
                </button>
              );
            })}
            {availablePeriods.length > 0 && (
              <span className="text-[11px] italic text-slate-faint">
                map shaded at {latestPeriod ?? 'latest period'} · trend compares all selected periods
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Population cut</label>
            {POPULATION_CUTS.map((cut) => {
              const enabled = cut === 'All';
              const active = populationCut === cut;
              return (
                <button
                  key={cut}
                  disabled={!enabled}
                  title={enabled ? undefined : `No verified ${cut} breakdown for current-period data`}
                  onClick={() => enabled && setPopulationCut(cut)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    active
                      ? 'border-navy bg-navy text-white'
                      : enabled
                        ? 'border-slate-border text-slate-text'
                        : 'cursor-not-allowed border-slate-border/50 text-slate-faint/60'
                  }`}
                >
                  {cut}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-muted">India</span>
          {selectedStates.map((code) => (
            <span key={code} className="inline-flex items-center gap-1 rounded-full bg-navy px-2 py-0.5 text-[11px] font-semibold text-white">
              {stateNameByCode.get(code) ?? code}
              <button onClick={() => dispatch({ type: 'REMOVE_STATE', stateLgdCode: code })} className="hover:text-accent-orange">
                ✕
              </button>
            </span>
          ))}
          {selectedStates.length > 0 && (
            <button onClick={() => dispatch({ type: 'CLEAR_SELECTION' })} className="text-[11px] font-semibold text-teal-dark hover:underline">
              clear
            </button>
          )}
        </div>
        {mapIndicator && nationalAvg !== null && (
          <p className="text-xs text-slate-muted">
            National avg · {mapIndicator.indicatorName} · {latestPeriod ?? '—'}: <span className="font-semibold text-navy">{nationalAvg.toFixed(1)} {mapIndicator.unit}</span>
          </p>
        )}
      </div>

      <SourceTagsRow sourceKeys={sourceKeys} />
    </div>
  );
}
