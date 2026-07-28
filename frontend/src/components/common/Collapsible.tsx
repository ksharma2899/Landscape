import { useState, type ReactNode } from 'react';

export function Collapsible({
  title,
  defaultOpen = true,
  headerExtra,
  children,
}: {
  title: ReactNode;
  defaultOpen?: boolean;
  headerExtra?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border border-slate-border bg-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className={`inline-block text-slate-muted transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
          <span className="min-w-0 flex-1 truncate font-serif text-sm font-semibold text-navy">{title}</span>
        </button>
        {headerExtra}
      </div>
      {open && <div className="border-t border-slate-border px-4 py-3">{children}</div>}
    </div>
  );
}
