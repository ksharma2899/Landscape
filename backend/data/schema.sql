DROP TABLE IF EXISTS gdp_indicators;
DROP TABLE IF EXISTS gdp_factors;
DROP TABLE IF EXISTS gdp_macro_settings;
DROP TABLE IF EXISTS actor_funding;
DROP TABLE IF EXISTS actors;
DROP TABLE IF EXISTS observations;
DROP TABLE IF EXISTS indicators;
DROP TABLE IF EXISTS districts;
DROP TABLE IF EXISTS states;

CREATE TABLE states (
  state_lgd_code TEXT PRIMARY KEY,
  state_name TEXT NOT NULL
);

CREATE TABLE districts (
  district_lgd_code TEXT PRIMARY KEY,
  district_name TEXT NOT NULL,
  state_lgd_code TEXT NOT NULL REFERENCES states(state_lgd_code),
  population_total INTEGER,
  population_0_6 INTEGER
);

-- geography_scope: D (direct district), RD (rural-district only),
-- S (state/UT only), C11 (Census 2011 baseline), P (admin/programme proxy)
-- resolved_scope: district | rural_district | state_only — the value the
-- frontend badge renders directly, so it never has to re-derive it from
-- geography_scope.
CREATE TABLE indicators (
  indicator_id TEXT PRIMARY KEY,
  indicator_name TEXT NOT NULL,
  domain TEXT NOT NULL,
  geography_scope TEXT NOT NULL,
  resolved_scope TEXT NOT NULL,
  unit TEXT NOT NULL,
  source_key TEXT NOT NULL,
  source_type TEXT NOT NULL,
  description TEXT
);

CREATE TABLE observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  indicator_id TEXT NOT NULL REFERENCES indicators(indicator_id),
  district_lgd_code TEXT REFERENCES districts(district_lgd_code),
  source_district_name TEXT,
  source_district_code TEXT,
  state_lgd_code TEXT NOT NULL REFERENCES states(state_lgd_code),
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  numerator REAL,
  denominator REAL,
  reference_period TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_type TEXT NOT NULL,
  geography_scope TEXT NOT NULL,
  rural_urban_scope TEXT NOT NULL,
  boundary_version TEXT NOT NULL,
  standard_error_or_ci TEXT,
  reporting_completeness REAL,
  last_updated TEXT NOT NULL,
  is_placeholder INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX idx_obs_indicator ON observations(indicator_id);
CREATE INDEX idx_obs_district ON observations(district_lgd_code);
CREATE INDEX idx_obs_state ON observations(state_lgd_code);

-- Actors (funders/CSRs/NGOs) — Phase 4 stub data. CSR platform integration
-- method is unconfirmed (open item); issue_areas is a comma-separated list
-- of Domain values rather than a join table, since it's small and read-only.
CREATE TABLE actors (
  actor_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  issue_areas TEXT NOT NULL
);

