import { formatIndianScale } from '../../lib/format';

export interface DepthRow {
  name: string;
  value: number;
  headcount: number | null;
}

/**
 * "VS STATE AVG" is signed and color-coded: districts above the state
 * average render in a warm/rust tone (dragging the state average up),
 * districts below render muted (pulling it down) — encodes "is this
 * district dragging the average," not just the delta's magnitude.
 */
export function DistrictDepthTable({ rows, stateAvg, unit }: { rows: DepthRow[]; stateAvg: number; unit: string }) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((r) => r.value), 1);

  return (
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="border-b border-slate-border">
          <th className="px-2 py-1.5 font-semibold text-slate-muted">District</th>
          <th className="px-2 py-1.5 font-semibold text-slate-muted">Level</th>
          <th className="px-2 py-1.5 font-semibold text-slate-muted">Value</th>
          <th className="px-2 py-1.5 font-semibold text-slate-muted">Headcount</th>
          <th className="px-2 py-1.5 font-semibold text-slate-muted">vs. state avg</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((r) => {
          const delta = r.value - stateAvg;
          const aboveAvg = delta > 0;
          return (
            <tr key={r.name} className="border-b border-slate-border/40">
              <td className="px-2 py-1.5 text-slate-text">{r.name}</td>
              <td className="px-2 py-1.5">
                <div className="h-2 w-24 rounded-full bg-[#EEF3F6]">
                  <div className="h-2 rounded-full bg-teal-dark" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
                </div>
              </td>
              <td className="px-2 py-1.5 text-slate-text">
                {r.value} {unit}
              </td>
              <td className="px-2 py-1.5 text-slate-text">{r.headcount !== null ? formatIndianScale(r.headcount) : '—'}</td>
              <td className={`px-2 py-1.5 font-semibold ${aboveAvg ? 'text-bad' : 'text-slate-muted'}`}>
                {delta > 0 ? '+' : ''}
                {delta.toFixed(1)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
