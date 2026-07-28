import type { CalcWarning, GdpFactor, GdpIndicator, IndicatorDirectionality } from '../types/gdp';

/**
 * CAGR = (GDP_2047 / GDP_today) ^ (1 / years) - 1. Deterministic arithmetic,
 * computed here rather than via an LLM, per the build brief.
 */
export function computeCagr(gdpToday: number, gdpProjection: number, fromYear: number, toYear: number): number {
  const years = toYear - fromYear;
  if (years <= 0 || gdpToday <= 0) return 0;
  return Math.pow(gdpProjection / gdpToday, 1 / years) - 1;
}

/** Current GDP compounded forward at an assumed nominal CAGR — the "business as usual" baseline, distinct from an aspirational policy target. */
export function computeBauGdp(gdpToday: number, nominalCagr: number, fromYear: number, toYear: number): number {
  const years = toYear - fromYear;
  if (years <= 0) return gdpToday;
  return gdpToday * Math.pow(1 + nominalCagr, years);
}

// --- Units convention ---
// Percentage-unit fields (current/expected/potential/benchmark) are stored
// internally as decimal fractions (0.93, not 93) so the calculation engine
// never has to guess whether "68.5" means 68.5% or 6,850% — every internal
// consumer of these fields agrees on the fraction convention. The existing
// frontend enters/displays percentage-POINT numbers (e.g. 65, 85), so the
// API boundary converts with these two functions; nothing else should do
// the ×100/÷100 conversion ad hoc.

/** Percentage-point number (e.g. 65 meaning 65%) -> internal decimal fraction (0.65). */
export function normalizePercent(percentagePoints: number): number {
  return percentagePoints / 100;
}

/** Internal decimal fraction (0.65) -> percentage-point number for display/API (65). */
export function denormalizePercent(fraction: number): number {
  return fraction * 100;
}

/** Population is stored internally in millions of people (spec-mandated), consistently with GDP-per-capita's $/person unit. */
export function usdMillionsToBillions(usdMn: number): number {
  return usdMn / 1000;
}

// --- Validation primitives ---
// These never throw or silently coerce — they classify a value so the caller
// (action-validator) can decide whether to reject, warn, or accept.

const SENTINEL_VALUES = new Set([-1, 999]);

/** -1/999 are common "missing value" placeholders that must never be accepted as real data — missing means null + an explicit status, never a numeric sentinel. */
export function isSentinelValue(value: number | null): boolean {
  if (value === null) return false;
  return SENTINEL_VALUES.has(value);
}

/** Percentage indicators can legitimately exceed 100% (e.g. Gross Enrollment Ratio counting over/under-age students) — this flags only clearly-wrong magnitudes, not every >100% case. */
export function flagOutOfNormalPercentRange(fraction: number | null): CalcWarning | null {
  if (fraction === null) return null;
  if (fraction < 0) {
    return { code: 'percent_negative', message: `Value (${denormalizePercent(fraction).toFixed(1)}%) is negative.` };
  }
  if (fraction > 2) {
    return { code: 'percent_extreme', message: `Value (${denormalizePercent(fraction).toFixed(1)}%) is far outside the normal 0-100% range for a percentage indicator — check for a units error.` };
  }
  return null;
}

/** For higher_is_better, a target below current is very likely a data-entry error (e.g. "7" typed instead of "70"). For lower_is_better, the check reverses. */
export function flagDirectionalityIssue(
  current: number | null,
  target: number | null,
  directionality: IndicatorDirectionality
): CalcWarning | null {
  if (current === null || target === null) return null;
  if (directionality === 'higher_is_better' && target < current) {
    return {
      code: 'target_below_current',
      message: `Target (${denormalizePercent(target).toFixed(1)}) is below current value (${denormalizePercent(current).toFixed(1)}) for a higher-is-better indicator — did you mean a different target?`,
    };
  }
  if (directionality === 'lower_is_better' && target > current) {
    return {
      code: 'target_above_current',
      message: `Target (${denormalizePercent(target).toFixed(1)}) is above current value (${denormalizePercent(current).toFixed(1)}) for a lower-is-better indicator — did you mean a different target?`,
    };
  }
  return null;
}

/** A benchmark that's worse than the current value (or inconsistent with directionality) usually means the wrong comparator country/group was picked. */
export function flagBenchmarkInconsistency(
  current: number | null,
  benchmark: number | null,
  directionality: IndicatorDirectionality
): CalcWarning | null {
  if (current === null || benchmark === null) return null;
  const worse = directionality === 'higher_is_better' ? benchmark < current : benchmark > current;
  if (worse) {
    return {
      code: 'benchmark_worse_than_current',
      message: `Benchmark (${denormalizePercent(benchmark).toFixed(1)}) is worse than the current value (${denormalizePercent(current).toFixed(1)}) — check the benchmark country/definition.`,
    };
  }
  return null;
}

