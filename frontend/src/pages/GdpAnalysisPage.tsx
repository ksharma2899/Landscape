import { useState } from 'react';
import type { Domain } from '@landscape/shared';
import { computeGrandTotal } from '@landscape/shared';
import { useGdpReference } from '../api/useGdp';
import { useGdpFactors } from '../api/useGdpFactors';
import { useObservations } from '../api/useObservations';
import { useIndicators } from '../api/useIndicators';
import { GdpChatPanel } from '../components/gdp/GdpChatPanel';
import { GdpMacroHeader } from '../components/gdp/GdpMacroHeader';
import { GdpFactorsSection } from '../components/gdp/GdpFactorsSection';
import { Badge } from '../components/common/Badge';
import { latestPerEntity } from '../lib/observations';

const DOMAINS: Domain[] = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
];

function fmtUsdFlexible(vBn: number): string {
  const abs = Math.abs(vBn);
  if (abs >= 1000) return `$${(vBn / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })}T`;
  if (abs >= 1) return `$${vBn.toLocaleString(undefined, { maximumFractionDigits: 1 })}Bn`;
  return `$${(vBn * 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}M`;
}

export function GdpAnalysisPage() {
  const [domain, setDomain] = useState<Domain>('Education and skills');
  const { data: reference } = useGdpReference();
  const { data: factors } = useGdpFactors(domain);
  const { data: domainObservations } = useObservations({ domain });
  const { data: indicators } = useIndicators(domain);
  const nameByIndicatorId = new Map((indicators ?? []).map((i) => [i.indicatorId, i.indicatorName]));

  const nationalByIndicator = new Map<string, { name: string; unit: string; total: number; count: number; period: string; placeholder: boolean }>();
  // "National average" must be one period's worth of values per indicator —
  // some now carry real NFHS-4 + NFHS-5 history, so pick the latest.
  latestPerEntity(domainObservations ?? [])
    .filter((o) => o.districtLgdCode === null)
    .forEach((o) => {
      const entry = nationalByIndicator.get(o.indicatorId) ?? {
        name: nameByIndicatorId.get(o.indicatorId) ?? o.indicatorId,
        unit: o.unit,
        total: 0,
        count: 0,
        period: o.referencePeriod,
        placeholder: o.isPlaceholder,
      };
      entry.total += o.value;
      entry.count += 1;
      nationalByIndicator.set(o.indicatorId, entry);
    });

  const issueAreaRef = reference?.issueAreas[domain];
  const grandTotal = computeGrandTotal(factors ?? []);

  return (
    <main className="mx-auto max-w-6xl px-6 py-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-xl font-bold text-navy">GDP Estimation · India 2047</h1>
          <p className="mt-0.5 text-xs text-slate-muted">
            Bottom-up, factor-by-factor human-capital model · every number editable &amp; sourced
          </p>
        </div>
        <span className="rounded-full border border-slate-border px-3 py-1 text-[10.5px] font-semibold text-slate-muted">
          {domain} · {factors?.length ?? 0} factors · {fmtUsdFlexible(grandTotal)} modelled
        </span>
      </div>

      <section className="mb-4 rounded-lg border border-slate-border bg-white p-4">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-muted">Issue area</span>
          <span className="text-[11px] text-slate-faint">
            Bottom-up model · everything below is scoped to this issue area and fully editable
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DOMAINS.map((d) => (
            <button
              key={d}
              onClick={() => setDomain(d)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                domain === d ? 'border-navy bg-navy text-white' : 'border-slate-border text-slate-text'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6">
        <GdpChatPanel key={domain} domain={domain} />
      </section>

      <GdpMacroHeader domain={domain} />

      <div className="mb-6">
        <GdpFactorsSection domain={domain} />
      </div>

      <section className="mb-6 rounded-lg border border-slate-border bg-white p-4">
        <h2 className="mb-3 font-serif text-lg font-semibold text-navy">Current levels · {domain}</h2>
        <p className="mb-2 text-xs text-slate-muted">
          National averages pulled directly from this platform's own indicator data (Phase 1) — not re-derived.
        </p>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-border">
              <th className="px-2 py-1.5 font-semibold text-slate-muted">Indicator</th>
              <th className="px-2 py-1.5 font-semibold text-slate-muted">National average</th>
              <th className="px-2 py-1.5 font-semibold text-slate-muted">Reference period</th>
              <th className="px-2 py-1.5 font-semibold text-slate-muted">Status</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(nationalByIndicator.entries()).map(([id, e]) => (
              <tr key={id} className="border-b border-slate-border/40">
                <td className="px-2 py-1.5 text-slate-text">{e.name}</td>
                <td className="px-2 py-1.5 text-slate-text">{(e.total / e.count).toFixed(1)} {e.unit}</td>
                <td className="px-2 py-1.5 text-slate-text">{e.period}</td>
                <td className="px-2 py-1.5">
                  {e.placeholder ? <Badge tone="bad">Placeholder demo data</Badge> : <Badge tone="good">Real data</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-slate-border bg-white p-4">
        <h2 className="mb-3 font-serif text-lg font-semibold text-navy">Government targets & commitments · {domain}</h2>
        {!issueAreaRef || issueAreaRef.governmentTargets.length === 0 ? (
          <p className="text-sm text-slate-muted">{issueAreaRef?.needsCurationNote ?? 'Loading…'}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-border">
                <th className="px-2 py-1.5 font-semibold text-slate-muted">Target</th>
                <th className="px-2 py-1.5 font-semibold text-slate-muted">Value</th>
                <th className="px-2 py-1.5 font-semibold text-slate-muted">Target year</th>
                <th className="px-2 py-1.5 font-semibold text-slate-muted">Source</th>
              </tr>
            </thead>
            <tbody>
              {issueAreaRef.governmentTargets.map((t, i) => (
                <tr key={i} className="border-b border-slate-border/40">
                  <td className="px-2 py-1.5 text-slate-text">{t.label}</td>
                  <td className="px-2 py-1.5 text-slate-text">{t.targetValue ?? '—'}</td>
                  <td className="px-2 py-1.5 text-slate-text">{t.targetYear ?? '—'}</td>
                  <td className="px-2 py-1.5 text-slate-faint">{t.sourceNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
