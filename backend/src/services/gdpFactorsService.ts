import type {
  BenchmarkValue,
  CalcWarning,
  Domain,
  GdpFactor,
  GdpFactorSuggestion,
  GdpIndicator,
  GdpIndicatorSuggestion,
  GdpMacroSettings,
  IndicatorDirectionality,
  ProvenanceStatus,
  ProvenanceValue,
} from '@landscape/shared';
import {
  computeGrossImpactBn,
  computeImprovementGap,
  computeLifetimePvBn,
  computeNetImpactBn,
  computeNetWorkersMn,
  denormalizePercent,
  flagBenchmarkInconsistency,
  flagDirectionalityIssue,
  flagOutOfNormalPercentRange,
  normalizePercent,
} from '@landscape/shared';
import { getDb } from '../db.js';
import { deepSeekChat, deepSeekResearch, isDeepSeekConfigured, DeepSeekNotConfiguredError, type ChatMessage } from './deepseek.js';
import { chatCompletion, respond, isOpenAiConfigured, OpenAiNotConfiguredError } from './openai.js';
import { tinyfishSearch, tinyfishFetch, isTinyfishConfigured, TinyfishNotConfiguredError } from './tinyfish.js';
import { guardOverwrite, recordFieldHistory } from './provenanceService.js';
import { getRecentProviderCalls, logProviderCall, PROVIDER_TIMEOUTS_MS, withTimeout } from './providerRouter.js';

export { getRecentProviderCalls };

export { isDeepSeekConfigured, DeepSeekNotConfiguredError, isTinyfishConfigured, TinyfishNotConfiguredError, OpenAiNotConfiguredError };

export class NoReasoningProviderConfiguredError extends Error {
  constructor() {
    super('Neither DEEPSEEK_API_KEY nor OPENAI_API_KEY is configured');
    this.name = 'NoReasoningProviderConfiguredError';
  }
}

/**
 * DeepSeek is the primary reasoning provider for factor/indicator suggestions,
 * narrative, and benchmark extraction. If DeepSeek's key is missing or its
 * call fails (bad key, outage, rate limit), fall back to the OpenAI client
 * already used by the existing GDP chat panel, per the consultant's request,
 * rather than leaving the cell empty when a working key is available.
 */
async function reasoningChat(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
  if (isDeepSeekConfigured()) {
    try {
      const reply = await withTimeout(deepSeekChat(systemPrompt, messages), PROVIDER_TIMEOUTS_MS.reasoning, 'DeepSeek reasoning call');
      logProviderCall('reasoning', 'deepseek');
      return reply;
    } catch (err) {
      if (!isOpenAiConfigured()) throw err;
      console.warn('DeepSeek call failed, falling back to OpenAI:', err instanceof Error ? err.message : err);
      const reply = await withTimeout(chatCompletion(systemPrompt, messages), PROVIDER_TIMEOUTS_MS.reasoning, 'OpenAI reasoning fallback call');
      logProviderCall('reasoning', 'openai');
      return reply;
    }
  }
  if (isOpenAiConfigured()) {
    const reply = await withTimeout(chatCompletion(systemPrompt, messages), PROVIDER_TIMEOUTS_MS.reasoning, 'OpenAI reasoning call');
    logProviderCall('reasoning', 'openai');
    return reply;
  }
  throw new NoReasoningProviderConfiguredError();
}

// --- Row shapes (raw SQLite column names) ---

export interface MacroRow {
  gdp_today_usd_bn: number;
  gdp_today_source_name: string | null;
  gdp_today_source_url: string | null;
  gdp_today_rationale: string | null;
  gdp_today_retrieved_at: string | null;
  gdp_today_status: ProvenanceStatus;
  gdp_projection_2047_usd_bn: number;
  gdp_projection_source_name: string | null;
  gdp_projection_source_url: string | null;
  gdp_projection_rationale: string | null;
  gdp_projection_retrieved_at: string | null;
  gdp_projection_status: ProvenanceStatus;
  gdp_bau_2047_usd_bn: number | null;
  gdp_bau_2047_source_name: string | null;
  gdp_bau_2047_source_url: string | null;
  gdp_bau_2047_rationale: string | null;
  gdp_bau_2047_retrieved_at: string | null;
  gdp_bau_2047_status: ProvenanceStatus;
  nominal_gdp_cagr_assumption: number;
  gdp_per_capita_2047_usd: number | null;
  gdp_per_capita_2047_source_name: string | null;
  gdp_per_capita_2047_source_url: string | null;
  gdp_per_capita_2047_rationale: string | null;
  gdp_per_capita_2047_retrieved_at: string | null;
  gdp_per_capita_2047_status: ProvenanceStatus;
  target_year: number;
  participation_factor_default: number;
  employment_rate_default: number;
  annual_workforce_dropoff_default: number;
  overlap_haircut_default: number;
  attribution_rate_default: number;
  realization_rate_default: number;
  discount_rate_default: number;
  program_cost_haircut_default: number;
}

interface FactorRow {
  factor_id: number;
  domain: Domain;
  name: string;
  rationale: string | null;
  ai_sourced: number;
  display_order: number;
}

export interface IndicatorRow {
  indicator_id: number;
  factor_id: number;
  name: string;
  unit: string;
  ai_sourced: number;
  finalized: number;
  display_order: number;
  directionality: string;

  current_value: number | null;
  current_source_name: string | null;
  current_source_url: string | null;
  current_rationale: string | null;
  current_retrieved_at: string | null;
  current_status: ProvenanceStatus;
  expected_value: number | null;
  expected_source_name: string | null;
  expected_source_url: string | null;
  expected_rationale: string | null;
  expected_retrieved_at: string | null;
  expected_status: ProvenanceStatus;
  potential_value: number | null;
  potential_benchmark_country: string | null;
  potential_source_name: string | null;
  potential_source_url: string | null;
  potential_rationale: string | null;
  potential_retrieved_at: string | null;
  potential_status: ProvenanceStatus;

  population_segment: string | null;
  population_mapping_method: string | null;
  population_mapping_source: string | null;
  target_population_description: string | null;
  eligible_population_value: number | null;
  eligible_population_source_name: string | null;
  eligible_population_source_url: string | null;
  eligible_population_rationale: string | null;
  eligible_population_retrieved_at: string | null;
  eligible_population_status: ProvenanceStatus;

  productivity_output_factor: number;
  participation_factor_override: number | null;
  realization_rate_override: number | null;
  employment_rate_override: number | null;
  attribution_rate_override: number | null;
  overlap_haircut_override: number | null;
  program_cost_haircut_override: number | null;
  annual_workforce_dropoff_override: number | null;
  discount_rate_override: number | null;
  career_duration_years: number;
  benefit_lag_years: number;

  monetized_value: number | null;
  monetized_value_override: number | null;
  monetized_value_is_overridden: number;
  lifetime_present_value: number | null;
}

// --- Row -> shared-type mapping ---
// current/expected/potential are stored as decimal fractions (0.93) but the
// existing frontend enters/displays percentage points (93) — denormalize at
// this boundary so nothing downstream has to guess the convention.

