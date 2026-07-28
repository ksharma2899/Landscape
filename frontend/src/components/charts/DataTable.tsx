import { useState } from 'react';
import type { Column } from './csv';

export function DataTable<T>({ columns, rows }: { columns: Column<T>[]; rows: T[] }) {
  const [sort, setSort] = useState<{ key: keyof T; dir: 1 | -1 } | null>(null);

  const sorted = sort
    ? [...rows].sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        if (av === bv) return 0;
        const cmp = av! > bv! ? 1 : -1;
        return cmp * sort.dir;
      })
    : rows;

  function toggleSort(key: keyof T) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 1 };
      if (prev.dir === 1) return { key, dir: -1 };
      return null;
    });
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-slate-border">
            {columns.map((col) => (
              <th
                key={String(col.key)}
                onClick={() => toggleSort(col.key)}
                className="cursor-pointer select-none px-2 py-1.5 font-semibold text-slate-muted hover:text-navy"
              >
                {col.label}
                {sort?.key === col.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, i) => (
            <tr key={i} className="border-b border-slate-border/60 last:border-0">
              {columns.map((col) => (
                <td key={String(col.key)} className="px-2 py-1.5 text-slate-text">
                  {String(row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
