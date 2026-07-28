import type { CoverageInfo, Indicator } from '@landscape/shared';
import { useObservations } from '../../api/useObservations';
import { useStates } from '../../api/useGeography';
import { useSelection, useSelectionDispatch } from '../../context/SelectionContext';
import { ChartCard } from '../charts/ChartCard';
import { RankingBarChart, type RankingRow } from '../charts/RankingBarChart';
import { ComparisonBarChart } from '../charts/ComparisonBarChart';
import type { Column } from '../charts/csv';
import { CoverageBadge } from './CoverageBadge';
import { GeographyScopeBadge } from './GeographyScopeBadge';
import { latestPerEntity } from '../../lib/observations';

interface TableRow {
  name: string;
  value: number;
  unit: string;
  referencePeriod: string;
  isPlaceholder: string;
}

export function IndicatorPanel({
  indicator,
  coverage,
}: {
  indicator: Indicator;
  coverage: CoverageInfo | undefined;
}) {
  const { selectedDistricts, selectedStates } = useSelection();
  const dispatch = useSelectionDispatch();
  const { data: states } = useStates();
  const stateNameByCode = new Map((states ?? []).map((s) => [s.stateLgdCode, s.stateName]));
  const selectedStateLgdCode = selectedStates.length === 1 ? selectedStates[0] : null;

  // Four mutually exclusive modes, checked most-specific first. A non-empty
  // district comparison tray always wins (requirement 3: selection persists
  // across panels rather than being overridden by whatever's picked in the
  // filter bar); multi-state selection is the next most specific; then the
  // single-state drill-down; else the all-states ranking.
  const compareMode = selectedDistricts.length > 0 && indicator.resolvedScope !== 'state_only';
  const compareStatesMode = !compareMode && selectedStates.length > 1;
  const showDistrictLevel = !compareMode && !compareStatesMode && !!selectedStateLgdCode && indicator.resolvedScope !== 'state_only';

  const { data: rawObservations, isLoading } = useObservations({
    indicatorId: indicator.indicatorId,
    stateLgdCode: showDistrictLevel ? selectedStateLgdCode! : undefined,
  });
  // This panel shows a current-snapshot ranking/comparison, not a trend —
  // collapse indicators with real multi-period history (NFHS-4 + NFHS-5) to
  // their latest point so districts/states don't double up.
  const observations = latestPerEntity(rawObservations ?? []);

  let rows: RankingRow[] = [];
  let comparisonRows: { id: string; name: string; value: number }[] = [];
  let tableRows: TableRow[] = [];
  let selectedIds: string[] = [];
  let onBarClick: ((id: string) => void) | undefined;
  let scopeNote = '';

  if (compareMode) {
    scopeNote = `Comparing ${selectedDistricts.length} selected district${selectedDistricts.length > 1 ? 's' : ''}`;
    const filtered = (observations ?? []).filter((o) => o.districtLgdCode && selectedDistricts.includes(o.districtLgdCode));
    rows = filtered.map((o) => ({ id: o.districtLgdCode!, name: o.sourceDistrictName ?? o.districtLgdCode!, value: o.value }));
    tableRows = filtered.map((o) => ({
      name: o.sourceDistrictName ?? '—',
      value: o.value,
      unit: o.unit,
      referencePeriod: o.referencePeriod,
      isPlaceholder: o.isPlaceholder ? 'placeholder' : 'real',
    }));
    selectedIds = selectedDistricts;
    onBarClick = (id) => dispatch({ type: 'REMOVE_DISTRICT', districtLgdCode: id });
  } else if (compareStatesMode) {
    scopeNote = `Comparing ${selectedStates.length} selected states`;
    const filtered = (observations ?? []).filter((o) => o.districtLgdCode === null && selectedStates.includes(o.stateLgdCode));
    comparisonRows = filtered.map((o) => ({ id: o.stateLgdCode, name: stateNameByCode.get(o.stateLgdCode) ?? o.stateLgdCode, value: o.value }));
    tableRows = filtered.map((o) => ({
      name: stateNameByCode.get(o.stateLgdCode) ?? o.stateLgdCode,
      value: o.value,
      unit: o.unit,
      referencePeriod: o.referencePeriod,
      isPlaceholder: o.isPlaceholder ? 'placeholder' : 'real',
    }));
    selectedIds = selectedStates;
  } else if (showDistrictLevel) {
    scopeNote = `District breakdown · ${stateNameByCode.get(selectedStateLgdCode!) ?? selectedStateLgdCode} · click a district to add it to comparison`;
    const filtered = (observations ?? []).filter((o) => o.districtLgdCode !== null);
    rows = filtered.map((o) => ({ id: o.districtLgdCode!, name: o.sourceDistrictName ?? o.districtLgdCode!, value: o.value }));
    tableRows = filtered.map((o) => ({
      name: o.sourceDistrictName ?? '—',
      value: o.value,
      unit: o.unit,
      referencePeriod: o.referencePeriod,
      isPlaceholder: o.isPlaceholder ? 'placeholder' : 'real',
    }));
    onBarClick = (id) => dispatch({ type: 'ADD_DISTRICT', districtLgdCode: id });
  } else {
    scopeNote = 'All states · click a state to filter to its districts';
    const filtered = (observations ?? []).filter((o) => o.districtLgdCode === null);
    rows = filtered.map((o) => ({ id: o.stateLgdCode, name: stateNameByCode.get(o.stateLgdCode) ?? o.stateLgdCode, value: o.value }));
    tableRows = filtered.map((o) => ({
      name: stateNameByCode.get(o.stateLgdCode) ?? o.stateLgdCode,
      value: o.value,
      unit: o.unit,
      referencePeriod: o.referencePeriod,
      isPlaceholder: o.isPlaceholder ? 'placeholder' : 'real',
    }));
    selectedIds = selectedStateLgdCode ? [selectedStateLgdCode] : [];
    // Same underlying action as clicking a region on the map (ADD_STATE),
    // so ranking-panel clicks and map clicks can never fall out of sync.
    onBarClick = (id) => dispatch({ type: 'ADD_STATE', stateLgdCode: id });
  }

  const columns: Column<TableRow>[] = [
    { key: 'name', label: compareMode || showDistrictLevel ? 'District' : 'State' },
    { key: 'value', label: `Value (${indicator.unit})` },
    { key: 'referencePeriod', label: 'Reference period' },
    { key: 'isPlaceholder', label: 'Data status' },
  ];

  const showStateOnlyNote = indicator.resolvedScope === 'state_only' && !!selectedStateLgdCode;

  return (
    <div className="rounded-lg border border-slate-border bg-white/50 p-1">
      <div className="mb-2 flex flex-wrap items-center gap-2 px-2 pt-2">
        <GeographyScopeBadge scope={indicator.resolvedScope} />
        <CoverageBadge coverage={coverage} />
        {indicator.description && <span className="text-xs italic text-slate-faint">{indicator.description}</span>}
      </div>

      {showStateOnlyNote ? (
        <div className="p-4 text-sm text-slate-muted">
          <p className="font-semibold text-navy">{indicator.indicatorName}</p>
          <p className="mt-1">
            State-level only — no district breakdown available. Showing {stateNameByCode.get(selectedStateLgdCode!) ?? selectedStateLgdCode}
            's state figure:{' '}
            <span className="font-semibold text-navy">
              {(observations ?? []).find((o) => o.districtLgdCode === null)?.value ?? '—'} {indicator.unit}
            </span>
          </p>
        </div>
      ) : isLoading ? (
        <div className="p-4 text-sm text-slate-faint">Loading…</div>
      ) : (
        <>
          <p className="px-2 text-[11px] text-slate-faint">{scopeNote}</p>
          <ChartCard
            title={indicator.indicatorName}
            sourceKey={indicator.sourceKey}
            referencePeriod={observations?.[0]?.referencePeriod}
            data={tableRows}
            columns={columns}
            fullDatasetHref={`/api/export/full/${indicator.indicatorId}`}
          >
            {compareStatesMode ? (
              <ComparisonBarChart rows={comparisonRows} unit={indicator.unit} orderedIds={selectedIds} />
            ) : (
              <RankingBarChart rows={rows} unit={indicator.unit} onBarClick={onBarClick} selectedIds={selectedIds} />
            )}
          </ChartCard>
        </>
      )}
    </div>
  );
}
