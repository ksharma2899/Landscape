import { useEffect, useState } from 'react';
import type { Domain, GdpIndicator } from '@landscape/shared';
import { computeGrossImpactBn, computeImprovementGap, computeNetImpactBn, computeNetWorkersMn, normalizePercent } from '@landscape/shared';
import { useGdpMacro, useResearchPopulation, useUpdateIndicator } from '../../api/useGdpFactors';
import { ProvenanceTag } from './ProvenanceTag';

function fmtUsdBn(v: number | null): string {
  if (v === null || Number.isNaN(v)) return '—';
  return `$${v.toLocaleString(undefined, { maximumFractionDigits: 3 })}Bn`;
}

export function GdpMonetizationPanel({ indicator, domain }: { indicator: GdpIndicator; domain: Domain }) {
  const { data: macro } = useGdpMacro();
  const updateIndicator = useUpdateIndicator(domain);
  const researchPopulation = useResearchPopulation(domain);

  const [populationDescInput, setPopulationDescInput] = useState(indicator.targetPopulationDescription ?? '');
  const [populationValueInput, setPopulationValueInput] = useState(
    indicator.eligiblePopulation.value !== null ? String(indicator.eligiblePopulation.value) : ''
  );
  const [careerYearsInput, setCareerYearsInput] = useState(String(indicator.careerDurationYears));
  const [overrideInput, setOverrideInput] = useState(indicator.monetizedValueOverride !== null ? String(indicator.monetizedValueOverride) : '');

  useEffect(() => {
    setPopulationDescInput(indicator.targetPopulationDescription ?? '');
    setPopulationValueInput(indicator.eligiblePopulation.value !== null ? String(indicator.eligiblePopulation.value) : '');
    setCareerYearsInput(String(indicator.careerDurationYears));
    setOverrideInput(indicator.monetizedValueOverride !== null ? String(indicator.monetizedValueOverride) : '');
    // Narrow, primitive deps only — re-syncing on the whole `indicator` object
    // would reset local edit state on every unrelated cache update, since
    // updateFactorsCache's .map() gives every indicator a new object identity
    // on any mutation success, not just the one that actually changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicator.id, indicator.targetPopulationDescription, indicator.eligiblePopulation.value, indicator.careerDurationYears, indicator.monetizedValueOverride]);

  // The gap driving monetization is (expected/target - current), directionality-aware
  // — NOT potential/benchmark - expected. The benchmark is shown for context only.
  const gapFraction =
    indicator.current.value !== null && indicator.expected.value !== null
      ? computeImprovementGap(normalizePercent(indicator.current.value), normalizePercent(indicator.expected.value), indicator.directionality)
      : null;
  const gdpPerCapita = macro?.gdpPerCapita2047.value ?? null;

  function commitPopulationDesc() {
    const trimmed = populationDescInput.trim() || null;
    if (trimmed === indicator.targetPopulationDescription) return;
    updateIndicator.mutate({ id: indicator.id, patch: { targetPopulationDescription: trimmed } });
  }

  function commitPopulation() {
    const value = populationValueInput === '' ? null : parseFloat(populationValueInput);
    if ((indicator.eligiblePopulation.value ?? null) === (Number.isFinite(value) ? value : null)) return;
    updateIndicator.mutate({
      id: indicator.id,
      patch: { eligiblePopulation: { value: Number.isFinite(value as number) ? (value as number) : null, sourceName: null, sourceUrl: null } },
    });
  }

  function commitCareerYears() {
    const value = parseFloat(careerYearsInput);
    if (!Number.isFinite(value) || value <= 0 || value === indicator.careerDurationYears) return;
    updateIndicator.mutate({ id: indicator.id, patch: { careerDurationYears: value } });
  }

  function commitOverride() {
    const value = overrideInput === '' ? null : parseFloat(overrideInput);
    updateIndicator.mutate({
      id: indicator.id,
      patch: { monetizedValueOverride: Number.isFinite(value as number) ? (value as number) : null, monetizedValueIsOverridden: overrideInput !== '' },
    });
  }

  function clearOverride() {
    setOverrideInput('');
    updateIndicator.mutate({ id: indicator.id, patch: { monetizedValueOverride: null, monetizedValueIsOverridden: false } });
  }

  // Reactive client-side preview so the number updates on every keystroke, before the debounced PATCH resolves.
  // Rates fall back to the shared macro defaults exactly like the deterministic engine does server-side.
  const livePopulationValue = parseFloat(populationValueInput);
  const liveCareerYears = parseFloat(careerYearsInput);
  const livePreview =
    gapFraction !== null && gdpPerCapita !== null && macro && Number.isFinite(livePopulationValue) && Number.isFinite(liveCareerYears)
      ? (() => {
          const participation = indicator.participationFactorOverride ?? macro.participationFactorDefault;
          const realization = indicator.realizationRateOverride ?? macro.realizationRateDefault;
          const employment = indicator.employmentRateOverride ?? macro.employmentRateDefault;
          const overlap = indicator.overlapHaircutOverride ?? macro.overlapHaircutDefault;
          const attribution = indicator.attributionRateOverride ?? macro.attributionRateDefault;
          const programCost = indicator.programCostHaircutOverride ?? macro.programCostHaircutDefault;
          const netWorkers = computeNetWorkersMn(livePopulationValue, gapFraction, participation, realization, employment, overlap);
          const gross = computeGrossImpactBn(netWorkers, gdpPerCapita, indicator.productivityOutputFactor, attribution);
          return computeNetImpactBn(gross, programCost);
        })()
      : null;

  const displayedValue = indicator.monetizedValueIsOverridden && indicator.monetizedValueOverride !== null ? indicator.monetizedValueOverride : livePreview;

  return (
    <div className="mt-3 space-y-2.5 rounded-lg border border-[#EEF3F6] bg-[#F7FAFB] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-muted">Monetization</span>
        <span className="font-serif text-xl font-bold text-teal-dark">{fmtUsdBn(displayedValue)}</span>
      </div>
      <p className="text-[10.5px] text-slate-faint">
        GDP upswing = eligible population × gap to target × participation × realization × employment × (1 − overlap) = net workers, × GDP per
        capita {macro?.targetYear ?? ''} (BAU) × productivity factor × attribution = gross impact, × (1 − program cost) = net annual impact.
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-md border border-slate-border/60 bg-white p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Gap to target (Expected − Current)</p>
          <p className="mt-0.5 text-sm text-slate-text">
            {indicator.expected.value ?? '—'} − {indicator.current.value ?? '—'} ={' '}
            <strong>{gapFraction !== null ? (gapFraction * 100).toFixed(1) : '—'}</strong> pts
            {indicator.potential.value !== null ? ` · benchmark ${indicator.potential.value}${indicator.potential.benchmarkCountry ? ` (${indicator.potential.benchmarkCountry})` : ''}` : ''}
          </p>
        </div>

        <div className="rounded-md border border-slate-border/60 bg-white p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">GDP per capita (BAU) · {macro?.targetYear ?? ''}</p>
          <p className="mt-0.5 text-sm text-slate-text">
            {gdpPerCapita !== null ? `$${gdpPerCapita.toLocaleString()}/person` : '—'}
            <span className="ml-1 text-[10.5px] text-slate-faint">· set once above, shared across all indicators</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-md border border-slate-border/60 bg-white p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Career duration</p>
          <div className="mt-1 flex items-center gap-1">
            <input
              type="number"
              min={1}
              value={careerYearsInput}
              onChange={(e) => setCareerYearsInput(e.target.value)}
              onBlur={commitCareerYears}
              className="w-20 rounded-md border border-slate-border px-2 py-1 text-xs"
            />
            <span className="text-xs text-slate-muted">years</span>
          </div>
          <p className="mt-1 text-[10.5px] text-slate-faint">Consultant assumption, not researched — default 40.</p>
        </div>

        <div className="rounded-md border border-slate-border/60 bg-white p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Target population</p>
          <textarea
            value={populationDescInput}
            onChange={(e) => setPopulationDescInput(e.target.value)}
            onBlur={commitPopulationDesc}
            placeholder='Who is impacted, e.g. "children aged 6 to 11"'
            rows={1}
            className="mt-1 w-full rounded-md border border-slate-border px-2 py-1 text-xs"
          />
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={() => researchPopulation.mutate(indicator.id)}
              disabled={!indicator.targetPopulationDescription || researchPopulation.isPending}
              className="rounded-md border border-slate-border px-2.5 py-1 text-xs font-semibold text-slate-muted hover:border-teal-dark hover:text-teal-dark disabled:opacity-50"
            >
              {researchPopulation.isPending ? 'Researching…' : 'Research'}
            </button>
            <input
              type="number"
              value={populationValueInput}
              onChange={(e) => setPopulationValueInput(e.target.value)}
              onBlur={commitPopulation}
              placeholder="Eligible population (mn)"
              className="flex-1 rounded-md border border-slate-border px-2 py-1 text-xs"
            />
          </div>
          {researchPopulation.isError && <p className="mt-1 text-xs text-bad">{(researchPopulation.error as Error).message}</p>}
          <div className="mt-1">
            <ProvenanceTag
              status={indicator.eligiblePopulation.status}
              sourceName={indicator.eligiblePopulation.sourceName}
              sourceUrl={indicator.eligiblePopulation.sourceUrl}
              rationale={indicator.eligiblePopulation.rationale}
              retrievedAt={indicator.eligiblePopulation.retrievedAt}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-slate-border/60 pt-2">
        <label className="text-[11px] font-semibold text-slate-muted">Override monetized value ($Bn)</label>
        <input
          type="number"
          value={overrideInput}
          onChange={(e) => setOverrideInput(e.target.value)}
          onBlur={commitOverride}
          placeholder="No override"
          className="w-32 rounded-md border border-slate-border px-2 py-1 text-xs"
        />
        {indicator.monetizedValueIsOverridden && (
          <button onClick={clearOverride} className="text-[11px] font-semibold text-teal-dark hover:underline">
            Clear override
          </button>
        )}
      </div>
    </div>
  );
}
