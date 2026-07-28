export function Toggle({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="inline-flex rounded-md border border-slate-border bg-white p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
            value === opt.value ? 'bg-navy text-white' : 'text-slate-muted hover:text-navy'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
