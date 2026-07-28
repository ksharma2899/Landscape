// Additive, idempotent loader for the India Education-to-GDP reference
// workbook data — safe to re-run. Unlike backend/data/seed/seed.ts, this
// NEVER deletes the database: the live DB can hold real consultant-created
// factors that must survive. Run via `npm run seed:gdp-education --workspace=backend`.
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from '../../src/config.js';
import * as gdpFactorsService from '../../src/services/gdpFactorsService.js';
import { resolveEligiblePopulationMn } from '../../src/services/populationModel.js';
import {
  MACRO_REFERENCE,
  POPULATION_PYRAMID,
  DEMOGRAPHIC_ASSUMPTIONS,
  SOURCE_REGISTER,
  REFERENCE_FACTORS,
} from './gdpEducationReference.js';

const EDUCATION_DOMAIN = 'Education and skills' as const;

function nowIso(): string {
  return new Date().toISOString();
}

function seedPopulationModel(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM gdp_population_pyramid').get() as { n: number };
  if (existing.n > 0) {
    console.log('gdp_population_pyramid already seeded — skipping.');
    return;
  }

  const insertBand = db.prepare(
    `INSERT INTO gdp_population_pyramid (age_band, share_2025, population_2025_mn, share_2047, population_2047_mn, men_2025_mn, women_2025_mn, men_2047_mn, women_2047_mn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const band of POPULATION_PYRAMID) {
    insertBand.run(band.ageBand, band.share2025, band.pop2025Mn, band.share2047, band.pop2047Mn, band.men2025Mn, band.women2025Mn, band.men2047Mn, band.women2047Mn);
  }
  console.log(`Seeded ${POPULATION_PYRAMID.length} population-pyramid age bands.`);

  db.prepare(
    `INSERT INTO gdp_demographic_assumptions (id, total_population_2025_mn, total_population_2047_mn, working_age_share_2025, working_age_share_2047, women_share_2025, women_share_2047, men_share_2025, men_share_2047, sc_share, st_share)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    DEMOGRAPHIC_ASSUMPTIONS.totalPopulation2025Mn,
    DEMOGRAPHIC_ASSUMPTIONS.totalPopulation2047Mn,
    DEMOGRAPHIC_ASSUMPTIONS.workingAgeShare2025,
    DEMOGRAPHIC_ASSUMPTIONS.workingAgeShare2047,
    DEMOGRAPHIC_ASSUMPTIONS.womenShare2025,
    DEMOGRAPHIC_ASSUMPTIONS.womenShare2047,
    DEMOGRAPHIC_ASSUMPTIONS.menShare2025,
    DEMOGRAPHIC_ASSUMPTIONS.menShare2047,
    DEMOGRAPHIC_ASSUMPTIONS.scShare,
    DEMOGRAPHIC_ASSUMPTIONS.stShare
  );
  console.log('Seeded demographic assumptions.');
}

function seedSourceRegister(db: DatabaseSync): void {
  const existing = db.prepare(`SELECT COUNT(*) AS n FROM gdp_research_evidence WHERE research_provider = 'seed:workbook'`).get() as { n: number };
  if (existing.n > 0) {
    console.log('Source register already seeded — skipping.');
    return;
  }
  const insert = db.prepare(
    `INSERT INTO gdp_research_evidence (entity_type, entity_id, field_name, source_title, publisher, url, publication_period, accessed_at, geography, extracted_value, extracted_unit, excerpt_location, excerpt, research_provider, confidence, researched_at)
     VALUES ('macro', 1, ?, ?, ?, ?, ?, ?, 'India', NULL, NULL, NULL, ?, 'seed:workbook', 'reference', ?)`
  );
  const accessedAt = nowIso();
  for (const [sourceId, src] of Object.entries(SOURCE_REGISTER)) {
    insert.run(sourceId, src.title, src.publisher, src.url || null, src.period, accessedAt, src.notes, accessedAt);
  }
  console.log(`Seeded ${Object.keys(SOURCE_REGISTER).length} source-register entries.`);
}

/**
 * Macro figures are force-applied even though gdpToday/gdpPerCapita2047 were
 * already `user_entered`/`user_edited` (normally protected from silent
 * overwrite) — this is a one-time, explicit, user-directed data load ("use
 * that file for the GDP tab"), not an incidental AI research call, so
 * force=true is the correct, deliberate exception here.
 */
function seedMacro(db: DatabaseSync): void {
  const retrievedAt = nowIso();
  db.prepare(
    `UPDATE gdp_macro_settings SET
       gdp_today_usd_bn = ?, gdp_today_source_name = ?, gdp_today_source_url = ?, gdp_today_rationale = ?, gdp_today_retrieved_at = ?, gdp_today_status = 'ai_researched',
       gdp_bau_2047_usd_bn = ?, gdp_bau_2047_source_name = ?, gdp_bau_2047_rationale = ?, gdp_bau_2047_retrieved_at = ?, gdp_bau_2047_status = 'ai_researched',
       nominal_gdp_cagr_assumption = ?,
       gdp_per_capita_2047_usd = ?, gdp_per_capita_2047_source_name = ?, gdp_per_capita_2047_rationale = ?, gdp_per_capita_2047_retrieved_at = ?, gdp_per_capita_2047_status = 'ai_researched'
     WHERE id = 1`
  ).run(
    MACRO_REFERENCE.gdpTodayUsdBn,
    MACRO_REFERENCE.gdpTodaySourceName,
    MACRO_REFERENCE.gdpTodaySourceUrl,
    MACRO_REFERENCE.gdpTodayRationale,
    retrievedAt,
    MACRO_REFERENCE.gdpBau2047UsdBn,
    MACRO_REFERENCE.gdpBauSourceName,
    MACRO_REFERENCE.gdpBauRationale,
    retrievedAt,
    MACRO_REFERENCE.nominalGdpCagrAssumption,
    MACRO_REFERENCE.gdpPerCapita2047Usd,
    MACRO_REFERENCE.gdpPerCapitaSourceName,
    MACRO_REFERENCE.gdpPerCapitaRationale,
    retrievedAt
  );
  console.log('Seeded macro assumptions (GDP today, BAU 2047, per-capita 2047).');
}

