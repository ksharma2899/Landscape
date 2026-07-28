import { useSelection, useSelectionDispatch } from '../../context/SelectionContext';
import { useDistricts } from '../../api/useGeography';
import { DistrictChip } from './DistrictChip';

/**
 * Rendered once in App.tsx (not per-tab), so the selection is visibly
 * persistent as the user moves between tabs (requirement 3).
 */
export function SelectionTray() {
  const { selectedDistricts } = useSelection();
  const dispatch = useSelectionDispatch();
  const { data: districts } = useDistricts();
  const nameByCode = new Map((districts ?? []).map((d) => [d.districtLgdCode, d.districtName]));

  if (!selectedDistricts.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-border bg-[#F7FAFB] px-6 py-2.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted">
        Comparing {selectedDistricts.length} district{selectedDistricts.length > 1 ? 's' : ''}:
      </span>
      {selectedDistricts.map((code, i) => (
        <DistrictChip
          key={code}
          index={i}
          label={nameByCode.get(code) ?? code}
          onRemove={() => dispatch({ type: 'REMOVE_DISTRICT', districtLgdCode: code })}
        />
      ))}
      <button
        onClick={() => dispatch({ type: 'CLEAR_SELECTION' })}
        className="text-xs font-semibold text-teal-dark hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
