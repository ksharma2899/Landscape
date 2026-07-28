import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface RankingRow {
  name: string;
  value: number;
  /** Stable identifier (e.g. district LGD code) used for click/selection — falls back to `name`. */
  id?: string;
}

export function RankingBarChart({
  rows,
  unit,
  onBarClick,
  selectedIds,
  barColor = '#0F7E8B',
  limit = 12,
  formatValue,
}: {
  rows: RankingRow[];
  unit: string;
  onBarClick?: (id: string) => void;
  selectedIds?: string[];
  /** Bar fill for non-selected rows — defaults to the existing teal. */
  barColor?: string;
  /** How many top rows to show — defaults to 12 (existing behavior). */
  limit?: number;
  /** Tooltip/value formatting override, e.g. Cr/L scale for headcounts. */
  formatValue?: (v: number) => string;
}) {
  const sorted = [...rows].sort((a, b) => b.value - a.value).slice(0, limit);
  const selectedSet = new Set(selectedIds ?? []);
  const format = formatValue ?? ((v: number) => `${v} ${unit}`);

  return (
    <ResponsiveContainer width="100%" height={Math.max(220, sorted.length * 26)}>
      <BarChart data={sorted} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#DFE7EC" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: '#5E7488' }} unit={formatValue ? '' : unit.startsWith('%') ? '%' : ''} />
        <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: '#37506A' }} />
        <Tooltip formatter={(v: number) => format(v)} />
        <Bar
          dataKey="value"
          radius={[0, 4, 4, 0]}
          cursor={onBarClick ? 'pointer' : 'default'}
          onClick={(data: RankingRow) => onBarClick?.(data.id ?? data.name)}
        >
          {sorted.map((row) => (
            <Cell key={row.id ?? row.name} fill={selectedSet.has(row.id ?? row.name) ? '#E4783C' : barColor} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
