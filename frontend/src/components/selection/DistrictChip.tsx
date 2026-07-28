import { comparisonColor } from '../../theme/colors';

export function DistrictChip({
  label,
  index,
  onRemove,
}: {
  label: string;
  index: number;
  onRemove: () => void;
}) {
  const color = comparisonColor(index);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
      style={{ backgroundColor: color }}
    >
      {label}
      <button onClick={onRemove} aria-label={`Remove ${label}`} className="text-white/80 hover:text-white">
        ×
      </button>
    </span>
  );
}
