import { TabBar } from './TabBar';
import { useSelection } from '../../context/SelectionContext';

export function Header() {
  const { toast } = useSelection();

  return (
    <header className="bg-navy px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal text-sm font-bold text-white">
            Li
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-white">Landscape Intelligence · India</p>
            <p className="text-xs text-slate-faint">Bridgespan · India office</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <TabBar />
          <a
            href="/api/export/all"
            className="whitespace-nowrap text-xs font-semibold text-slate-faint hover:text-white hover:underline"
          >
            Download full dataset
          </a>
        </div>
      </div>
      {toast && <p className="mt-2 text-xs font-semibold text-accent-orange">{toast}</p>}
    </header>
  );
}
