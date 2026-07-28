export interface PeerRow {
  stateLgdCode: string;
  stateName: string;
  value: number;
}

/**
 * Peers are the states with the closest value on the same metric — a real
 * "closest need profile" (nearest value, not nearest geography or
 * alphabet). The selected state renders first in the accent color to
 * visually anchor the comparison.
 */
export function PeerBenchmarking({
  stateLgdCode,
  stateName,
  allStateValues,
  unit,
}: {
  stateLgdCode: string;
  stateName: string;
  allStateValues: PeerRow[];
  unit: string;
}) {
  const self = allStateValues.find((s) => s.stateLgdCode === stateLgdCode);
  if (!self) return <p className="text-xs text-slate-faint">No data.</p>;

  const peers = allStateValues
    .filter((s) => s.stateLgdCode !== stateLgdCode)
    .map((s) => ({ ...s, distance: Math.abs(s.value - self.value) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);

  const rows = [self, ...peers];
  const max = Math.max(...rows.map((r) => r.value), 1);
  const peerMean = peers.length ? peers.reduce((a, p) => a + p.value, 0) / peers.length : null;
  const comparison = peerMean === null ? null : self.value > peerMean ? 'above' : self.value < peerMean ? 'below' : 'in line with';

  return (
    <div>
      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={r.stateLgdCode} className="flex items-center gap-2 text-xs">
            <span className="w-24 shrink-0 truncate text-slate-text">{r.stateName}</span>
            <div className="group relative h-3 flex-1 rounded-full bg-[#EEF3F6]">
              <div
                className="h-3 rounded-full"
                style={{ width: `${Math.max(4, (r.value / max) * 100)}%`, background: i === 0 ? '#E4783C' : '#9AACB9' }}
              />
              <div className="pointer-events-none absolute bottom-full left-0 mb-1 whitespace-nowrap rounded-md border border-slate-border bg-white px-2 py-1 text-[11px] font-semibold text-navy opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                {r.value} {unit}
              </div>
            </div>
          </div>
        ))}
      </div>
      {comparison && (
        <div className="mt-3 rounded-md bg-[#F7FAFB] p-2.5 text-[11px] text-slate-text">
          {stateName} sits {comparison} its peer set on this metric — use peers to pressure-test programme design and unit costs.
        </div>
      )}
    </div>
  );
}
