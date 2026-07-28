import { getDb } from '../db.js';

/**
 * The deterministic "population model" the spec requires instead of LLM
 * estimation of eligible population. `method` is a small structured string:
 *   "age_band_sum:<band1>|<band2>|...:<2025|2047>"   e.g. "age_band_sum:20-24|25-34|35-44:2047"
 *   "population_share:women|men:<2025|2047>"          e.g. "population_share:women:2047"
 *   "population_share:sc|st"                          (shares are held constant across years in this sample)
 * Returns null (not a guess) if the method is unset or doesn't resolve.
 */
export function resolveEligiblePopulationMn(method: string | null): number | null {
  if (!method) return null;
  const db = getDb();
  const [kind, ...rest] = method.split(':');

  if (kind === 'age_band_sum') {
    const [bandsStr, yearStr] = rest;
    if (!bandsStr) return null;
    const bands = bandsStr.split('|');
    const column = yearStr === '2025' ? 'population_2025_mn' : 'population_2047_mn';
    const placeholders = bands.map(() => '?').join(',');
    const rows = db.prepare(`SELECT ${column} AS pop FROM gdp_population_pyramid WHERE age_band IN (${placeholders})`).all(...bands) as { pop: number }[];
    if (rows.length === 0) return null;
    return rows.reduce((sum, r) => sum + r.pop, 0);
  }

  if (kind === 'population_share') {
    const [group, yearStr] = rest;
    const demo = db.prepare('SELECT * FROM gdp_demographic_assumptions WHERE id = 1').get() as
      | {
          women_share_2025: number;
          women_share_2047: number;
          men_share_2025: number;
          men_share_2047: number;
          sc_share: number;
          st_share: number;
        }
      | undefined;
    if (!demo) return null;
    const year = yearStr === '2025' ? '2025' : '2047';
    // The share applies to the working-age-for-employment cohort (age 20-64,
    // matching the workforce-quality/equity pathways' own population base) —
    // NOT total population. Verified against the reference workbook: e.g.
    // female LFP's eligible population (519.142mn) = 1066mn (age 20-64, 2047)
    // x 0.487 (women share), not 1640mn (total population) x 0.487.
    const workingAgePop = resolveEligiblePopulationMn(`age_band_sum:20-24|25-34|35-44|45-54|55-64:${year}`);
    if (workingAgePop === null) return null;
    if (group === 'women') return workingAgePop * (year === '2025' ? demo.women_share_2025 : demo.women_share_2047);
    if (group === 'men') return workingAgePop * (year === '2025' ? demo.men_share_2025 : demo.men_share_2047);
    if (group === 'sc') return workingAgePop * demo.sc_share;
    if (group === 'st') return workingAgePop * demo.st_share;
  }

  return null;
}