function mapMacro(row: MacroRow): GdpMacroSettings {
  return {
    gdpToday: {
      value: row.gdp_today_usd_bn,
      sourceName: row.gdp_today_source_name,
      sourceUrl: row.gdp_today_source_url,
      rationale: row.gdp_today_rationale,
      retrievedAt: row.gdp_today_retrieved_at,
      status: row.gdp_today_status,
    },
    gdpProjection2047: {
      value: row.gdp_projection_2047_usd_bn,
      sourceName: row.gdp_projection_source_name,
      sourceUrl: row.gdp_projection_source_url,
      rationale: row.gdp_projection_rationale,
      retrievedAt: row.gdp_projection_retrieved_at,
      status: row.gdp_projection_status,
    },
    gdpBau2047: {
      value: row.gdp_bau_2047_usd_bn,
      sourceName: row.gdp_bau_2047_source_name,
      sourceUrl: row.gdp_bau_2047_source_url,
      rationale: row.gdp_bau_2047_rationale,
      retrievedAt: row.gdp_bau_2047_retrieved_at,
      status: row.gdp_bau_2047_status,
    },
    nominalGdpCagrAssumption: row.nominal_gdp_cagr_assumption,
    gdpPerCapita2047: {
      value: row.gdp_per_capita_2047_usd,
      sourceName: row.gdp_per_capita_2047_source_name,
      sourceUrl: row.gdp_per_capita_2047_source_url,
      rationale: row.gdp_per_capita_2047_rationale,
      retrievedAt: row.gdp_per_capita_2047_retrieved_at,
      status: row.gdp_per_capita_2047_status,
    },
    targetYear: row.target_year,
    participationFactorDefault: row.participation_factor_default,
    employmentRateDefault: row.employment_rate_default,
    annualWorkforceDropoffDefault: row.annual_workforce_dropoff_default,
    overlapHaircutDefault: row.overlap_haircut_default,
    attributionRateDefault: row.attribution_rate_default,
    realizationRateDefault: row.realization_rate_default,
    discountRateDefault: row.discount_rate_default,
    programCostHaircutDefault: row.program_cost_haircut_default,
  };
}

function percentBenchmark(value: number | null, sourceName: string | null, sourceUrl: string | null, rationale: string | null, retrievedAt: string | null, status: ProvenanceStatus, benchmarkCountry?: string | null): BenchmarkValue {
  return {
    value: value !== null ? denormalizePercent(value) : null,
    sourceName,
    sourceUrl,
    rationale,
    retrievedAt,
    status,
    ...(benchmarkCountry !== undefined ? { benchmarkCountry } : {}),
  };
}

function computeIndicatorWarnings(row: IndicatorRow): CalcWarning[] {
  const directionality = row.directionality as IndicatorDirectionality;
  const warnings: CalcWarning[] = [];
  const dirWarning = flagDirectionalityIssue(row.current_value, row.expected_value, directionality);
  if (dirWarning) warnings.push(dirWarning);
  const benchmarkWarning = flagBenchmarkInconsistency(row.current_value, row.potential_value, directionality);
  if (benchmarkWarning) warnings.push(benchmarkWarning);
  [row.current_value, row.expected_value, row.potential_value].forEach((v) => {
    const w = flagOutOfNormalPercentRange(v);
    if (w) warnings.push(w);
  });
  return warnings;
}

function mapIndicator(row: IndicatorRow): GdpIndicator {
  return {
    id: row.indicator_id,
    factorId: row.factor_id,
    name: row.name,
    unit: row.unit,
    aiSourced: row.ai_sourced === 1,
    finalized: row.finalized === 1,
    displayOrder: row.display_order,
    directionality: row.directionality as IndicatorDirectionality,
    current: percentBenchmark(row.current_value, row.current_source_name, row.current_source_url, row.current_rationale, row.current_retrieved_at, row.current_status),
    expected: percentBenchmark(row.expected_value, row.expected_source_name, row.expected_source_url, row.expected_rationale, row.expected_retrieved_at, row.expected_status),
    potential: percentBenchmark(
      row.potential_value,
      row.potential_source_name,
      row.potential_source_url,
      row.potential_rationale,
      row.potential_retrieved_at,
      row.potential_status,
      row.potential_benchmark_country
    ),
    populationSegment: row.population_segment,
    populationMappingMethod: row.population_mapping_method,
    populationMappingSource: row.population_mapping_source,
    targetPopulationDescription: row.target_population_description,
    eligiblePopulation: {
      value: row.eligible_population_value,
      sourceName: row.eligible_population_source_name,
      sourceUrl: row.eligible_population_source_url,
      rationale: row.eligible_population_rationale,
      retrievedAt: row.eligible_population_retrieved_at,
      status: row.eligible_population_status,
    },
    productivityOutputFactor: row.productivity_output_factor,
    participationFactorOverride: row.participation_factor_override,
    realizationRateOverride: row.realization_rate_override,
    employmentRateOverride: row.employment_rate_override,
    attributionRateOverride: row.attribution_rate_override,
    overlapHaircutOverride: row.overlap_haircut_override,
    programCostHaircutOverride: row.program_cost_haircut_override,
    annualWorkforceDropoffOverride: row.annual_workforce_dropoff_override,
    discountRateOverride: row.discount_rate_override,
    careerDurationYears: row.career_duration_years,
    benefitLagYears: row.benefit_lag_years,
    monetizedValue: row.monetized_value,
    monetizedValueOverride: row.monetized_value_override,
    monetizedValueIsOverridden: row.monetized_value_is_overridden === 1,
    lifetimePresentValue: row.lifetime_present_value,
    warnings: computeIndicatorWarnings(row),
  };
}

function resolveRate(override: number | null, fallback: number): number {
  return override ?? fallback;
}

/**
 * The gap driving monetization is (expected/target - current) — NOT
 * potential/benchmark - expected. Verified against the reference workbook:
 * "Gap to target" in "01 Pathways" always equals target-minus-current
 * (e.g. EDU-ACC-01: 0.99 - 0.93 = 0.06), and that exact number is what "03
 * Monetization" uses as "Indicator gap". The benchmark ("potential") is
 * contextual/validation-only — it never enters the arithmetic.
 */