function seedFactorsAndIndicators(db: DatabaseSync): void {
  const existingFactors = gdpFactorsService.listFactors(EDUCATION_DOMAIN);
  const existingNames = new Set(existingFactors.map((f) => f.name));

  for (const refFactor of REFERENCE_FACTORS) {
    if (existingNames.has(refFactor.name)) {
      console.log(`Factor "${refFactor.name}" already exists — skipping.`);
      continue;
    }

    const factor = gdpFactorsService.createFactor(EDUCATION_DOMAIN, refFactor.name, refFactor.rationale, true);
    console.log(`Created factor "${factor.name}" (id ${factor.id}).`);

    for (const refInd of refFactor.indicators) {
      const indicator = gdpFactorsService.createIndicator(factor.id, refInd.name, '%', true, 'higher_is_better');
      const eligibleMn = resolveEligiblePopulationMn(refInd.populationMappingMethod);
      const retrievedAt = nowIso();
      const currentSrc = SOURCE_REGISTER[refInd.currentSourceId];
      const benchmarkSrc = SOURCE_REGISTER[refInd.benchmarkSourceId];

      db.prepare(
        `UPDATE gdp_indicators SET
           current_value = ?, current_source_name = ?, current_source_url = ?, current_rationale = ?, current_retrieved_at = ?, current_status = 'ai_researched',
           expected_value = ?, expected_source_name = ?, expected_rationale = ?, expected_retrieved_at = ?, expected_status = 'ai_researched',
           potential_value = ?, potential_benchmark_country = ?, potential_source_name = ?, potential_source_url = ?, potential_rationale = ?, potential_retrieved_at = ?, potential_status = 'ai_researched',
           population_segment = ?, population_mapping_method = ?, population_mapping_source = ?,
           eligible_population_value = ?, eligible_population_source_name = ?, eligible_population_rationale = ?, eligible_population_retrieved_at = ?, eligible_population_status = 'ai_researched',
           productivity_output_factor = ?, participation_factor_override = ?, career_duration_years = ?, benefit_lag_years = ?,
           finalized = 1
         WHERE indicator_id = ?`
      ).run(
        refInd.currentValuePct / 100,
        currentSrc?.title ?? refInd.currentSourceId,
        currentSrc?.url || null,
        `${currentSrc?.notes ?? ''} (${refInd.currentSourceId}, ${currentSrc?.period ?? 'n/a'})`.trim(),
        retrievedAt,
        refInd.targetValuePct / 100,
        'Reference workbook planning target',
        `2047 planning target from the reference workbook's pathway model.`,
        retrievedAt,
        refInd.benchmarkValuePct / 100,
        refInd.benchmarkCountry,
        benchmarkSrc?.title ?? refInd.benchmarkSourceId,
        benchmarkSrc?.url || null,
        `${benchmarkSrc?.notes ?? ''} (${refInd.benchmarkSourceId}, ${benchmarkSrc?.period ?? 'n/a'})`.trim(),
        retrievedAt,
        refInd.populationSegment,
        refInd.populationMappingMethod,
        'Population model (age-band / group-share, seeded from reference workbook)',
        eligibleMn,
        'Population model',
        `Resolved via population mapping method "${refInd.populationMappingMethod}" against the seeded population pyramid / demographic assumptions.`,
        retrievedAt,
        refInd.productivityOutputFactor,
        refInd.participationFactorOverride ?? null,
        refInd.careerYears,
        refInd.benefitLagYears,
        indicator.id
      );

      // Force a recompute now that the raw fields are set directly (bypassing updateIndicator's patch path, which would mislabel this ai_researched data as user_edited).
      gdpFactorsService.updateIndicator(indicator.id, {}, 'seed:workbook');
      console.log(`  Indicator "${indicator.name}" (id ${indicator.id}): eligible population ${eligibleMn?.toFixed(2)}mn.`);
    }
  }
}

function main() {
  const db = new DatabaseSync(DB_PATH);
  db.exec('BEGIN');
  try {
    seedPopulationModel(db);
    seedSourceRegister(db);
    seedMacro(db);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Seeding failed, rolled back:', err);
    process.exit(1);
  }

  // Factor/indicator creation goes through gdpFactorsService (its own transactions per call), after the macro/population-model commit above.
  seedFactorsAndIndicators(db);

  console.log('\nDone. Verify via: GET /api/gdp/factors?domain=Education%20and%20skills and GET /api/gdp/audit?domain=Education%20and%20skills');
}

main();
