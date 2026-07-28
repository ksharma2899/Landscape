import { useSourcesContext } from './SourcesContext';

/**
 * Always-visible citation footer — requirement 4 explicitly rejects
 * hover-only citations, so this renders as plain text, not a tooltip.
 */
export function SourceCitation({ sourceKey, referencePeriod }: { sourceKey: string; referencePeriod?: string }) {
  const { getSource } = useSourcesContext();
  const source = getSource(sourceKey);

  if (!source) {
    return <p className="text-xs text-slate-faint">Source: unknown ({sourceKey})</p>;
  }

  return (
    <p className="text-xs text-slate-muted">
      Source:{' '}
      <a href={source.url} target="_blank" rel="noreferrer" className="underline decoration-slate-faint hover:text-teal-dark">
        {source.name}
      </a>{' '}
      · {source.publisher} · {referencePeriod ?? source.year}
    </p>
  );
}