function recomputeMonetizedValue(row: IndicatorRow, macro: MacroRow): { monetizedValue: number | null; lifetimePv: number | null } {
  if (row.current_value == null || row.expected_value == null || row.eligible_population_value == null || macro.gdp_per_capita_2047_usd == null) {
    return { monetizedValue: null, lifetimePv: null };
  }
  const directionality = row.directionality as IndicatorDirectionality;
  const gap = computeImprovementGap(row.current_value, row.expected_value, directionality);

  const participation = resolveRate(row.participation_factor_override, macro.participation_factor_default);
  const realization = resolveRate(row.realization_rate_override, macro.realization_rate_default);
  const employment = resolveRate(row.employment_rate_override, macro.employment_rate_default);
  const overlap = resolveRate(row.overlap_haircut_override, macro.overlap_haircut_default);
  const attribution = resolveRate(row.attribution_rate_override, macro.attribution_rate_default);
  const programCost = resolveRate(row.program_cost_haircut_override, macro.program_cost_haircut_default);
  const dropoff = resolveRate(row.annual_workforce_dropoff_override, macro.annual_workforce_dropoff_default);
  const discount = resolveRate(row.discount_rate_override, macro.discount_rate_default);

  const netWorkersMn = computeNetWorkersMn(row.eligible_population_value, gap, participation, realization, employment, overlap);
  const grossImpactBn = computeGrossImpactBn(netWorkersMn, macro.gdp_per_capita_2047_usd, row.productivity_output_factor, attribution);
  const netImpactBn = computeNetImpactBn(grossImpactBn, programCost);
  const lifetimePv = computeLifetimePvBn(netImpactBn, row.career_duration_years, dropoff, discount);

  return { monetizedValue: netImpactBn, lifetimePv };
}

function recomputeAndReturn(id: number): GdpIndicator {
  const db = getDb();
  const row = db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(id) as unknown as IndicatorRow;
  const macro = db.prepare('SELECT * FROM gdp_macro_settings WHERE id = 1').get() as unknown as MacroRow;
  const { monetizedValue, lifetimePv } = recomputeMonetizedValue(row, macro);
  db.prepare('UPDATE gdp_indicators SET monetized_value = ?, lifetime_present_value = ? WHERE indicator_id = ?').run(monetizedValue, lifetimePv, id);
  return mapIndicator({ ...row, monetized_value: monetizedValue, lifetime_present_value: lifetimePv });
}

function nowIso(): string {
  return new Date().toISOString();
}

// --- Macro settings ---

/** Raw row (decimal-fraction values, unconverted) — for callers (actionValidator) that need to validate a proposed change against the existing state before it's mapped/denormalized for the API. */
export function getIndicatorRow(id: number): IndicatorRow | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(id) as unknown as IndicatorRow | undefined;
}

export function getIndicator(id: number): GdpIndicator | undefined {
  const row = getIndicatorRow(id);
  return row ? mapIndicator(row) : undefined;
}

export function getFactorRow(id: number): { factor_id: number; domain: Domain; name: string } | undefined {
  const db = getDb();
  return db.prepare('SELECT factor_id, domain, name FROM gdp_factors WHERE factor_id = ?').get(id) as
    | { factor_id: number; domain: Domain; name: string }
    | undefined;
}

export function getMacroSettings(): GdpMacroSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM gdp_macro_settings WHERE id = 1').get() as unknown as MacroRow;
  return mapMacro(row);
}

export interface MacroPatch {
  gdpToday?: number;
  gdpProjection2047?: number;
  gdpBau2047?: number;
  nominalGdpCagrAssumption?: number;
  gdpPerCapita2047?: number;
  participationFactorDefault?: number;
  employmentRateDefault?: number;
  annualWorkforceDropoffDefault?: number;
  overlapHaircutDefault?: number;
  attributionRateDefault?: number;
  realizationRateDefault?: number;
  discountRateDefault?: number;
  programCostHaircutDefault?: number;
}

export function updateMacroSettings(patch: MacroPatch, changedBy = 'consultant'): GdpMacroSettings {
  const db = getDb();
  const before = db.prepare('SELECT * FROM gdp_macro_settings WHERE id = 1').get() as unknown as MacroRow;

  // A manually-typed number invalidates whatever citation/rationale explained
  // the previous (AI-researched) value, so every provenance-tracked field
  // clears its own source/rationale on manual override.
  if (patch.gdpToday !== undefined) {
    db.prepare(
      `UPDATE gdp_macro_settings SET gdp_today_usd_bn = ?, gdp_today_status = 'user_edited', gdp_today_source_name = NULL, gdp_today_source_url = NULL, gdp_today_rationale = NULL, gdp_today_retrieved_at = NULL WHERE id = 1`
    ).run(patch.gdpToday);
    recordFieldHistory('macro', 1, 'gdpToday', before.gdp_today_usd_bn, patch.gdpToday, before.gdp_today_status, 'user_edited', changedBy);
  }
  if (patch.gdpProjection2047 !== undefined) {
    db.prepare(
      `UPDATE gdp_macro_settings SET gdp_projection_2047_usd_bn = ?, gdp_projection_status = 'user_edited', gdp_projection_source_name = NULL, gdp_projection_source_url = NULL, gdp_projection_rationale = NULL, gdp_projection_retrieved_at = NULL WHERE id = 1`
    ).run(patch.gdpProjection2047);
    recordFieldHistory('macro', 1, 'gdpProjection2047', before.gdp_projection_2047_usd_bn, patch.gdpProjection2047, before.gdp_projection_status, 'user_edited', changedBy);
  }
  if (patch.gdpBau2047 !== undefined) {
    db.prepare(
      `UPDATE gdp_macro_settings SET gdp_bau_2047_usd_bn = ?, gdp_bau_2047_status = 'user_edited', gdp_bau_2047_source_name = NULL, gdp_bau_2047_source_url = NULL, gdp_bau_2047_rationale = NULL, gdp_bau_2047_retrieved_at = NULL WHERE id = 1`
    ).run(patch.gdpBau2047);
    recordFieldHistory('macro', 1, 'gdpBau2047', before.gdp_bau_2047_usd_bn, patch.gdpBau2047, before.gdp_bau_2047_status, 'user_edited', changedBy);
  }
  if (patch.nominalGdpCagrAssumption !== undefined) {
    db.prepare('UPDATE gdp_macro_settings SET nominal_gdp_cagr_assumption = ? WHERE id = 1').run(patch.nominalGdpCagrAssumption);
  }
  if (patch.gdpPerCapita2047 !== undefined) {
    db.prepare(
      `UPDATE gdp_macro_settings SET gdp_per_capita_2047_usd = ?, gdp_per_capita_2047_status = 'user_edited', gdp_per_capita_2047_source_name = NULL, gdp_per_capita_2047_source_url = NULL, gdp_per_capita_2047_rationale = NULL, gdp_per_capita_2047_retrieved_at = NULL WHERE id = 1`
    ).run(patch.gdpPerCapita2047);
    recordFieldHistory('macro', 1, 'gdpPerCapita2047', before.gdp_per_capita_2047_usd, patch.gdpPerCapita2047, before.gdp_per_capita_2047_status, 'user_edited', changedBy);
  }
  (
    [
      ['participationFactorDefault', 'participation_factor_default'],
      ['employmentRateDefault', 'employment_rate_default'],
      ['annualWorkforceDropoffDefault', 'annual_workforce_dropoff_default'],
      ['overlapHaircutDefault', 'overlap_haircut_default'],
      ['attributionRateDefault', 'attribution_rate_default'],
      ['realizationRateDefault', 'realization_rate_default'],
      ['discountRateDefault', 'discount_rate_default'],
      ['programCostHaircutDefault', 'program_cost_haircut_default'],
    ] as const
  ).forEach(([key, column]) => {
    const value = patch[key];
    if (value !== undefined) {
      db.prepare(`UPDATE gdp_macro_settings SET ${column} = ? WHERE id = 1`).run(value);
    }
  });

  if (Object.keys(patch).length > 0) recomputeAllIndicators();
  return getMacroSettings();
}

