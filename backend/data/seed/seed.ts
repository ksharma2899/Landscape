import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, SCHEMA_PATH, SOURCES_PATH } from '../../src/config.js';
import { SEED_STATES, getSeedDistricts } from './lgdDistricts.js';
import { INDICATORS, resolveScope, generateObservations } from './generateIndicatorData.js';
import { generateActors, generateActorFunding } from './generateActorData.js';

function main() {
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
  const db = new DatabaseSync(DB_PATH);
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf-8'));

  const sources: Record<string, { name: string; publisher: string; year: string; type: string; url: string }> =
    JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf-8'));

  const insertState = db.prepare('INSERT INTO states (state_lgd_code, state_name) VALUES (?, ?)');
  const insertDistrict = db.prepare(
    'INSERT INTO districts (district_lgd_code, district_name, state_lgd_code, population_total, population_0_6) VALUES (?, ?, ?, ?, ?)'
  );
  const insertIndicator = db.prepare(
    `INSERT INTO indicators
      (indicator_id, indicator_name, domain, geography_scope, resolved_scope, unit, source_key, source_type, description)
     VALUES (@indicatorId, @indicatorName, @domain, @geographyScope, @resolvedScope, @unit, @sourceKey, @sourceType, @description)`
  );
  const insertObservation = db.prepare(
    `INSERT INTO observations
      (indicator_id, district_lgd_code, source_district_name, source_district_code, state_lgd_code,
       value, unit, numerator, denominator, reference_period, source_name, source_url, source_type,
       geography_scope, rural_urban_scope, boundary_version, standard_error_or_ci, reporting_completeness,
       last_updated, is_placeholder)
     VALUES
      (@indicatorId, @districtLgdCode, @sourceDistrictName, @sourceDistrictCode, @stateLgdCode,
       @value, @unit, @numerator, @denominator, @referencePeriod, @sourceName, @sourceUrl, @sourceType,
       @geographyScope, @ruralUrbanScope, @boundaryVersion, @standardErrorOrCi, @reportingCompleteness,
       @lastUpdated, @isPlaceholder)`
  );

  const seedDistricts = getSeedDistricts();
  const observations = generateObservations(sources);
  const actors = generateActors();
  const actorFunding = generateActorFunding();

  // Defaults per the GDP-tab build brief. $2.5T looks low for nominal India
  // GDP 2024-25 (commonly cited nominal figures are higher) — flagged for the
  // consultant to revisit via the editable header, not corrected here.
  const insertMacroSettings = db.prepare(
    `INSERT INTO gdp_macro_settings (id, gdp_today_usd_bn, gdp_today_status, gdp_projection_2047_usd_bn, gdp_projection_status, target_year)
     VALUES (1, 2500, 'user_entered', 30000, 'user_entered', 2047)`
  );

  const insertActor = db.prepare('INSERT INTO actors (actor_id, name, type, issue_areas) VALUES (@actorId, @name, @type, @issueAreas)');
  const insertFunding = db.prepare(
    `INSERT INTO actor_funding
      (actor_id, district_lgd_code, state_lgd_code, amount_inr, granularity, source_name, reference_period, is_placeholder)
     VALUES (@actorId, @districtLgdCode, @stateLgdCode, @amountInr, @granularity, @sourceName, @referencePeriod, @isPlaceholder)`
  );

  db.exec('BEGIN');
  try {
    for (const s of SEED_STATES) insertState.run(s.abbr, s.name);

    for (const [stateAbbr, districts] of Object.entries(seedDistricts)) {
      districts.forEach((d) => {
        insertDistrict.run(d.code, d.name, stateAbbr, d.populationTotal, d.population0To6);
      });
    }

    for (const meta of INDICATORS) {
      insertIndicator.run({
        indicatorId: meta.indicatorId,
        indicatorName: meta.indicatorName,
        domain: meta.domain,
        geographyScope: meta.geographyScope,
        resolvedScope: resolveScope(meta.geographyScope),
        unit: meta.unit,
        sourceKey: meta.sourceKey,
        sourceType: meta.sourceType,
        description: meta.description ?? null,
      });
    }

    for (const obs of observations) insertObservation.run(obs as any);

    insertMacroSettings.run();

    for (const actor of actors) {
      insertActor.run({ actorId: actor.actorId, name: actor.name, type: actor.type, issueAreas: actor.issueAreas.join('|') });
    }
    for (const f of actorFunding) {
      insertFunding.run({
        actorId: f.actorId,
        districtLgdCode: f.districtLgdCode,
        stateLgdCode: f.stateLgdCode,
        amountInr: f.amountInr,
        granularity: f.granularity,
        sourceName: f.sourceName,
        referencePeriod: f.referencePeriod,
        isPlaceholder: f.isPlaceholder ? 1 : 0,
      });
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const count = observations.length;
  const realCount = observations.filter((o) => o.isPlaceholder === 0).length;
  console.log(`Seeded ${SEED_STATES.length} states, ${Object.values(seedDistricts).flat().length} districts, ${INDICATORS.length} indicators, ${count} observations (${realCount} real, ${count - realCount} placeholder), ${actors.length} actors, ${actorFunding.length} funding rows.`);
  db.close();
}

main();