CREATE TABLE actor_funding (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT NOT NULL REFERENCES actors(actor_id),
  district_lgd_code TEXT REFERENCES districts(district_lgd_code),
  state_lgd_code TEXT NOT NULL REFERENCES states(state_lgd_code),
  amount_inr REAL NOT NULL,
  granularity TEXT NOT NULL,
  source_name TEXT NOT NULL,
  reference_period TEXT NOT NULL,
  is_placeholder INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX idx_funding_actor ON actor_funding(actor_id);
CREATE INDEX idx_funding_district ON actor_funding(district_lgd_code);
CREATE INDEX idx_funding_state ON actor_funding(state_lgd_code);

-- GDP tab: bottom-up factor model (Issue Area -> Upswing Factor -> Indicators
-- -> benchmarked values -> monetized contribution). Singleton editable header.
-- gdp_projection_2047_usd_bn is the ASPIRATIONAL/policy target (e.g. Viksit
-- Bharat). gdp_bau_2047_usd_bn is the separate "business as usual" baseline
-- (current GDP compounded forward at nominal_gdp_cagr_assumption) that the
-- growth gap and gdp_per_capita_2047 are actually computed against — see
-- computeBauGdp/computePctOfGrowthGapExplained in shared/src/calc/gdpCalc.ts.
-- The *_default columns are global monetization assumptions (from the
-- reference workbook's "03 Monetization" sheet) used whenever an indicator's
-- own *_override column is null.
CREATE TABLE gdp_macro_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  gdp_today_usd_bn REAL NOT NULL,
  gdp_today_source_name TEXT,
  gdp_today_source_url TEXT,
  gdp_today_rationale TEXT,
  gdp_today_retrieved_at TEXT,
  gdp_today_status TEXT NOT NULL DEFAULT 'user_entered',
  gdp_projection_2047_usd_bn REAL NOT NULL,
  gdp_projection_source_name TEXT,
  gdp_projection_source_url TEXT,
  gdp_projection_rationale TEXT,
  gdp_projection_retrieved_at TEXT,
  gdp_projection_status TEXT NOT NULL DEFAULT 'user_entered',
  gdp_bau_2047_usd_bn REAL,
  gdp_bau_2047_source_name TEXT,
  gdp_bau_2047_source_url TEXT,
  gdp_bau_2047_rationale TEXT,
  gdp_bau_2047_retrieved_at TEXT,
  gdp_bau_2047_status TEXT NOT NULL DEFAULT 'user_entered',
  nominal_gdp_cagr_assumption REAL NOT NULL DEFAULT 0.086,
  gdp_per_capita_2047_usd REAL,
  gdp_per_capita_2047_source_name TEXT,
  gdp_per_capita_2047_source_url TEXT,
  gdp_per_capita_2047_rationale TEXT,
  gdp_per_capita_2047_retrieved_at TEXT,
  gdp_per_capita_2047_status TEXT NOT NULL DEFAULT 'user_entered',
  target_year INTEGER NOT NULL DEFAULT 2047,
  participation_factor_default REAL NOT NULL DEFAULT 0.6,
  employment_rate_default REAL NOT NULL DEFAULT 0.94,
  annual_workforce_dropoff_default REAL NOT NULL DEFAULT 0.02,
  overlap_haircut_default REAL NOT NULL DEFAULT 0.2,
  attribution_rate_default REAL NOT NULL DEFAULT 0.35,
  realization_rate_default REAL NOT NULL DEFAULT 0.7,
  discount_rate_default REAL NOT NULL DEFAULT 0.05,
  program_cost_haircut_default REAL NOT NULL DEFAULT 0.1
);

CREATE TABLE gdp_factors (
  factor_id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain TEXT NOT NULL,
  name TEXT NOT NULL,
  rationale TEXT,
  ai_sourced INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_gdp_factors_domain ON gdp_factors(domain);

-- Three benchmark columns (current/expected/potential) are flat columns, not
-- an EAV table: their cardinality is fixed forever and "potential" uniquely
-- carries benchmark_country, which would break a uniform EAV row shape anyway.
-- current/expected/potential values are stored as DECIMAL FRACTIONS (0.93, not
-- 93) for percentage-unit indicators — the calc engine never has to guess
-- whether 68.5 means 68.5% or 6,850%; the API boundary converts to/from
-- percentage points via normalizePercent/denormalizePercent in
-- shared/src/calc/gdpCalc.ts so the existing frontend is unaffected.
-- monetized_value/lifetime_present_value are server-computed caches (see
-- gdpCalc) — never written by an LLM.
--
-- Monetization (verified line-for-line against the India Education-to-GDP
-- reference workbook): eligible_population_mn x gap x participation_factor x
-- realization_rate x employment_rate x (1 - overlap_haircut) = net workers
-- (mn); net workers x gdp_per_capita_2047_usd (BAU-based, macro-level) x
-- productivity_output_factor x attribution_rate / 1000 = annual gross impact
-- ($bn); x (1 - program_cost_haircut) = annual net impact; lifetime PV uses
-- career_duration_years, the global dropoff/discount defaults (or this row's
-- overrides) — see computeNetWorkersMn/computeGrossImpactBn/computeNetImpactBn/
-- computeLifetimePvBn. Every *_override column is nullable: null means "use
-- the gdp_macro_settings *_default". benefit_lag_years is stored/displayed
-- only — verified against the reference workbook that it is NOT applied as a
-- PV discount (rows with very different lag at the same career length produce
-- identical PV/net ratios).
CREATE TABLE gdp_indicators (
  indicator_id INTEGER PRIMARY KEY AUTOINCREMENT,
  factor_id INTEGER NOT NULL REFERENCES gdp_factors(factor_id),
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  ai_sourced INTEGER NOT NULL DEFAULT 0,
  finalized INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  directionality TEXT NOT NULL DEFAULT 'higher_is_better' CHECK (directionality IN ('higher_is_better', 'lower_is_better')),

  current_value REAL,
  current_source_name TEXT,
  current_source_url TEXT,
  current_rationale TEXT,
  current_retrieved_at TEXT,
  current_status TEXT NOT NULL DEFAULT 'ai_suggested',

  expected_value REAL,
  expected_source_name TEXT,
  expected_source_url TEXT,
  expected_rationale TEXT,
  expected_retrieved_at TEXT,
  expected_status TEXT NOT NULL DEFAULT 'ai_suggested',

  potential_value REAL,
  potential_benchmark_country TEXT,
  potential_source_name TEXT,
  potential_source_url TEXT,
  potential_rationale TEXT,
  potential_retrieved_at TEXT,
  potential_status TEXT NOT NULL DEFAULT 'ai_suggested',

  population_segment TEXT,
  population_mapping_method TEXT,
  population_mapping_source TEXT,
  target_population_description TEXT,
  eligible_population_value REAL,
  eligible_population_source_name TEXT,
  eligible_population_source_url TEXT,
  eligible_population_rationale TEXT,
  eligible_population_retrieved_at TEXT,
  eligible_population_status TEXT NOT NULL DEFAULT 'user_entered',

  productivity_output_factor REAL NOT NULL DEFAULT 0.1,
  participation_factor_override REAL,
  realization_rate_override REAL,
  employment_rate_override REAL,
  attribution_rate_override REAL,
  overlap_haircut_override REAL,
  program_cost_haircut_override REAL,
  annual_workforce_dropoff_override REAL,
  discount_rate_override REAL,
  career_duration_years REAL NOT NULL DEFAULT 40,
  benefit_lag_years REAL NOT NULL DEFAULT 0,

  monetized_value REAL,
  monetized_value_override REAL,
  monetized_value_is_overridden INTEGER NOT NULL DEFAULT 0,
  lifetime_present_value REAL,

  created_at TEXT NOT NULL
);
CREATE INDEX idx_gdp_indicators_factor ON gdp_indicators(factor_id);

-- Deterministic "population model" data (spec-mandated: eligible population
-- must come from this, never from LLM estimation). Ages/shares/populations
-- seeded from the reference workbook's "04 Population Pyramid" sheet.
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

-- Generic version history across the GDP domain — "never silently overwrite
-- an edited/entered value", "preserve the previous value in version history",
-- feeds the audit-service output.
CREATE TABLE gdp_field_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('indicator', 'factor', 'macro')),
  entity_id INTEGER NOT NULL,
  field_name TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  old_status TEXT,
  new_status TEXT,
  changed_by TEXT NOT NULL,
  provider_model TEXT,
  action_type TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_gdp_field_history_entity ON gdp_field_history(entity_type, entity_id);

-- The full research-evidence record the spec requires (not just a URL and a
-- generated summary) — one row per researched field, in addition to the
-- flat source_name/source_url/rationale columns above (kept so the existing
-- frontend needs zero changes to keep showing a citation inline).
CREATE TABLE gdp_research_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('indicator', 'factor', 'macro')),
  entity_id INTEGER NOT NULL,
  field_name TEXT NOT NULL,
  source_title TEXT,
  publisher TEXT,
  url TEXT,
  publication_period TEXT,
  accessed_at TEXT,
  geography TEXT,
  extracted_value REAL,
  extracted_unit TEXT,
  excerpt_location TEXT,
  excerpt TEXT,
  research_provider TEXT,
  confidence TEXT,
  researched_at TEXT NOT NULL
);
CREATE INDEX idx_gdp_research_evidence_entity ON gdp_research_evidence(entity_type, entity_id);
