import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';

// resolveEligiblePopulationMn reads from getDb(), which points at the
// singleton configured by db.ts/config.ts — for an isolated test we build a
// throwaway DB with just the two tables this module needs and monkeypatch
// getDb() via the same module path db.ts imports, by pointing DB_PATH-like
// behavior through a temp file and re-requiring. Simplest reliable approach:
// spin up our own DatabaseSync with the same schema shape and call the
// module's internal SQL directly isn't possible without exporting getDb, so
// instead we exercise resolveEligiblePopulationMn against the *real* app db
// module by writing to the same path getDb() would use, isolated via a
// dedicated temp DB_PATH env override read by config.ts.
process.env.LANDSCAPE_TEST_DB_PATH = path.join(os.tmpdir(), `landscape-test-${process.pid}-${Date.now()}.db`);

const { resolveEligiblePopulationMn } = await import('./populationModel.js');
const { getDb } = await import('../db.js');

before(() => {
  const db = getDb();
  db.exec(`
    CREATE TABLE gdp_population_pyramid (
      age_band TEXT PRIMARY KEY,
      share_2025 REAL NOT NULL,
      population_2025_mn REAL NOT NULL,
      share_2047 REAL NOT NULL,
      population_2047_mn REAL NOT NULL,
      men_2025_mn REAL NOT NULL,
      women_2025_mn REAL NOT NULL,
      men_2047_mn REAL NOT NULL,
      women_2047_mn REAL NOT NULL
    );
    CREATE TABLE gdp_demographic_assumptions (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      total_population_2025_mn REAL NOT NULL,
      total_population_2047_mn REAL NOT NULL,
      working_age_share_2025 REAL NOT NULL,
      working_age_share_2047 REAL NOT NULL,
      women_share_2025 REAL NOT NULL,
      women_share_2047 REAL NOT NULL,
      men_share_2025 REAL NOT NULL,
      men_share_2047 REAL NOT NULL,
      sc_share REAL NOT NULL,
      st_share REAL NOT NULL
    );
  `);

  // Age bands relevant to the reference workbook's 20-44 / 20-64 cohorts (2047 column only, for brevity).
  const bands: [string, number][] = [
    ['20-24', 114.80000000000001],
    ['25-34', 246],
    ['35-44', 262.4],
    ['45-54', 246],
    ['55-64', 196.79999999999998],
  ];
  const insert = db.prepare(
    `INSERT INTO gdp_population_pyramid (age_band, share_2025, population_2025_mn, share_2047, population_2047_mn, men_2025_mn, women_2025_mn, men_2047_mn, women_2047_mn)
     VALUES (?, 0, 0, 0, ?, 0, 0, 0, 0)`
  );
  for (const [band, pop2047] of bands) insert.run(band, pop2047);

  db.prepare(
    `INSERT INTO gdp_demographic_assumptions (id, total_population_2025_mn, total_population_2047_mn, working_age_share_2025, working_age_share_2047, women_share_2025, women_share_2047, men_share_2025, men_share_2047, sc_share, st_share)
     VALUES (1, 1464, 1640, 0.69, 0.72, 0.484, 0.487, 0.516, 0.513, 0.166, 0.086)`
  ).run();
});

after(() => {
  try {
    fs.unlinkSync(process.env.LANDSCAPE_TEST_DB_PATH!);
  } catch {
    // best-effort cleanup
  }
});

describe('resolveEligiblePopulationMn', () => {
  test('returns null for an unset method', () => {
    assert.equal(resolveEligiblePopulationMn(null), null);
  });

  test('age_band_sum:20-24|25-34|35-44:2047 -> 623.2mn (reference workbook "Age 20-44" cohort)', () => {
    const mn = resolveEligiblePopulationMn('age_band_sum:20-24|25-34|35-44:2047');
    assert.ok(mn !== null);
    assert.ok(Math.abs(mn! - 623.2) < 1e-6);
  });

  test('age_band_sum:20-24|25-34|35-44|45-54|55-64:2047 -> 1066mn (reference workbook "Age 20-64" cohort)', () => {
    const mn = resolveEligiblePopulationMn('age_band_sum:20-24|25-34|35-44|45-54|55-64:2047');
    assert.ok(mn !== null);
    assert.ok(Math.abs(mn! - 1066) < 1e-6);
  });

  // Regression test: an earlier version of this function used TOTAL population
  // (1640mn) x share for these groups, which does not match the reference
  // workbook (it uses the age-20-64 working cohort, 1066mn, as the base).
  test('population_share:women:2047 -> 519.142mn, NOT total-population-based (1640 x 0.487 = 798.68mn would be wrong)', () => {
    const mn = resolveEligiblePopulationMn('population_share:women:2047');
    assert.ok(mn !== null);
    assert.ok(Math.abs(mn! - 519.142) < 0.01, `expected ~519.142, got ${mn}`);
    assert.ok(Math.abs(mn! - 798.68) > 1, 'must not equal the total-population-based (incorrect) figure');
  });

  test('population_share:sc -> 176.956mn (1066mn working-age x 16.6% SC share)', () => {
    const mn = resolveEligiblePopulationMn('population_share:sc');
    assert.ok(mn !== null);
    assert.ok(Math.abs(mn! - 176.956) < 0.01);
  });

  test('population_share:st -> 91.676mn (1066mn working-age x 8.6% ST share)', () => {
    const mn = resolveEligiblePopulationMn('population_share:st');
    assert.ok(mn !== null);
    assert.ok(Math.abs(mn! - 91.676) < 0.01);
  });

  test('an unknown age band returns null rather than a partial/wrong sum', () => {
    const mn = resolveEligiblePopulationMn('age_band_sum:not-a-real-band:2047');
    assert.equal(mn, null);
  });
});