/** Every indicator's monetized value depends on the shared macro settings (per-capita, BAU, and every default rate) — recompute all of them whenever any change. */
function recomputeAllIndicators(): void {
  const db = getDb();
  const ids = (db.prepare('SELECT indicator_id FROM gdp_indicators').all() as { indicator_id: number }[]).map((r) => r.indicator_id);
  ids.forEach((id) => recomputeAndReturn(id));
}

// --- Factors & indicators ---

function loadIndicatorsForFactor(factorId: number): GdpIndicator[] {
  const db = getDb();
  const indicatorRows = db
    .prepare('SELECT * FROM gdp_indicators WHERE factor_id = ? ORDER BY display_order, indicator_id')
    .all(factorId) as unknown as IndicatorRow[];

  return indicatorRows.map(mapIndicator);
}

export function listFactors(domain: Domain): GdpFactor[] {
  const db = getDb();
  const factorRows = db
    .prepare('SELECT * FROM gdp_factors WHERE domain = ? ORDER BY display_order, factor_id')
    .all(domain) as unknown as FactorRow[];

  return factorRows.map((row) => ({
    id: row.factor_id,
    domain: row.domain,
    name: row.name,
    rationale: row.rationale,
    aiSourced: row.ai_sourced === 1,
    displayOrder: row.display_order,
    indicators: loadIndicatorsForFactor(row.factor_id),
  }));
}

