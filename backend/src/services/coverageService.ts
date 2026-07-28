import { getDb } from '../db.js';
import type { CoverageInfo } from '@landscape/shared';

interface IndicatorScopeRow {
  indicator_id: string;
  resolved_scope: 'district' | 'rural_district' | 'state_only';
}

function computeOne(row: IndicatorScopeRow, totalDistricts: number): CoverageInfo {
  if (row.resolved_scope === 'state_only') {
    return {
      indicatorId: row.indicator_id,
      scope: row.resolved_scope,
      districtsWithData: 0,
      districtsTotal: 0,
      coveragePct: null,
    };
  }

  const withData = getDb()
    .prepare(
      `SELECT COUNT(DISTINCT district_lgd_code) AS n FROM observations
       WHERE indicator_id = ? AND district_lgd_code IS NOT NULL`
    )
    .get(row.indicator_id) as { n: number };

  return {
    indicatorId: row.indicator_id,
    scope: row.resolved_scope,
    districtsWithData: withData.n,
    districtsTotal: totalDistricts,
    coveragePct: totalDistricts > 0 ? Math.round((withData.n / totalDistricts) * 1000) / 10 : null,
  };
}

export function getCoverage(indicatorId?: string): CoverageInfo | CoverageInfo[] {
  const db = getDb();
  const totalDistricts = (db.prepare('SELECT COUNT(*) AS n FROM districts').get() as { n: number }).n;

  if (indicatorId) {
    const row = db
      .prepare('SELECT indicator_id, resolved_scope FROM indicators WHERE indicator_id = ?')
      .get(indicatorId) as IndicatorScopeRow | undefined;
    if (!row) throw new Error(`Unknown indicator: ${indicatorId}`);
    return computeOne(row, totalDistricts);
  }

  const rows = db.prepare('SELECT indicator_id, resolved_scope FROM indicators').all() as unknown as IndicatorScopeRow[];
  return rows.map((r) => computeOne(r, totalDistricts));
}
