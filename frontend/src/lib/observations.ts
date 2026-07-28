import type { Observation } from '@landscape/shared';
import { parseYear } from '../components/charts/TrendLineChart';

/**
 * Collapses to one row per (indicator, district-or-state) — the row with
 * the latest reference period — for components built around a single
 * current-snapshot value per entity (rankings, choropleths, dossier
 * tables). Now that some indicators carry real multi-period history
 * (NFHS-4 alongside NFHS-5), an unfiltered fetch returns 2 rows for those
 * entities; anything that isn't explicitly trend-aware needs this.
 */
export function latestPerEntity(observations: Observation[]): Observation[] {
  const byKey = new Map<string, Observation>();
  for (const o of observations) {
    const key = `${o.indicatorId}|${o.districtLgdCode ?? ''}|${o.stateLgdCode}`;
    const existing = byKey.get(key);
    if (!existing || (parseYear(o.referencePeriod) ?? -Infinity) > (parseYear(existing.referencePeriod) ?? -Infinity)) {
      byKey.set(key, o);
    }
  }
  return [...byKey.values()];
}
