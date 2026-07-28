import { useState } from 'react';
import type { Domain, GdpFactor, GdpIndicatorSuggestion } from '@landscape/shared';
import { computeFactorTotal } from '@landscape/shared';
import {
  useCreateIndicator,
  useDeleteFactor,
  useFinalizeIndicators,
  useGdpNarrative,
  useSuggestIndicators,
  useUpdateFactor,
} from '../../api/useGdpFactors';
import { Badge } from '../common/Badge';
import { GdpIndicatorCard } from './GdpIndicatorCard';

function fmtUsdBn(v: number): string {
  return `$${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}Bn`;
}

export function GdpFactorCard({ factor, domain, grandTotal }: { factor: GdpFactor; domain: Domain; grandTotal: number }) {
  const updateFactor = useUpdateFactor(domain);
  const deleteFactor = useDeleteFactor(domain);
  const createIndicator = useCreateIndicator(domain);
  const suggestIndicators = useSuggestIndicators();
  const finalizeIndicators = useFinalizeIndicators(domain);
  const narrative = useGdpNarrative();

  const [open, setOpen] = useState(true);
  const [narrativeText, setNarrativeText] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [suggestions, setSuggestions] = useState<GdpIndicatorSuggestion[] | null>(null);

  const total = computeFactorTotal(factor.indicators);
  const shareW = grandTotal > 0 ? Math.max(2, (total / grandTotal) * 100) : 0;
  const anyUnfinalized = factor.indicators.some((i) => !i.finalized);

  function explain() {
    narrative.mutate({ domain, factorName: factor.name }, { onSuccess: setNarrativeText });
  }

  function addIndicator() {
    if (!newName.trim() || !newUnit.trim()) return;
    createIndicator.mutate({ factorId: factor.id, name: newName.trim(), unit: newUnit.trim() });
    setNewName('');
    setNewUnit('');
  }

  function requestSuggestions() {
    suggestIndicators.mutate({ factorId: factor.id, domain, factorName: factor.name }, { onSuccess: setSuggestions });
  }

  function acceptSuggestion(s: GdpIndicatorSuggestion) {
    createIndicator.mutate({ factorId: factor.id, name: s.name, unit: s.unit, aiSourced: true });
    setSuggestions((prev) => (prev ? prev.filter((x) => x !== s) : prev));
  }

  function finalizeAll() {
    const ids = factor.indicators.filter((i) => !i.finalized).map((i) => i.id);
    if (ids.length) finalizeIndicators.mutate(ids);
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-border bg-white">
      <div className="flex items-center gap-2.5 border-b border-[#EEF3F6] bg-[#F7FAFB] px-3.5 py-2.5">
        <button onClick={() => setOpen((o) => !o)} className="w-3.5 shrink-0 text-xs text-slate-muted">
          {open ? '▾' : '▸'}
        </button>
        <input
          defaultValue={factor.name}
          onBlur={(e) => {
            if (e.target.value.trim() && e.target.value !== factor.name) {
              updateFactor.mutate({ id: factor.id, patch: { name: e.target.value.trim() } });
            }
          }}
          className="flex-1 border-none bg-transparent font-serif text-[15px] font-bold text-navy outline-none"
        />
        {factor.aiSourced && <Badge tone="teal">AI</Badge>}
        <span className="shrink-0 font-serif text-[15px] font-bold text-teal-dark">{fmtUsdBn(total)}</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            deleteFactor.mutate(factor.id);
          }}
          className="shrink-0 text-sm text-slate-faint hover:text-bad"
        >
          ✕
        </button>
      </div>

      {open && (
        <div className="p-3.5">
          <div className="mb-3 flex items-start gap-2">
            <span className="w-16 shrink-0 pt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-slate-muted">Rationale</span>
            <textarea
              defaultValue={factor.rationale ?? ''}
              onBlur={(e) => {
                if (e.target.value !== (factor.rationale ?? '')) {
                  updateFactor.mutate({ id: factor.id, patch: { rationale: e.target.value } });
                }
              }}
              rows={2}
              placeholder="Why does this factor drive GDP growth?"
              className="flex-1 resize-y rounded-md border border-[#EEF3F6] bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-text outline-none focus:border-teal-dark"
            />
            <button
              onClick={explain}
              disabled={narrative.isPending}
              className="shrink-0 whitespace-nowrap rounded-md border border-slate-border px-2.5 py-1.5 text-[11px] font-semibold text-slate-muted hover:border-teal-dark hover:text-teal-dark disabled:opacity-50"
            >
              {narrative.isPending ? 'Thinking…' : 'Explain'}
            </button>
          </div>

          {narrativeText && <p className="mb-3 rounded-md bg-[#F7FAFB] p-3 text-xs text-slate-text">{narrativeText}</p>}
          {narrative.isError && <p className="mb-3 text-xs text-bad">{(narrative.error as Error).message}</p>}

          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[#EEF3F6]">
            <div className="h-full rounded-full bg-teal-dark" style={{ width: `${shareW}%` }} />
          </div>
          <p className="mb-3 text-[10px] text-slate-faint">
            {grandTotal > 0 ? `${Math.round((total / grandTotal) * 100)}% of modelled upside` : 'no monetized value yet'}
          </p>

          <div className="space-y-3">
            {factor.indicators.map((indicator) => (
              <GdpIndicatorCard key={indicator.id} factor={factor} indicator={indicator} domain={domain} />
            ))}
          </div>

          {suggestions && suggestions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.name}
                  onClick={() => acceptSuggestion(s)}
                  title={s.rationale}
                  className="rounded-md border border-teal/40 bg-teal/5 px-2 py-1 text-[11px] text-teal-dark hover:bg-teal/10"
                >
                  + {s.name} ({s.unit})
                </button>
              ))}
            </div>
          )}
          {suggestIndicators.isError && <p className="mt-2 text-xs text-bad">{(suggestIndicators.error as Error).message}</p>}
          {finalizeIndicators.isError && <p className="mt-2 text-xs text-bad">{(finalizeIndicators.error as Error).message}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Indicator name"
              className="flex-1 rounded-md border border-slate-border px-2 py-1 text-xs"
            />
            <input
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="Unit"
              className="w-24 rounded-md border border-slate-border px-2 py-1 text-xs"
            />
            <button onClick={addIndicator} className="rounded-md border border-slate-border px-3 py-1 text-[11px] font-semibold text-slate-muted hover:border-teal-dark hover:text-teal-dark">
              + Indicator
            </button>
            <button
              onClick={requestSuggestions}
              disabled={suggestIndicators.isPending}
              className="rounded-md border border-teal/40 bg-white px-3 py-1 text-[11px] font-semibold text-teal-dark hover:bg-teal/5 disabled:opacity-50"
            >
              {suggestIndicators.isPending ? 'Thinking…' : '✨ Suggest indicators'}
            </button>
            {anyUnfinalized && (
              <button
                onClick={finalizeAll}
                disabled={finalizeIndicators.isPending}
                className="ml-auto rounded-md bg-navy px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0d3a61] disabled:opacity-50"
              >
                {finalizeIndicators.isPending ? 'Researching…' : 'Finalize indicators → unlock benchmarks'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
