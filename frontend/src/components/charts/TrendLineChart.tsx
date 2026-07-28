import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface TrendPoint {
  period: string;
  value: number;
}

export interface TrendSeries {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: TrendPoint[];
}

/** First 4-digit run in a reference period string ("2019-21" -> 2019,
 * "2023-24" -> 2023, "2024" -> 2024) — good enough to order periods and to
 * compute CAGR once an indicator actually has more than one wave of data. */
export function parseYear(period: string): number | null {
  const match = period.match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

/** Chronological order isn't guaranteed by callers (observations can arrive
 * in DB insertion order, which isn't necessarily earliest-period-first) —
 * sort defensively so first/last always mean earliest/latest. */
function sortByPeriod(points: TrendPoint[]): TrendPoint[] {
  return [...points].sort((a, b) => {
    const ya = parseYear(a.period);
    const yb = parseYear(b.period);
    if (ya !== null && yb !== null && ya !== yb) return ya - yb;
    return a.period.localeCompare(b.period);
  });
}

export function computeCagrPct(points: TrendPoint[]): number | null {
  if (points.length < 2) return null;
  const sorted = sortByPeriod(points);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const y0 = parseYear(first.period);
  const y1 = parseYear(last.period);
  if (y0 === null || y1 === null || y1 <= y0 || first.value <= 0) return null;
  return (Math.pow(last.value / first.value, 1 / (y1 - y0)) - 1) * 100;
}

/** Two-line X-axis tick: the period, then (smaller, muted) the real source
 * that specific data point came from — different periods legitimately come
 * from different survey instruments, so that needs to stay visible per
 * point, not just as a chart-level footnote. */
function PeriodTick({
  x,
  y,
  payload,
  sourceLabelByPeriod,
}: {
  x?: number;
  y?: number;
  payload?: { value: string };
  sourceLabelByPeriod?: Record<string, string>;
}) {
  const period = payload?.value ?? '';
  const source = sourceLabelByPeriod?.[period];
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={12} textAnchor="middle" fontSize={11} fontWeight={600} fill="#5E7488">
        {period}
      </text>
      {source && (
        <text dy={25} textAnchor="middle" fontSize={9} fill="#9AACB9">
          {source}
        </text>
      )}
    </g>
  );
}

export function TrendLineChart({
  series,
  unit,
  sourceLabelByPeriod,
}: {
  series: TrendSeries[];
  unit: string;
  /** Real source name per period (e.g. "NFHS-4", "NFHS-5") for the per-point x-axis tag. */
  sourceLabelByPeriod?: Record<string, string>;
}) {
  const sortedSeries = series.map((s) => ({ ...s, points: sortByPeriod(s.points) }));
  const periodsUnion = [...new Set(sortedSeries.flatMap((s) => s.points.map((p) => p.period)))].sort((a, b) => {
    const ya = parseYear(a);
    const yb = parseYear(b);
    if (ya !== null && yb !== null && ya !== yb) return ya - yb;
    return a.localeCompare(b);
  });

  const mergedData = periodsUnion.map((period) => {
    const row: Record<string, string | number> = { period };
    sortedSeries.forEach((s) => {
      const point = s.points.find((p) => p.period === period);
      if (point) row[s.key] = point.value;
    });
    return row;
  });

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4">
        {sortedSeries.map((s) => {
          const latest = s.points[s.points.length - 1];
          const delta = s.points.length >= 2 ? latest.value - s.points[0].value : null;
          const cagr = computeCagrPct(s.points);
          const arrow = delta === null ? '' : delta > 0 ? '▲' : delta < 0 ? '▼' : '';
          return (
            <div key={s.key} className="flex items-center gap-1.5 text-xs">
              <span
                className="inline-block h-0.5 w-4"
                style={{ background: s.dashed ? 'transparent' : s.color, borderTop: s.dashed ? `2px dashed ${s.color}` : undefined }}
              />
              <span className="font-semibold text-slate-text">{s.label}</span>
              {latest && (
                <span className="text-slate-muted">
                  {latest.value} {unit}
                </span>
              )}
              <span className="text-slate-faint">
                {delta === null ? '· single reference period' : `${arrow}${Math.abs(delta).toFixed(1)}`}
              </span>
              <span className="rounded-full border border-slate-border px-1.5 py-0.5 text-[10px] font-semibold text-slate-muted">
                {cagr === null ? 'CAGR n/a' : `${cagr.toFixed(1)}%/yr`}
              </span>
            </div>
          );
        })}
      </div>

      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={mergedData} margin={{ left: 8, right: 16, top: 4, bottom: 16 }}>
          <XAxis dataKey="period" height={38} tick={<PeriodTick sourceLabelByPeriod={sourceLabelByPeriod} />} />
          <YAxis axisLine={false} tickLine={false} tick={false} width={0} />
          <Tooltip formatter={(v: number) => `${v} ${unit}`} />
          {sortedSeries.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeDasharray={s.dashed ? '5 5' : undefined}
              connectNulls
              dot={{ r: 4, fill: 'white', stroke: s.color, strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
