import { useMemo } from 'react';
import { useActors, useActorFunding } from '../api/useActors';
import { useDistricts, useStates } from '../api/useGeography';
import { useSelection } from '../context/SelectionContext';
import { ChartCard } from '../components/charts/ChartCard';
import { RankingBarChart, type RankingRow } from '../components/charts/RankingBarChart';
import { Badge } from '../components/common/Badge';
import { DownloadButton } from '../components/common/DownloadButton';
import { downloadCsv, type Column } from '../components/charts/csv';

const STATE_LEVEL_KEY = '__state_level__';

function formatInr(amount: number): string {
  if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(1)} Cr`;
  if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(1)} L`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

interface ActorRow extends Record<string, string> {
  district: string;
  actorName: string;
  type: string;
  issueAreas: string;
  amount: string;
  granularity: string;
  source: string;
}

export function ActorsPage() {
  const { selectedStates, domainFilter } = useSelection();
  const stateLgdCode = selectedStates[0] ?? null;

  const { data: states } = useStates();
  const { data: allDistricts } = useDistricts(stateLgdCode ?? undefined);
  const { data: actors } = useActors();
  const { data: funding, isLoading } = useActorFunding({
    stateLgdCode: stateLgdCode ?? undefined,
    domain: domainFilter ?? undefined,
  });

  const stateName = states?.find((s) => s.stateLgdCode === stateLgdCode)?.stateName ?? stateLgdCode;
  const actorById = useMemo(() => new Map((actors ?? []).map((a) => [a.actorId, a])), [actors]);
  const districtNameByCode = useMemo(() => new Map((allDistricts ?? []).map((d) => [d.districtLgdCode, d.districtName])), [allDistricts]);

  const enriched = (funding ?? [])
    .map((f) => ({ ...f, actor: actorById.get(f.actorId) }))
    .filter((f): f is typeof f & { actor: NonNullable<typeof f.actor> } => Boolean(f.actor));

  // Total funding by district (or state-level bucket) — the chart half of this page.
  const totalsByBucket = new Map<string, number>();
  enriched.forEach((f) => {
    const key = f.districtLgdCode ?? STATE_LEVEL_KEY;
    totalsByBucket.set(key, (totalsByBucket.get(key) ?? 0) + f.amountInr);
  });
  const chartRows: RankingRow[] = Array.from(totalsByBucket.entries()).map(([key, value]) => ({
    id: key,
    name: key === STATE_LEVEL_KEY ? `${stateName ?? 'State'} (state-level)` : (districtNameByCode.get(key) ?? key),
    value: Math.round(value / 1e5) / 10, // display in ₹ Cr for chart readability
  }));

  // District -> Actors detail list.
  const groups = new Map<string, typeof enriched>();
  enriched.forEach((f) => {
    const key = f.districtLgdCode ?? STATE_LEVEL_KEY;
    const list = groups.get(key) ?? [];
    list.push(f);
    groups.set(key, list);
  });

  const csvColumns: Column<ActorRow>[] = [
    { key: 'district', label: 'District / granularity' },
    { key: 'actorName', label: 'Actor' },
    { key: 'type', label: 'Type' },
    { key: 'issueAreas', label: 'Issue areas' },
    { key: 'amount', label: 'Funding (INR)' },
    { key: 'granularity', label: 'Granularity' },
    { key: 'source', label: 'Source' },
  ];
  const csvRows: ActorRow[] = enriched.map((f) => ({
    district: f.districtLgdCode ? (districtNameByCode.get(f.districtLgdCode) ?? f.districtLgdCode) : `${stateName ?? f.stateLgdCode} (state-level)`,
    actorName: f.actor.name,
    type: f.actor.type,
    issueAreas: f.actor.issueAreas.join('; '),
    amount: String(f.amountInr),
    granularity: f.granularity,
    source: f.sourceName,
  }));

  return (
    <main className="mx-auto max-w-6xl px-6 py-6">
      <div className="mb-6 rounded-lg border border-accent-orange/40 bg-accent-orange/5 p-3 text-xs text-slate-text">
        <strong className="text-accent-orange">Placeholder data.</strong> The CSR platform integration method hasn't been
        confirmed yet — every actor, name, and funding figure here is fictional stub data (not real organizations), used
        to validate the page structure. Real data will replace this once the CSR platform access method is provided.
      </div>

      <section className="mb-8 rounded-lg border border-slate-border bg-white p-4">
        <h2 className="mb-3 font-serif text-lg font-semibold text-navy">
          Total funding by {stateLgdCode ? 'district' : 'state'}
          {domainFilter ? ` · ${domainFilter}` : ''}
        </h2>
        {isLoading ? (
          <p className="text-sm text-slate-faint">Loading…</p>
        ) : chartRows.length === 0 ? (
          <p className="text-sm text-slate-muted">No actors found for this selection.</p>
        ) : (
          <ChartCard
            title="Funder / CSR / NGO investment"
            sourceKey="csr_stub"
            referencePeriod="2024-25 (placeholder)"
            data={chartRows.map((r) => ({ name: r.name, value: r.value, unit: '₹ Cr' }))}
            columns={[
              { key: 'name', label: stateLgdCode ? 'District' : 'State' },
              { key: 'value', label: 'Funding (₹ Cr)' },
            ]}
          >
            <RankingBarChart rows={chartRows} unit="₹ Cr" />
          </ChartCard>
        )}
      </section>

      <section className="rounded-lg border border-slate-border bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-navy">
            {stateLgdCode ? `${stateName} — ` : ''}District → Actors
          </h2>
          {enriched.length > 0 && (
            <DownloadButton label="Download CSV" onClick={() => downloadCsv('actors-funding.csv', csvColumns, csvRows)} />
          )}
        </div>

        {!stateLgdCode ? (
          <p className="text-sm text-slate-muted">
            Select a state on the Thematic Indicators map or filter bar to see its district-by-district Actors list.
            (Showing the national funding-by-state chart above in the meantime.)
          </p>
        ) : groups.size === 0 ? (
          <p className="text-sm text-slate-muted">No funders, CSRs, or NGOs found for this state{domainFilter ? ` in ${domainFilter}` : ''}.</p>
        ) : (
          Array.from(groups.entries()).map(([key, rows]) => (
            <div key={key} className="mb-4 rounded-md border border-slate-border">
              <div className="border-b border-slate-border bg-[#F7FAFB] px-3 py-2">
                <span className="font-serif text-sm font-semibold text-navy">
                  {key === STATE_LEVEL_KEY ? `${stateName} (state-level)` : (districtNameByCode.get(key) ?? key)}
                </span>
                {key === STATE_LEVEL_KEY && (
                  <span className="ml-2 text-[11px] text-slate-muted">
                    no district breakdown available for these entries
                  </span>
                )}
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Actor</th>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Type</th>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Issue areas</th>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Funding</th>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Granularity</th>
                    <th className="px-3 py-1.5 font-semibold text-slate-muted">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((f, i) => (
                    <tr key={i} className="border-t border-slate-border/40">
                      <td className="px-3 py-1.5 text-slate-text">{f.actor.name}</td>
                      <td className="px-3 py-1.5">
                        <Badge tone={f.actor.type === 'funder' ? 'navy' : f.actor.type === 'csr' ? 'teal' : 'good'}>
                          {f.actor.type.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-3 py-1.5 text-slate-text">{f.actor.issueAreas.join(', ')}</td>
                      <td className="px-3 py-1.5 text-slate-text">{formatInr(f.amountInr)}</td>
                      <td className="px-3 py-1.5">
                        <Badge tone={f.granularity === 'district' ? 'teal' : 'muted'}>
                          {f.granularity === 'district' ? 'District-level' : 'State-level'}
                        </Badge>
                      </td>
                      <td className="px-3 py-1.5 text-slate-faint">{f.sourceName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