// --- Improvement gap ---

/**
 * higher_is_better: gap = MAX(target - current, 0)
 * lower_is_better:  gap = MAX(current - target, 0)
 * Inputs and output are decimal fractions (0-1), matching the internal
 * percentage convention — never re-divide by 100 downstream.
 */
export function computeImprovementGap(current: number, target: number, directionality: IndicatorDirectionality): number {
  return directionality === 'lower_is_better' ? Math.max(current - target, 0) : Math.max(target - current, 0);
}

// --- Monetization (verified line-for-line against the India Education-to-GDP
// reference workbook — every intermediate number below ties out to that
// workbook's "03 Monetization" sheet for all 9 sample pathways) ---

/**
 * Net additional/more-productive workers, in millions. `participationFactor`
 * is 1.0 for pathways whose eligible population is already labor-force-scoped
 * (e.g. female LFP: eligible population = working-age women, so the "gap" IS
 * the participation increase) and the shared default (e.g. 0.6) for pathways
 * built on a raw age-band cohort that still needs a participation filter
 * applied. This one formula covers every pathway type — access, quality,
 * skilling, female participation, SC/ST — once eligible population is
 * resolved correctly per pathway (by the population model, not by an LLM).
 */
export function computeNetWorkersMn(
  eligiblePopulationMn: number,
  gap: number,
  participationFactor: number,
  realizationRate: number,
  employmentRate: number,
  overlapHaircut: number
): number {
  return eligiblePopulationMn * gap * participationFactor * realizationRate * employmentRate * (1 - overlapHaircut);
}

/**
 * netWorkersMn (millions) x gdpPerCapita ($/person) yields a value in $
 * millions (1 million people x $1/person = $1 million) — divide by 1000 to
 * land in $ billions, matching every other macro figure in this model.
 */
export function computeGrossImpactBn(
  netWorkersMn: number,
  gdpPerCapitaUsd: number,
  productivityOutputFactor: number,
  attributionRate: number
): number {
  return usdMillionsToBillions(netWorkersMn * gdpPerCapitaUsd * productivityOutputFactor * attributionRate);
}

export function computeNetImpactBn(grossImpactBn: number, programCostHaircut: number): number {
  return grossImpactBn * (1 - programCostHaircut);
}

/**
 * Lifetime PV = net annual impact x (1 - q^careerYears) / (1 - q), where
 * q = (1 - annualWorkforceDropoff) / (1 + discountRate). Deliberately does
 * NOT discount for "benefit lag" — verified against the reference workbook
 * that rows with very different lag years (12 vs 5, same career length)
 * produce an identical PV/net-impact ratio, so the workbook stores lag as a
 * display/reference field without applying it here.
 */
export function computeLifetimePvBn(netImpactBn: number, careerYears: number, annualWorkforceDropoff: number, discountRate: number): number {
  const q = (1 - annualWorkforceDropoff) / (1 + discountRate);
  if (careerYears <= 0) return 0;
  if (Math.abs(q - 1) < 1e-9) return netImpactBn * careerYears;
  return (netImpactBn * (1 - Math.pow(q, careerYears))) / (1 - q);
}

/** Sum of each indicator's monetized value, preferring a consultant override when set (product decision: overrides are leaf-only). */
export function indicatorValue(indicator: GdpIndicator): number {
  if (indicator.monetizedValueIsOverridden && indicator.monetizedValueOverride !== null) {
    return indicator.monetizedValueOverride;
  }
  return indicator.monetizedValue ?? 0;
}

/** Only indicators with a valid, fully-monetized value count toward the factor total — incomplete indicators are excluded, not treated as $0. */
export function computeFactorTotal(indicators: GdpIndicator[]): number {
  return indicators.reduce((sum, ind) => sum + indicatorValue(ind), 0);
}

/** Pure additive sum across factors — no netting for overlap (product decision: sum as-is, show a warning instead). */
export function computeGrandTotal(factors: GdpFactor[]): number {
  return factors.reduce((sum, f) => sum + computeFactorTotal(f.indicators), 0);
}

/** % of the growth gap (aspirational - BAU) explained by modeled factors. Product decision: no dollar residual shown, % only. */
export function computePctOfGrowthGapExplained(grandTotal: number, bauGdp: number, aspirationalGdp: number): number {
  const growthGap = aspirationalGdp - bauGdp;
  if (growthGap <= 0) return 0;
  return (grandTotal / growthGap) * 100;
}