export function createFactor(domain: Domain, name: string, rationale: string | null, aiSourced: boolean): GdpFactor {
  const db = getDb();
  const maxOrder = (db.prepare('SELECT MAX(display_order) AS m FROM gdp_factors WHERE domain = ?').get(domain) as { m: number | null }).m;
  const result = db
    .prepare('INSERT INTO gdp_factors (domain, name, rationale, ai_sourced, display_order, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(domain, name, rationale, aiSourced ? 1 : 0, (maxOrder ?? -1) + 1, nowIso());
  return {
    id: Number(result.lastInsertRowid),
    domain,
    name,
    rationale,
    aiSourced,
    displayOrder: (maxOrder ?? -1) + 1,
    indicators: [],
  };
}

export function updateFactor(id: number, patch: { name?: string; rationale?: string | null }): void {
  const db = getDb();
  if (patch.name !== undefined) db.prepare('UPDATE gdp_factors SET name = ? WHERE factor_id = ?').run(patch.name, id);
  if (patch.rationale !== undefined) db.prepare('UPDATE gdp_factors SET rationale = ? WHERE factor_id = ?').run(patch.rationale, id);
}

export function deleteFactor(id: number): void {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM gdp_indicators WHERE factor_id = ?').run(id);
    db.prepare('DELETE FROM gdp_factors WHERE factor_id = ?').run(id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createIndicator(
  factorId: number,
  name: string,
  unit: string,
  aiSourced: boolean,
  directionality: IndicatorDirectionality = 'higher_is_better'
): GdpIndicator {
  const db = getDb();
  const maxOrder = (db.prepare('SELECT MAX(display_order) AS m FROM gdp_indicators WHERE factor_id = ?').get(factorId) as {
    m: number | null;
  }).m;
  const displayOrder = (maxOrder ?? -1) + 1;
  const defaultStatus: ProvenanceStatus = aiSourced ? 'ai_suggested' : 'user_entered';
  const result = db
    .prepare(
      `INSERT INTO gdp_indicators (factor_id, name, unit, ai_sourced, finalized, display_order, directionality, current_status, expected_status, potential_status, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
    )
    .run(factorId, name, unit, aiSourced ? 1 : 0, displayOrder, directionality, defaultStatus, defaultStatus, defaultStatus, nowIso());

  const row = db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(result.lastInsertRowid) as unknown as IndicatorRow;
  return mapIndicator(row);
}

export function deleteIndicator(id: number): void {
  const db = getDb();
  db.prepare('DELETE FROM gdp_indicators WHERE indicator_id = ?').run(id);
}

export interface BenchmarkPatch {
  value?: number | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  rationale?: string | null;
  benchmarkCountry?: string | null;
}

export interface ResearchedFieldPatch {
  value?: number | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  rationale?: string | null;
}

export interface IndicatorPatch {
  name?: string;
  unit?: string;
  finalized?: boolean;
  directionality?: IndicatorDirectionality;
  current?: BenchmarkPatch;
  expected?: BenchmarkPatch;
  potential?: BenchmarkPatch;
  populationSegment?: string | null;
  populationMappingMethod?: string | null;
  populationMappingSource?: string | null;
  targetPopulationDescription?: string | null;
  eligiblePopulation?: ResearchedFieldPatch;
  productivityOutputFactor?: number;
  participationFactorOverride?: number | null;
  realizationRateOverride?: number | null;
  employmentRateOverride?: number | null;
  attributionRateOverride?: number | null;
  overlapHaircutOverride?: number | null;
  programCostHaircutOverride?: number | null;
  annualWorkforceDropoffOverride?: number | null;
  discountRateOverride?: number | null;
  careerDurationYears?: number;
  benefitLagYears?: number;
  monetizedValueOverride?: number | null;
  monetizedValueIsOverridden?: boolean;
}

/**
 * One generic, transactional partial-update: a single conceptual edit (e.g.
 * changing a benchmark value) often needs to recompute monetized_value, which
 * depends on the benchmarks, the population, and every rate — splitting this
 * into several endpoints/round-trips risks a stale recompute reading
 * half-applied state. Every write here records a gdp_field_history row via
 * provenanceService so no edit is ever silently lost.
 */
export function updateIndicator(id: number, patch: IndicatorPatch, changedBy = 'consultant'): GdpIndicator {
  const db = getDb();
  const before = db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(id) as unknown as IndicatorRow | undefined;
  if (!before) throw new Error(`Indicator ${id} not found`);

  db.exec('BEGIN');
  try {
    if (patch.name !== undefined) db.prepare('UPDATE gdp_indicators SET name = ? WHERE indicator_id = ?').run(patch.name, id);
    if (patch.unit !== undefined) db.prepare('UPDATE gdp_indicators SET unit = ? WHERE indicator_id = ?').run(patch.unit, id);
    if (patch.directionality !== undefined) db.prepare('UPDATE gdp_indicators SET directionality = ? WHERE indicator_id = ?').run(patch.directionality, id);
    if (patch.finalized !== undefined) {
      db.prepare('UPDATE gdp_indicators SET finalized = ? WHERE indicator_id = ?').run(patch.finalized ? 1 : 0, id);
    }

    (['current', 'expected', 'potential'] as const).forEach((field) => {
      const b = patch[field];
      if (!b) return;
      const beforeValue = before[`${field}_value` as const] as number | null;
      const beforeStatus = before[`${field}_status` as const] as ProvenanceStatus;
      const cols = [
        `${field}_value = ?`,
        `${field}_source_name = ?`,
        `${field}_source_url = ?`,
        `${field}_rationale = ?`,
        `${field}_retrieved_at = ?`,
        `${field}_status = 'user_edited'`,
      ];
      const normalizedValue = b.value != null ? normalizePercent(b.value) : null;
      const values = [normalizedValue, b.sourceName ?? null, b.sourceUrl ?? null, b.rationale ?? null, nowIso()];
      if (field === 'potential') {
        cols.push('potential_benchmark_country = ?');
        values.push(b.benchmarkCountry ?? null);
      }
      db.prepare(`UPDATE gdp_indicators SET ${cols.join(', ')} WHERE indicator_id = ?`).run(...values, id);
      recordFieldHistory('indicator', id, field, beforeValue, normalizedValue, beforeStatus, 'user_edited', changedBy);
    });

    if (patch.populationSegment !== undefined) db.prepare('UPDATE gdp_indicators SET population_segment = ? WHERE indicator_id = ?').run(patch.populationSegment, id);
    if (patch.populationMappingMethod !== undefined)
      db.prepare('UPDATE gdp_indicators SET population_mapping_method = ? WHERE indicator_id = ?').run(patch.populationMappingMethod, id);
    if (patch.populationMappingSource !== undefined)
      db.prepare('UPDATE gdp_indicators SET population_mapping_source = ? WHERE indicator_id = ?').run(patch.populationMappingSource, id);
    if (patch.targetPopulationDescription !== undefined) {
      db.prepare('UPDATE gdp_indicators SET target_population_description = ? WHERE indicator_id = ?').run(patch.targetPopulationDescription, id);
    }
    if (patch.eligiblePopulation) {
      const beforeValue = before.eligible_population_value;
      const beforeStatus = before.eligible_population_status;
      db.prepare(
        `UPDATE gdp_indicators SET eligible_population_value = ?, eligible_population_source_name = ?, eligible_population_source_url = ?, eligible_population_rationale = ?, eligible_population_retrieved_at = ?, eligible_population_status = 'user_edited' WHERE indicator_id = ?`
      ).run(
        patch.eligiblePopulation.value ?? null,
        patch.eligiblePopulation.sourceName ?? null,
        patch.eligiblePopulation.sourceUrl ?? null,
        patch.eligiblePopulation.rationale ?? null,
        nowIso(),
        id
      );
      recordFieldHistory('indicator', id, 'eligiblePopulation', beforeValue, patch.eligiblePopulation.value ?? null, beforeStatus, 'user_edited', changedBy);
    }

    if (patch.productivityOutputFactor !== undefined)
      db.prepare('UPDATE gdp_indicators SET productivity_output_factor = ? WHERE indicator_id = ?').run(patch.productivityOutputFactor, id);

    (
      [
        ['participationFactorOverride', 'participation_factor_override'],
        ['realizationRateOverride', 'realization_rate_override'],
        ['employmentRateOverride', 'employment_rate_override'],
        ['attributionRateOverride', 'attribution_rate_override'],
        ['overlapHaircutOverride', 'overlap_haircut_override'],
        ['programCostHaircutOverride', 'program_cost_haircut_override'],
        ['annualWorkforceDropoffOverride', 'annual_workforce_dropoff_override'],
        ['discountRateOverride', 'discount_rate_override'],
      ] as const
    ).forEach(([key, column]) => {
      const value = patch[key];
      if (value !== undefined) db.prepare(`UPDATE gdp_indicators SET ${column} = ? WHERE indicator_id = ?`).run(value, id);
    });

    if (patch.careerDurationYears !== undefined) {
      db.prepare('UPDATE gdp_indicators SET career_duration_years = ? WHERE indicator_id = ?').run(patch.careerDurationYears, id);
    }
    if (patch.benefitLagYears !== undefined) {
      db.prepare('UPDATE gdp_indicators SET benefit_lag_years = ? WHERE indicator_id = ?').run(patch.benefitLagYears, id);
    }

    if (patch.monetizedValueOverride !== undefined) {
      db.prepare('UPDATE gdp_indicators SET monetized_value_override = ? WHERE indicator_id = ?').run(patch.monetizedValueOverride, id);
    }
    if (patch.monetizedValueIsOverridden !== undefined) {
      db.prepare('UPDATE gdp_indicators SET monetized_value_is_overridden = ? WHERE indicator_id = ?').run(
        patch.monetizedValueIsOverridden ? 1 : 0,
        id
      );
    }

    const updated = recomputeAndReturn(id);
    db.exec('COMMIT');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// --- DeepSeek-backed suggestions & narrative ---

function extractJsonArray<T>(raw: string): T[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('DeepSeek response did not contain a JSON array');
  return JSON.parse(match[0]) as T[];
}

function extractJsonObject<T>(raw: string): T {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('DeepSeek response did not contain a JSON object');
  return JSON.parse(match[0]) as T;
}

export async function suggestFactors(domain: Domain): Promise<GdpFactorSuggestion[]> {
  const systemPrompt = `You are a GDP-growth decomposition assistant for a consultant modeling India's path from its current GDP to a 2047 target, working in the "${domain}" issue area.
Propose 3-5 plausible "GDP upswing factors" — plain-language drivers by which improvement in this issue area could contribute to GDP growth (e.g. "AI integration in education -> higher student skill levels -> higher enrollment -> higher lifetime earnings").
Respond with ONLY a JSON array of objects: [{"name": string, "rationale": string}]. No prose, no markdown fences.`;
  const reply = await reasoningChat(systemPrompt, [{ role: 'user', content: `Suggest upswing factors for ${domain}.` }]);
  return extractJsonArray<GdpFactorSuggestion>(reply);
}

export async function suggestIndicators(domain: Domain, factorName: string): Promise<GdpIndicatorSuggestion[]> {
  const systemPrompt = `You are a GDP-growth decomposition assistant. A consultant has defined this GDP upswing factor in the "${domain}" issue area: "${factorName}".
Propose 3-6 measurable sub-indicators that this factor would influence (e.g. for "more students enrolled": primary enrollment rate, secondary enrollment rate, dropout rate).
Respond with ONLY a JSON array of objects: [{"name": string, "unit": string, "rationale": string}]. No prose, no markdown fences.`;
  const reply = await reasoningChat(systemPrompt, [{ role: 'user', content: `Suggest sub-indicators for: ${factorName}` }]);
  return extractJsonArray<GdpIndicatorSuggestion>(reply);
}

export async function generateNarrative(domain: Domain, factorName: string | null): Promise<string> {
  const scope = factorName ? `the "${factorName}" upswing factor within` : '';
  const systemPrompt = `You are an economic analysis assistant. Give a short (3-5 sentence), consulting-toned narrative explaining ${scope} the "${domain}" issue area's contribution to India's 2047 GDP growth target. Be concrete, not generic. Plain text only, no markdown.`;
  return reasoningChat(systemPrompt, [{ role: 'user', content: 'Explain.' }]);
}

// --- Grounded research (DeepSeek + Tinyfish, OpenAI Responses API fallback) ---

// Content-heavy pages (government sites, stats agencies) often carry
// 1-3K characters of nav-menu/breadcrumb boilerplate before the actual
// content starts — a 3000-char cap was verified (via NCES's enrollment-rate
// page) to cut off before a single digit of real data. 8000 chars/source x 5
// sources is still well within the extraction model's context budget.
const SOURCE_CHAR_BUDGET = 8000;
const MAX_SOURCES = 5;

// Source-preference ordering (Government of India first, then international
// statistical bodies, per the brief) — folded into every research prompt so
// the extraction model prefers a GoI/UDISE/PLFS/Census source over a
// lower-tier one when both are present in the search results.
const SOURCE_PREFERENCE_ORDER = `When multiple sources could answer this, prefer them in this order: (1) Government of India ministries/departments, (2) MoSPI, Ministry of Education/UDISE+, PLFS, Census of India, Economic Survey, (3) United Nations/UNESCO, (4) World Bank, (5) OECD/ILO, (6) other peer-reviewed or institutionally credible research, (7) high-quality secondary sources only if nothing above is available.`;

function gatherSourcesText(fetched: { finalUrl: string; title: string | null; text: string }[]): string {
  return fetched
    .map((f, i) => `SOURCE ${i + 1} (url: ${f.finalUrl}, title: ${f.title ?? 'untitled'}):\n${f.text.slice(0, SOURCE_CHAR_BUDGET)}`)
    .join('\n\n---\n\n');
}

/** Runs a query for real via Tinyfish search + fetch — the executor DeepSeek's planned `web_search` tool call is wired to. */
async function executeTinyfishSearch(query: string): Promise<string> {
  const searchResults = await tinyfishSearch(query);
  const topUrls = searchResults.slice(0, MAX_SOURCES).map((r) => r.url);
  if (topUrls.length === 0) return `No search results for "${query}".`;
  const fetched = await tinyfishFetch(topUrls);
  return gatherSourcesText(fetched);
}

/**
 * Production research pairing: DeepSeek plans its own search query (rather
 * than the hand-written one `hintQuery` offers as a strong starting point)
 * and synthesizes the extraction from real Tinyfish results. `fallback` — the
 * pre-existing hardcoded-query + Tinyfish + OpenAI Responses API pipeline —
 * only runs if DeepSeek isn't configured or its call fails, so a missing/bad
 * DeepSeek key degrades gracefully rather than breaking research entirely.
 * DeepSeek NEVER answers from its own memory here — it only plans a search;
 * the actual value always comes from a real Tinyfish result.
 */
async function research(systemPrompt: string, hintQuery: string, fallback: () => Promise<string>): Promise<string> {
  if (isDeepSeekConfigured() && isTinyfishConfigured()) {
    try {
      const reply = await withTimeout(deepSeekResearch(systemPrompt, `Research: ${hintQuery}`, executeTinyfishSearch), PROVIDER_TIMEOUTS_MS.research, 'DeepSeek+Tinyfish research call');
      logProviderCall('research', 'deepseek');
      logProviderCall('research', 'tinyfish');
      return reply;
    } catch (err) {
      console.warn('DeepSeek research failed, falling back to OpenAI extraction pipeline:', err instanceof Error ? err.message : err);
    }
  }
  const reply = await withTimeout(fallback(), PROVIDER_TIMEOUTS_MS.research, 'Tinyfish+OpenAI research fallback call');
  logProviderCall('research', 'tinyfish');
  logProviderCall('research', 'openai');
  return reply;
}

interface ResearchedBenchmark {
  value: number;
  sourceName: string;
  sourceUrl: string;
  rationale: string;
  benchmarkCountry?: string;
}

const RATIONALE_REQUIREMENT = `Cite the source's url EXACTLY as it appeared (copy it verbatim — never invent, guess, shorten, or "clean up" a URL; if you're not certain of the exact url, don't cite that source). Also write a "rationale": 2-3 sentences that (a) name the publishing source and its date/vintage, and (b) quote or closely paraphrase the specific sentence/figure from the source text that the number comes from, so the consultant can verify it without re-running the search themselves.`;

async function researchBenchmark(
  domain: Domain,
  indicatorName: string,
  unit: string,
  kind: 'current' | 'expected' | 'potential'
): Promise<ResearchedBenchmark> {
  const query =
    kind === 'current'
      ? `${indicatorName} India current value latest official statistic`
      : kind === 'expected'
        ? `${indicatorName} India government target 2047 official commitment`
        : `${indicatorName} best international benchmark comparable country similar income level`;

  const kindInstruction =
    kind === 'potential'
      ? 'Identify a single aspirational international benchmark country (typically a developed country) and its value for this indicator at a comparable income level. Include the benchmark country name.'
      : kind === 'expected'
        ? "Extract a single numeric value for India's own 2047 government target for this indicator. This is often a forward-looking policy commitment rather than a hard reported statistic — if you can't find a concrete, sourced target (as opposed to your own guess or extrapolation), return null so the consultant can enter their own assumption manually rather than presenting a guess as fact."
        : "Extract a single numeric value for India's current state for this indicator.";

  const systemPrompt = `You are a research-extraction assistant for the "${domain}" issue area, indicator "${indicatorName}" (unit: ${unit}). ${kindInstruction}
${SOURCE_PREFERENCE_ORDER}
${RATIONALE_REQUIREMENT}
Respond with ONLY a JSON object: {"value": number, "sourceName": string, "sourceUrl": string, "rationale": string${kind === 'potential' ? ', "benchmarkCountry": string' : ''}}. The value must be a plain percentage-point number (e.g. 68.5, not 0.685). Pick the single best source among those found. No prose, no markdown fences. If no source supports a confident number, respond with {"value": null}.`;

  const reply = await research(systemPrompt, query, async () => {
    const sourcesText = await executeTinyfishSearch(query);
    return respond(systemPrompt, `Using ONLY these sources:\n\n${sourcesText}`);
  });
  const parsed = extractJsonObject<ResearchedBenchmark & { value: number | null }>(reply);
  if (parsed.value == null) throw new Error(`Could not extract a confident value for ${indicatorName} (${kind}) — may need manual entry`);
  if (isSentinelValue(parsed.value)) throw new Error(`Research returned a sentinel-looking value (${parsed.value}) for ${indicatorName} (${kind}) — treating as not researched`);
  return parsed as ResearchedBenchmark;
}

function isSentinelValue(value: number): boolean {
  return value === -1 || value === 999;
}

export interface FinalizeResult {
  succeeded: number[];
  failed: { id: number; error: string }[];
  /** Fields that were researched successfully but NOT applied because the consultant had already edited/entered them — see gdp_field_history for the comparison. */
  protectedFromOverwrite: { id: number; field: string }[];
}

const BENCHMARK_FIELDS = ['current', 'expected', 'potential'] as const;

/**
 * Bulk-triggers research for the 3 benchmark columns of each indicator.
 * Fields are researched with Promise.allSettled (NOT Promise.all) and each
 * saves independently — 'expected' (India's own specific future government
 * commitment) is inherently the hardest of the three to find a sourced number
 * for and fails far more often than 'current'/'potential'; with Promise.all a
 * single failed field used to discard the other two even when they'd
 * succeeded. Per-indicator: one indicator's failures never blocks the rest.
 * Values come back from the model as percentage points and are normalized to
 * decimal fractions before storage. Each field is gated through
 * provenanceService.guardOverwrite — an already `edited`/`entered` field is
 * never silently replaced; the research still runs and is recorded as a
 * comparison in gdp_field_history, but the live value is untouched unless
 * `force` is passed.
 */
export async function finalizeIndicators(domain: Domain, indicatorIds: number[], force = false): Promise<FinalizeResult> {
  const db = getDb();
  const result: FinalizeResult = { succeeded: [], failed: [], protectedFromOverwrite: [] };

  for (const id of indicatorIds) {
    try {
      const row = db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(id) as unknown as IndicatorRow | undefined;
      if (!row) throw new Error(`Indicator ${id} not found`);

      const settled = await Promise.allSettled(BENCHMARK_FIELDS.map((kind) => researchBenchmark(domain, row.name, row.unit, kind)));
      const retrievedAt = nowIso();

      settled.forEach((r, i) => {
        if (r.status !== 'fulfilled') return;
        const kind = BENCHMARK_FIELDS[i];
        const normalizedValue = normalizePercent(r.value.value);
        const currentStatus = row[`${kind}_status` as const] as ProvenanceStatus;
        const currentValue = row[`${kind}_value` as const] as number | null;
        const shouldApply = guardOverwrite({
          entityType: 'indicator',
          entityId: id,
          fieldName: kind,
          currentStatus,
          currentValue,
          newValue: normalizedValue,
          changedBy: 'ai:tinyfish+openai',
          providerModel: 'tinyfish+openai',
          actionType: 'finalize_indicator',
          force,
        });
        if (!shouldApply) {
          result.protectedFromOverwrite.push({ id, field: kind });
          return;
        }
        if (kind === 'potential') {
          db.prepare(
            `UPDATE gdp_indicators SET potential_value = ?, potential_benchmark_country = ?, potential_source_name = ?, potential_source_url = ?, potential_rationale = ?, potential_retrieved_at = ?, potential_status = 'ai_researched' WHERE indicator_id = ?`
          ).run(normalizedValue, r.value.benchmarkCountry ?? null, r.value.sourceName, r.value.sourceUrl, r.value.rationale, retrievedAt, id);
        } else {
          db.prepare(
            `UPDATE gdp_indicators SET ${kind}_value = ?, ${kind}_source_name = ?, ${kind}_source_url = ?, ${kind}_rationale = ?, ${kind}_retrieved_at = ?, ${kind}_status = 'ai_researched' WHERE indicator_id = ?`
          ).run(normalizedValue, r.value.sourceName, r.value.sourceUrl, r.value.rationale, retrievedAt, id);
        }
      });

      // Mark finalized so every column unlocks (empty-but-editable for any field that failed).
      db.prepare('UPDATE gdp_indicators SET finalized = 1 WHERE indicator_id = ?').run(id);
      recomputeAndReturn(id);

      const failedFields = settled
        .map((r, i) => ({ r, kind: BENCHMARK_FIELDS[i] }))
        .filter((x): x is { r: PromiseRejectedResult; kind: (typeof BENCHMARK_FIELDS)[number] } => x.r.status === 'rejected')
        .map(({ r, kind }) => `${kind}: ${r.reason instanceof Error ? r.reason.message : 'Unknown error'}`);

      if (failedFields.length === 0) {
        result.succeeded.push(id);
      } else {
        result.failed.push({ id, error: failedFields.join('; ') });
      }
    } catch (err) {
      db.prepare('UPDATE gdp_indicators SET finalized = 1 WHERE indicator_id = ?').run(id);
      result.failed.push({ id, error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  return result;
}

// --- GDP macro research (BAU + per-capita) + eligible population research ---

interface ResearchedField {
  value: number;
  unit?: string;
  sourceName: string;
  sourceUrl: string;
  rationale: string;
}

/**
 * The "business as usual" GDP baseline in the target year — current GDP
 * compounded forward at an assumed nominal CAGR. This (not the aspirational
 * target) is what the growth gap and GDP-per-capita-for-monetization are
 * actually computed against, per the reference workbook.
 */
export async function researchGdpBau2047(force = false): Promise<GdpMacroSettings> {
  const db = getDb();
  const macro = db.prepare('SELECT * FROM gdp_macro_settings WHERE id = 1').get() as unknown as MacroRow;
  const query = `India nominal GDP growth rate CAGR forecast projection ${macro.target_year}`;

  const systemPrompt = `You are a research-extraction assistant estimating a credible assumed nominal GDP CAGR (compound annual growth rate) for India from today through ${macro.target_year}, for a "business as usual" (non-aspirational) baseline projection. Use official/credible projections (IMF, World Bank, RBI, or a comparable long-range forecast).
${SOURCE_PREFERENCE_ORDER}
${RATIONALE_REQUIREMENT}
Respond with ONLY a JSON object: {"value": number, "sourceName": string, "sourceUrl": string, "rationale": string}. The value must be a plain percentage number (e.g. 8.6, not 0.086). No prose, no markdown fences. If no source supports a confident number, respond with {"value": null}.`;

  const reply = await research(systemPrompt, query, async () => {
    const sourcesText = await executeTinyfishSearch(query);
    return respond(systemPrompt, `Using ONLY these sources:\n\n${sourcesText}`);
  });
  const parsed = extractJsonObject<ResearchedField & { rationale: string; value: number | null }>(reply);
  if (parsed.value == null) throw new Error(`Could not find a confident nominal GDP CAGR estimate — enter one manually`);

  const cagr = normalizePercent(parsed.value);
  const currentYear = new Date().getFullYear();
  const years = macro.target_year - currentYear;
  const projectedBau = macro.gdp_today_usd_bn * Math.pow(1 + cagr, years);

  const shouldApply = guardOverwrite({
    entityType: 'macro',
    entityId: 1,
    fieldName: 'gdpBau2047',
    currentStatus: macro.gdp_bau_2047_status,
    currentValue: macro.gdp_bau_2047_usd_bn,
    newValue: projectedBau,
    changedBy: 'ai:tinyfish+openai',
    providerModel: 'tinyfish+openai',
    actionType: 'research_macro_assumption',
    force,
  });
  if (shouldApply) {
    db.prepare(
      `UPDATE gdp_macro_settings SET nominal_gdp_cagr_assumption = ?, gdp_bau_2047_usd_bn = ?, gdp_bau_2047_source_name = ?, gdp_bau_2047_source_url = ?, gdp_bau_2047_rationale = ?, gdp_bau_2047_retrieved_at = ?, gdp_bau_2047_status = 'ai_researched' WHERE id = 1`
    ).run(cagr, projectedBau, parsed.sourceName, parsed.sourceUrl, parsed.rationale, nowIso());
    recomputeAllIndicators();
  }
  return getMacroSettings();
}

/**
 * India's average GDP per capita in the target year, USD — BAU-based (not
 * aspirational), shared macro-level input to every indicator's monetization
 * formula. Grounded research (DeepSeek+Tinyfish, OpenAI fallback), same
 * pattern as researchBenchmark, but not domain/indicator-specific.
 */
export async function researchGdpPerCapita2047(force = false): Promise<GdpMacroSettings> {
  const db = getDb();
  const macroRow = db.prepare('SELECT target_year, gdp_per_capita_2047_status, gdp_per_capita_2047_usd FROM gdp_macro_settings WHERE id = 1').get() as {
    target_year: number;
    gdp_per_capita_2047_status: ProvenanceStatus;
    gdp_per_capita_2047_usd: number | null;
  };
  const query = `India GDP per capita ${macroRow.target_year} business as usual baseline projection nominal`;

  const systemPrompt = `You are a research-extraction assistant estimating India's average GDP per capita in ${macroRow.target_year} (the target year), in current USD, under a "business as usual" (non-aspirational) baseline — NOT an aspirational/stretch policy target. Prefer a value explicitly derived from a stated BAU total-GDP figure divided by a stated ${macroRow.target_year} population projection, or a credible institutional BAU projection.
${SOURCE_PREFERENCE_ORDER}
${RATIONALE_REQUIREMENT} State explicitly in the rationale whether this is a BAU or aspirational figure, and the population/GDP basis used (e.g. "GDP divided by total population, nominal, market exchange rate").
Respond with ONLY a JSON object: {"value": number, "sourceName": string, "sourceUrl": string, "rationale": string}. Pick the single best source found. No prose, no markdown fences. If no source supports a confident number, respond with {"value": null}.`;

  const reply = await research(systemPrompt, query, async () => {
    const sourcesText = await executeTinyfishSearch(query);
    return respond(systemPrompt, `Using ONLY these sources:\n\n${sourcesText}`);
  });
  const parsed = extractJsonObject<ResearchedField & { rationale: string; value: number | null }>(reply);
  if (parsed.value == null) throw new Error(`Could not find a confident GDP-per-capita-${macroRow.target_year} estimate — enter one manually`);

  const shouldApply = guardOverwrite({
    entityType: 'macro',
    entityId: 1,
    fieldName: 'gdpPerCapita2047',
    currentStatus: macroRow.gdp_per_capita_2047_status,
    currentValue: macroRow.gdp_per_capita_2047_usd,
    newValue: parsed.value,
    changedBy: 'ai:tinyfish+openai',
    providerModel: 'tinyfish+openai',
    actionType: 'research_macro_assumption',
    force,
  });
  if (shouldApply) {
    db.prepare(
      `UPDATE gdp_macro_settings SET gdp_per_capita_2047_usd = ?, gdp_per_capita_2047_source_name = ?, gdp_per_capita_2047_source_url = ?, gdp_per_capita_2047_rationale = ?, gdp_per_capita_2047_retrieved_at = ?, gdp_per_capita_2047_status = 'ai_researched' WHERE id = 1`
    ).run(parsed.value, parsed.sourceName, parsed.sourceUrl, parsed.rationale, nowIso());
    recomputeAllIndicators();
  }
  return getMacroSettings();
}

/**
 * The consultant describes the target population in free text (e.g.
 * "children aged 6 to 11") — this estimates India's current headcount for
 * that population from census/demographic sources, stored in millions.
 */
async function estimateEligiblePopulation(domain: Domain, indicatorName: string, targetPopulationDescription: string): Promise<ResearchedField> {
  const query = `India census population ${targetPopulationDescription}`;

  const systemPrompt = `You are a research-extraction assistant estimating the population affected by improvements to the indicator "${indicatorName}" in the "${domain}" issue area. The consultant defines the target population as: "${targetPopulationDescription}". Using census/demographic data, estimate India's current headcount for this population.
An exact published statistic for this precise definition (e.g. an exact age range) will often not exist — in that case, derive a reasonable estimate via simple arithmetic from the closest available published breakdowns (e.g. prorating an adjacent age band, or combining parts of two bands), rather than requiring an exact match. Only return null if you genuinely can't find enough demographic data to derive any reasonable estimate.
${SOURCE_PREFERENCE_ORDER}
${RATIONALE_REQUIREMENT} If you derived the number via arithmetic from a broader published figure, show that arithmetic in the rationale (e.g. "X% of Y total, per source, prorated to the Z age band = ...").
Respond with ONLY a JSON object: {"value": number, "sourceName": string, "sourceUrl": string, "rationale": string}. The value must be the total HEADCOUNT (e.g. 94680000, not millions). No prose, no markdown fences.`;

  const reply = await research(systemPrompt, query, async () => {
    const sourcesText = await executeTinyfishSearch(query);
    return respond(systemPrompt, `Using ONLY these sources:\n\n${sourcesText}`);
  });
  const parsed = extractJsonObject<ResearchedField & { rationale: string; value: number | null }>(reply);
  if (parsed.value == null) throw new Error(`Could not find a confident population estimate for "${targetPopulationDescription}"`);
  return parsed as ResearchedField;
}

function getIndicatorDomain(db: ReturnType<typeof getDb>, factorId: number): Domain {
  const row = db.prepare('SELECT domain FROM gdp_factors WHERE factor_id = ?').get(factorId) as { domain: Domain } | undefined;
  if (!row) throw new Error(`Factor ${factorId} not found`);
  return row.domain;
}

export async function researchIndicatorPopulation(id: number, force = false): Promise<GdpIndicator> {
  const db = getDb();
  const row = db.prepare('SELECT * FROM gdp_indicators WHERE indicator_id = ?').get(id) as unknown as IndicatorRow | undefined;
  if (!row) throw new Error(`Indicator ${id} not found`);
  if (!row.target_population_description) throw new Error('Describe the target population before researching it.');

  const domain = getIndicatorDomain(db, row.factor_id);
  const researched = await estimateEligiblePopulation(domain, row.name, row.target_population_description);
  const retrievedAt = nowIso();
  const populationMn = researched.value / 1_000_000;

  const shouldApply = guardOverwrite({
    entityType: 'indicator',
    entityId: id,
    fieldName: 'eligiblePopulation',
    currentStatus: row.eligible_population_status,
    currentValue: row.eligible_population_value,
    newValue: populationMn,
    changedBy: 'ai:tinyfish+openai',
    providerModel: 'tinyfish+openai',
    actionType: 'research_indicator_population',
    force,
  });
  if (shouldApply) {
    db.prepare(
      `UPDATE gdp_indicators SET eligible_population_value = ?, eligible_population_source_name = ?, eligible_population_source_url = ?, eligible_population_rationale = ?, eligible_population_retrieved_at = ?, eligible_population_status = 'ai_researched' WHERE indicator_id = ?`
    ).run(populationMn, researched.sourceName, researched.sourceUrl, researched.rationale, retrievedAt, id);
  }

  return recomputeAndReturn(id);
}
