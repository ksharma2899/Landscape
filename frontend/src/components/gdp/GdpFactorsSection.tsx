import { useState } from 'react';
import type { Domain, GdpFactorSuggestion } from '@landscape/shared';
import { computeGrandTotal } from '@landscape/shared';
import { useCreateFactor, useGdpFactors, useGdpMacro, useSuggestFactors } from '../../api/useGdpFactors';
import { Badge } from '../common/Badge';
import { GdpFactorCard } from './GdpFactorCard';
import { GdpRollupSummary } from './GdpRollupSummary';

export function GdpFactorsSection({ domain }: { domain: Domain }) {
  const { data: factors } = useGdpFactors(domain);
  const { data: macro } = useGdpMacro();
  const createFactor = useCreateFactor(domain);
  const suggestFactors = useSuggestFactors();

  const [newFactorName, setNewFactorName] = useState('');
  const [suggestions, setSuggestions] = useState<GdpFactorSuggestion[] | null>(null);

  const grandTotal = computeGrandTotal(factors ?? []);

  function addFactor() {
    if (!newFactorName.trim()) return;
    createFactor.mutate({ name: newFactorName.trim() });
    setNewFactorName('');
  }

  function requestSuggestions() {
    suggestFactors.mutate(domain, { onSuccess: setSuggestions });
  }

  function acceptSuggestion(s: GdpFactorSuggestion) {
    createFactor.mutate({ name: s.name, rationale: s.rationale, aiSourced: true });
    setSuggestions((prev) => (prev ? prev.filter((x) => x !== s) : prev));
  }

  return (
    <section className="space-y-3">
      <h2 className="font-serif text-lg font-semibold text-navy">Upswing factors · {domain}</h2>

      <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-slate-muted">
        <span className="font-semibold uppercase tracking-wide">Provenance</span>
        <span className="inline-flex items-center gap-1.5">
          <Badge tone="muted">AI-suggested</Badge>not yet researched
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Badge tone="good">AI-researched</Badge>sourced by the backend
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Badge tone="orange">Edited</Badge>consultant-edited
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Badge tone="muted">Entered</Badge>manually entered
        </span>
      </div>

      {factors && factors.length === 0 && (
        <p className="text-sm text-slate-muted">No upswing factors yet — add one manually or ask for suggestions below.</p>
      )}

      <div className="space-y-3">
        {factors?.map((factor) => (
          <GdpFactorCard key={factor.id} factor={factor} domain={domain} grandTotal={grandTotal} />
        ))}
      </div>

      <div className="rounded-lg border border-slate-border bg-white p-3.5">
        {suggestFactors.isError && <p className="mb-2 text-xs text-bad">{(suggestFactors.error as Error).message}</p>}

        {suggestions && suggestions.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s.name}
                onClick={() => acceptSuggestion(s)}
                title={s.rationale}
                className="rounded-md border border-teal/40 bg-teal/5 px-2 py-1 text-[11px] text-teal-dark hover:bg-teal/10"
              >
                + {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={newFactorName}
            onChange={(e) => setNewFactorName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addFactor()}
            placeholder="Add an upswing factor (e.g. AI integration in education)"
            className="min-w-[220px] flex-1 rounded-md border border-dashed border-slate-border px-3 py-2 text-xs"
          />
          <button onClick={addFactor} className="rounded-md border border-dashed border-slate-border px-4 py-2 text-xs font-semibold text-slate-text hover:border-teal-dark hover:text-teal-dark">
            + Add upswing factor
          </button>
          <button
            onClick={requestSuggestions}
            disabled={suggestFactors.isPending}
            className="rounded-md bg-teal-dark px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c6873] disabled:opacity-50"
          >
            {suggestFactors.isPending ? 'Thinking…' : '✨ Suggest a factor (reasoning agent)'}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-[#EDE0C4] bg-[#FBF6EC] p-3 text-[11.5px] leading-relaxed text-[#7A5B1E]">
        Every AI-generated or researched number is a starting point, not a final answer — edit, override, and re-source before
        external use. Monetization is nominal (undiscounted) value; confirm currency basis and cross-factor double-counting
        before totals are cited externally.
      </div>

      {factors && macro && <GdpRollupSummary factors={factors} macro={macro} />}
    </section>
  );
}
