import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { comparisonColor } from '../../theme/colors';

export interface ComparisonRow {
  id: string;
  name: string;
  value: number;
}

/**
 * Dedicated comparison view (distinct from RankingBarChart's top-12 ranking):
 * always shows every row passed in, in tray order, colored to match the
 * selection tray's chips — order and color stay stable as entities are
 * added/removed, rather than being re-sorted by value every render. Used for
 * both multi-district comparison and multi-state comparison.
 */
export function ComparisonBarChart({ rows, unit, orderedIds }: { rows: ComparisonRow[]; unit: string; orderedIds: string[] }) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = orderedIds.map((id) => byId.get(id)).filter((r): r is ComparisonRow => Boolean(r));

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, ordered.length * 32)}>
      <BarChart data={ordered} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#DFE7EC" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: '#5E7488' }} unit={unit.startsWith('%') ? '%' : ''} />
        <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: '#37506A' }} />
        <Tooltip formatter={(v: number) => `${v} ${unit}`} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
          {ordered.map((row) => (
            <Cell key={row.id} fill={comparisonColor(orderedIds.indexOf(row.id))} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
