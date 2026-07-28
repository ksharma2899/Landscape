import { useEffect, useState } from 'react';
import type { Domain, GdpFactor, GdpIndicator } from '@landscape/shared';
import { indicatorValue } from '@landscape/shared';
import {
  useDeleteIndicator,
  useUpdateIndicator,
} from '../../api/useGdpFactors';
import { ProvenanceTag } from './ProvenanceTag';
import { Badge } from '../common/Badge';
import { GdpMonetizationPanel } from './GdpMonetizationPanel';

function fmtUsdBn(v: number): string {
  return `$${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}Bn`;
}

const FIELD_BORDER: Record<'current' | 'expected' | 'potential', string> = {
  current: '#5E7488',
  expected: '#17A2AE',
  potential: '#0A2E4C',
};

const FIELD_LABEL: Record<'current' | 'expected' | 'potential', string> = {
  current: 'Current state',
  expected: 'Expected · target year',
  potential: 'Potential · benchmark',
};

function BenchmarkBox({
  indicator,
  field,
  domain,
}: {
  indicator: GdpIndicator;
  field: 'current' | 'expected' | 'potential';
  domain: Domain;
}) {
  const updateIndicator = useUpdateIndicator(domain);
  const benchmark = indicator[field];
  const [local, setLocal] = useState(benchmark.value !== null ? String(benchmark.value) : '');
  const [country, setCountry] = useState(benchmark.benchmarkCountry ?? '');

  useEffect(() => {
    setLocal(benchmark.value !== null ? String(benchmark.value) : '');
    setCountry(benchmark.benchmarkCountry ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicator.id, benchmark.value, benchmark.benchmarkCountry]);

  function commit() {
    const parsed = local === '' ? null : parseFloat(local);
    if ((benchmark.value ?? null) === (Number.isFinite(parsed) ? parsed : null)) return;
    updateIndicator.mutate({
      id: indicator.id,
      patch: { [field]: { value: Number.isFinite(parsed as number) ? (parsed as number) : null } },
    });
  }

  function commitCountry() {
    const trimmed = country.trim() || null;
    if (trimmed === (benchmark.benchmarkCountry ?? null)) return;
    updateIndicator.mutate({ id: indicator.id, patch: { [field]: { benchmarkCountry: trimmed } } });
  }

  return (
    <div className="rounded-lg border border-[#E6EDF1] p-2.5" style={{ borderLeft: `3px solid ${FIELD_BORDER[field]}` }}>
      <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-muted">{FIELD_LABEL[field]}</p>
      <div className="flex items-baseline gap-1 text-navy">
        <input
          type="number"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={commit}
          className="w-16 border-none border-b-2 border-[#E6EDF1] bg-transparent font-serif text-[22px] font-bold text-navy outline-none focus:border-teal-dark"
        />
        <span className="text-xs text-slate-muted">{indicator.unit}</span>
      </div>
      {field === 'potential' && (
        <input
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          onBlur={commitCountry}
          placeholder="benchmark country"
          className="mt-0.5 w-full border-none border-b border-dashed border-[#C6D2DA] bg-transparent text-[10.5px] font-semibold text-teal-dark outline-none"
        />
      )}
      <div className="mt-1">
        <ProvenanceTag
          status={benchmark.status}
          sourceName={benchmark.sourceName}
          sourceUrl={benchmark.sourceUrl}
          rationale={benchmark.rationale}
          retrievedAt={benchmark.retrievedAt}
        />
      </div>
    </div>
  );
}

export function GdpIndicatorCard({ factor, indicator, domain }: { factor: GdpFactor; indicator: GdpIndicator; domain: Domain }) {
  const updateIndicator = useUpdateIndicator(domain);
  const deleteIndicator = useDeleteIndicator(domain);
  const value = indicatorValue(indicator);

  return (
    <div className="rounded-lg border border-[#E6EDF1] p-3">
      <div className="flex items-center gap-2">
        <span className="h-5 w-[5px] shrink-0 rounded-sm bg-teal" />
        <input
          defaultValue={indicator.name}
          onBlur={(e) => {
            if (e.target.value.trim() && e.target.value !== indicator.name) {
              updateIndicator.mutate({ id: indicator.id, patch: { name: e.target.value.trim() } });
            }
          }}
          className="flex-1 border-none bg-transparent font-sans text-[13.5px] font-bold text-[#16293A] outline-none"
        />
        {indicator.aiSourced && <Badge tone="teal">AI</Badge>}
        {indicator.finalized && <span className="shrink-0 font-serif text-sm font-semibold text-navy">{fmtUsdBn(value)}</span>}
        <button onClick={() => deleteIndicator.mutate({ id: indicator.id, factorId: factor.id })} className="shrink-0 text-[13px] text-slate-faint hover:text-bad">
          ✕
        </button>
      </div>

      {indicator.finalized ? (
        <div className="mt-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <BenchmarkBox indicator={indicator} field="current" domain={domain} />
            <BenchmarkBox indicator={indicator} field="expected" domain={domain} />
            <BenchmarkBox indicator={indicator} field="potential" domain={domain} />
          </div>
          <GdpMonetizationPanel indicator={indicator} domain={domain} />
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-slate-faint">Not finalized — use "Finalize indicators" below to unlock benchmarks &amp; monetization.</p>
      )}
    </div>
  );
}
