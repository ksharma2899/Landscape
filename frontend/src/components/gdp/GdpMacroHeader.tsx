import { useEffect, useState } from 'react';
import type { Domain } from '@landscape/shared';
import { computeCagr, computeGrandTotal, computePctOfGrowthGapExplained } from '@landscape/shared';
import { useGdpMacro, useUpdateGdpMacro, useGdpFactors, useResearchGdpPerCapita } from '../../api/useGdpFactors';
import { ProvenanceTag } from './ProvenanceTag';

function fmtUsdBn(v: number): string {
  return `$${(v / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })}T`;
}

/** Same value, but scaled to whichever unit (T/Bn/M) reads best — factor totals are usually much smaller than the macro GDP figures. */
function fmtUsdFlexible(vBn: number): string {
  const abs = Math.abs(vBn);
  if (abs >= 1000) return `$${(vBn / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })}T`;
  if (abs >= 1) return `$${vBn.toLocaleString(undefined, { maximumFractionDigits: 1 })}Bn`;
  return `$${(vBn * 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}M`;
}

export function GdpMacroHeader({ domain }: { domain: Domain }) {
  const { data: macro } = useGdpMacro();
  const { data: factors } = useGdpFactors(domain);
  const updateMacro = useUpdateGdpMacro();
  const researchPerCapita = useResearchGdpPerCapita();

  const [gdpTodayInput, setGdpTodayInput] = useState('');
  const [gdpProjInput, setGdpProjInput] = useState('');
  const [perCapitaInput, setPerCapitaInput] = useState('');
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (macro && !initialized) {
      setGdpTodayInput(String(macro.gdpToday.value ?? ''));
      setGdpProjInput(String(macro.gdpProjection2047.value ?? ''));
      setPerCapitaInput(String(macro.gdpPerCapita2047.value ?? ''));
      setInitialized(true);
    }
  }, [macro, initialized]);

  useEffect(() => {
    if (macro && initialized) setPerCapitaInput((prev) => (researchPerCapita.isPending ? prev : String(macro.gdpPerCapita2047.value ?? '')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [macro?.gdpPerCapita2047.value]);

  if (!macro) {
    return <section className="mb-6 rounded-lg border border-slate-border bg-white p-4 text-sm text-slate-muted">Loading…</section>;
  }

  const gdpTodayNum = parseFloat(gdpTodayInput);
  const gdpProjNum = parseFloat(gdpProjInput);
  const validInputs = Number.isFinite(gdpTodayNum) && gdpTodayNum > 0 && Number.isFinite(gdpProjNum) && gdpProjNum > 0;
  const currentYear = new Date().getFullYear();
  const cagr = validInputs ? computeCagr(gdpTodayNum, gdpProjNum, currentYear, macro.targetYear) : null;

  const grandTotal = computeGrandTotal(factors ?? []);
  // The growth gap upswing factors explain is (aspirational target - BAU baseline),
  // not (target - today) — BAU is current GDP compounded at an assumed CAGR,
  // a different figure from the raw "today" input. Falls back to gdpToday
  // when BAU hasn't been researched/set yet for this macro record.
  const bauGdp = macro.gdpBau2047.value ?? gdpTodayNum;
  // gdpProjNum/bauGdp are already in USD Bn (same unit as macro.value and grandTotal) — no rescaling needed.
  const gapBn = validInputs && Number.isFinite(bauGdp) ? Math.max(0, gdpProjNum - bauGdp) : 0;
  const pctExplained = gapBn > 0 ? computePctOfGrowthGapExplained(grandTotal, bauGdp, gdpProjNum) : 0;
  const residualBn = Math.max(0, gapBn - grandTotal);
  const barWidth = Math.min(100, Math.max(0, pctExplained));

  function commitGdpToday() {
    if (Number.isFinite(gdpTodayNum) && gdpTodayNum > 0 && gdpTodayNum !== macro!.gdpToday.value) {
      updateMacro.mutate({ gdpToday: gdpTodayNum });
    }
  }

  function commitGdpProjection() {
    if (Number.isFinite(gdpProjNum) && gdpProjNum > 0 && gdpProjNum !== macro!.gdpProjection2047.value) {
      updateMacro.mutate({ gdpProjection2047: gdpProjNum });
    }
  }

  const perCapitaNum = parseFloat(perCapitaInput);
  function commitPerCapita() {
    if (Number.isFinite(perCapitaNum) && perCapitaNum > 0 && perCapitaNum !== macro!.gdpPerCapita2047.value) {
      updateMacro.mutate({ gdpPerCapita2047: perCapitaNum });
    }
  }

  return (
    <section className="mb-6">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-slate-border bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">GDP today</p>
          <input
            type="number"
            value={gdpTodayInput}
            onChange={(e) => setGdpTodayInput(e.target.value)}
            onBlur={commitGdpToday}
            className="mt-1 w-full rounded-md border border-slate-border px-2 py-1 font-serif text-xl font-semibold text-navy"
          />
          <p className="mt-1 text-xs text-slate-faint">$Bn · {Number.isFinite(gdpTodayNum) ? fmtUsdBn(gdpTodayNum) : '—'}</p>
          <div className="mt-2">
            <ProvenanceTag
              status={macro.gdpToday.status}
              sourceName={macro.gdpToday.sourceName}
              sourceUrl={macro.gdpToday.sourceUrl}
              rationale={macro.gdpToday.rationale}
              retrievedAt={macro.gdpToday.retrievedAt}
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-border bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">GDP target · {macro.targetYear}</p>
          <input
            type="number"
            value={gdpProjInput}
            onChange={(e) => setGdpProjInput(e.target.value)}
            onBlur={commitGdpProjection}
            className="mt-1 w-full rounded-md border border-slate-border px-2 py-1 font-serif text-xl font-semibold text-navy"
          />
          <p className="mt-1 text-xs text-slate-faint">$Bn · {Number.isFinite(gdpProjNum) ? fmtUsdBn(gdpProjNum) : '—'}</p>
          <div className="mt-2">
            <ProvenanceTag
              status={macro.gdpProjection2047.status}
              sourceName={macro.gdpProjection2047.sourceName}
              sourceUrl={macro.gdpProjection2047.sourceUrl}
              rationale={macro.gdpProjection2047.rationale}
              retrievedAt={macro.gdpProjection2047.retrievedAt}
            />
          </div>
        </div>

        <div className="rounded-lg bg-navy p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-faint">Expected CAGR · computed</p>
          <p className="mt-1 font-serif text-2xl font-semibold">{cagr !== null ? `${(cagr * 100).toFixed(1)}%` : '—'}</p>
          <p className="mt-1 text-[10.5px] text-slate-faint">
            (target ÷ today) ^ (1 / {macro.targetYear - currentYear} yrs) − 1 · not an LLM output
          </p>
        </div>

        <div className="rounded-lg border border-slate-border bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">Modelled upside · Σ factors</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-teal-dark">{fmtUsdFlexible(grandTotal)}</p>
          <p className="mt-1 text-xs text-slate-faint">
            {gapBn > 0 ? `${pctExplained.toFixed(0)}% of the ${fmtUsdFlexible(gapBn)} growth gap` : 'set GDP today & target above'}
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-slate-border bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">GDP per capita · {macro.targetYear}</p>
            <p className="text-[10.5px] text-slate-faint">Used in every indicator's monetization formula below</p>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-serif text-lg font-semibold text-navy">$</span>
            <input
              type="number"
              value={perCapitaInput}
              onChange={(e) => setPerCapitaInput(e.target.value)}
              onBlur={commitPerCapita}
              placeholder="—"
              className="w-28 border-none border-b-2 border-slate-border bg-transparent font-serif text-lg font-semibold text-navy outline-none focus:border-teal-dark"
            />
            <span className="text-xs text-slate-muted">/person</span>
          </div>
          <button
            onClick={() => researchPerCapita.mutate()}
            disabled={researchPerCapita.isPending}
            className="rounded-md border border-slate-border px-2.5 py-1 text-[11px] font-semibold text-slate-muted hover:border-teal-dark hover:text-teal-dark disabled:opacity-50"
          >
            {researchPerCapita.isPending ? 'Researching…' : 'Research'}
          </button>
        </div>
        {researchPerCapita.isError && <p className="mt-1 text-xs text-bad">{(researchPerCapita.error as Error).message}</p>}
        <div className="mt-2 max-w-xl">
          <ProvenanceTag
            status={macro.gdpPerCapita2047.status}
            sourceName={macro.gdpPerCapita2047.sourceName}
            sourceUrl={macro.gdpPerCapita2047.sourceUrl}
            rationale={macro.gdpPerCapita2047.rationale}
            retrievedAt={macro.gdpPerCapita2047.retrievedAt}
          />
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-slate-border bg-white p-4">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-navy">Growth-gap coverage</span>
          <span className="text-[11px] text-slate-muted">
            Modelled {fmtUsdFlexible(grandTotal)} · residual {fmtUsdFlexible(residualBn)} · gap {fmtUsdFlexible(gapBn)}
          </span>
        </div>
        <div className="flex h-4 overflow-hidden rounded-full bg-[#EEF3F6]">
          <div
            className="flex items-center justify-end bg-gradient-to-r from-teal-dark to-teal px-1.5 text-[9.5px] font-bold text-white"
            style={{ width: `${barWidth}%` }}
          >
            {barWidth >= 8 ? `${pctExplained.toFixed(0)}%` : ''}
          </div>
        </div>
      </div>
    </section>
  );
}
