import type { ProvenanceStatus } from '@landscape/shared';
import { Badge } from '../common/Badge';

const STATUS_LABEL: Record<ProvenanceStatus, string> = {
  ai_suggested: 'AI-suggested',
  ai_researched: 'AI-researched',
  user_edited: 'Edited',
  user_entered: 'Entered',
};

const STATUS_TONE: Record<ProvenanceStatus, 'good' | 'orange' | 'muted'> = {
  ai_suggested: 'muted',
  ai_researched: 'good',
  user_edited: 'orange',
  user_entered: 'muted',
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString();
}

/**
 * Per-cell provenance display — distinct from the registry-based
 * `SourceCitation` (which looks up a fixed sourceKey): this shows the
 * source/rationale for one specific editable value, since it varies per
 * row/edit rather than coming from a shared source registry.
 *
 * Deliberately verbose rather than a compact one-liner: the whole point is
 * that a consultant can verify an AI-researched number without re-running the
 * search themselves, so the actual URL text and the rationale sentence both
 * render in full, not hidden behind a truncated badge.
 */
export function ProvenanceTag({
  status,
  sourceName,
  sourceUrl,
  rationale,
  retrievedAt,
}: {
  status: ProvenanceStatus;
  sourceName?: string | null;
  sourceUrl?: string | null;
  rationale?: string | null;
  retrievedAt?: string | null;
}) {
  const date = formatDate(retrievedAt ?? null);
  const hasDetail = Boolean(sourceName || sourceUrl || rationale);

  return (
    <div className="text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
        {date && <span className="text-slate-faint">{date}</span>}
      </div>
      {hasDetail && (
        <div className="mt-1 space-y-0.5 rounded-md bg-[#F7FAFB] px-1.5 py-1">
          {sourceName && <p className="text-[10.5px] font-semibold text-slate-text">{sourceName}</p>}
          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-[10px] text-teal-dark underline decoration-teal/40 hover:text-teal"
              title={sourceUrl}
            >
              {sourceUrl}
            </a>
          )}
          {rationale && <p className="text-[10.5px] leading-snug text-slate-muted">{rationale}</p>}
        </div>
      )}
    </div>
  );
}
