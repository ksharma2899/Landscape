import { useSourcesContext } from '../citations/SourcesContext';

/** Warm tan for population-level survey/census instruments, green for
 * administrative/programmatic systems — same family distinction the design
 * system uses elsewhere, applied here as a permanent provenance strip. */
function dotColor(type: string): string {
  return type === 'survey' || type === 'census' ? '#C98A2B' : '#3A8E5F';
}

export function SourceTagsRow({ sourceKeys }: { sourceKeys: string[] }) {
  const { getSource } = useSourcesContext();
  const distinctKeys = [...new Set(sourceKeys)];
  if (!distinctKeys.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {distinctKeys.map((key) => {
        const source = getSource(key);
        if (!source) return null;
        return (
          <span
            key={key}
            title={source.publisher}
            className="inline-flex items-center gap-1 rounded-full border border-slate-border bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-muted"
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: dotColor(source.type) }} />
            {source.name} {source.year}
          </span>
        );
      })}
    </div>
  );
}
