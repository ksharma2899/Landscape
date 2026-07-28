export function DownloadButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-md border border-slate-border px-2.5 py-1 text-xs font-semibold text-slate-muted hover:border-teal-dark hover:text-teal-dark"
    >
      {label}
    </button>
  );
}
