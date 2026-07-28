import { useState, type ReactNode } from 'react';
import { DataTable } from './DataTable';
import { downloadCsv, type Column } from './csv';
import { SourceCitation } from '../citations/SourceCitation';
import { DownloadButton } from '../common/DownloadButton';
import { Toggle } from '../common/Toggle';

interface ChartCardProps<T> {
  title: string;
  sourceKey: string;
  referencePeriod?: string;
  data: T[];
  columns: Column<T>[];
  /** Backend route for the separate "download full dataset" option, if different from what's shown. */
  fullDatasetHref?: string;
  children: ReactNode;
}

/**
 * Every visualization renders through this wrapper (requirement 5: graph/table
 * toggle; requirement 4: visible citation + scoped CSV export). Chart and
 * table modes read off the same `data`/`columns` props so they can never
 * drift from each other or from the CSV export.
 */
export function ChartCard<T>({ title, sourceKey, referencePeriod, data, columns, fullDatasetHref, children }: ChartCardProps<T>) {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  return (
    <div className="rounded-lg border border-slate-border bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="font-serif text-sm font-semibold text-navy">{title}</h3>
        <div className="flex shrink-0 items-center gap-2">
          <Toggle
            options={[
              { label: 'Chart', value: 'chart' },
              { label: 'Table', value: 'table' },
            ]}
            value={viewMode}
            onChange={(v) => setViewMode(v as 'chart' | 'table')}
          />
          <DownloadButton
            label="CSV"
            onClick={() => downloadCsv(`${title.replace(/\s+/g, '-').toLowerCase()}.csv`, columns, data)}
          />
        </div>
      </div>

      {viewMode === 'chart' ? children : <DataTable columns={columns} rows={data} />}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-border/60 pt-2">
        <SourceCitation sourceKey={sourceKey} referencePeriod={referencePeriod} />
        {fullDatasetHref && (
          <a href={fullDatasetHref} className="text-xs font-semibold text-teal-dark hover:underline">
            Download full dataset
          </a>
        )}
      </div>
    </div>
  );
}
