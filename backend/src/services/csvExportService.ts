import type { Observation } from '@landscape/shared';

const COLUMNS: (keyof Observation)[] = [
  'indicatorId',
  'districtLgdCode',
  'sourceDistrictName',
  'stateLgdCode',
  'value',
  'unit',
  'referencePeriod',
  'sourceName',
  'sourceUrl',
  'sourceType',
  'geographyScope',
  'ruralUrbanScope',
  'standardErrorOrCi',
  'reportingCompleteness',
  'lastUpdated',
  'isPlaceholder',
];

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(observations: Observation[]): string {
  const header = COLUMNS.join(',');
  const rows = observations.map((obs) => COLUMNS.map((col) => csvCell(obs[col])).join(','));
  return [header, ...rows].join('\n');
}
