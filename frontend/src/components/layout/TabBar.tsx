import { useSelection, useSelectionDispatch, type TabId } from '../../context/SelectionContext';

const TABS: { id: TabId; label: string; enabled: boolean; disabledNote?: string }[] = [
  { id: 'indicators', label: 'Thematic indicators', enabled: true },
  { id: 'comparison', label: 'State dossier · Comparison', enabled: true },
  { id: 'actors', label: 'Actors (stub data)', enabled: true },
  { id: 'gdp', label: 'GDP analysis', enabled: true },
];

export function TabBar() {
  const { activeTab } = useSelection();
  const dispatch = useSelectionDispatch();

  return (
    <nav className="flex items-center gap-1 rounded-lg bg-navy/95 p-1">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() =>
            tab.enabled
              ? dispatch({ type: 'SET_TAB', tab: tab.id })
              : dispatch({ type: 'SET_TOAST', message: `${tab.label}: ${tab.disabledNote}` })
          }
          className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
            tab.enabled && activeTab === tab.id
              ? 'bg-teal text-white'
              : tab.enabled
                ? 'text-slate-faint hover:text-white'
                : 'text-slate-faint/50'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
