import type { CalcWarning } from '@landscape/shared';
import { flagBenchmarkInconsistency, flagDirectionalityIssue, flagOutOfNormalPercentRange, isSentinelValue, normalizePercent } from '@landscape/shared';
import type { GdpAgentAction } from './actionSchemas.js';
import type { IndicatorRow } from './gdpFactorsService.js';

export interface FieldError {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: FieldError[];
  warnings: CalcWarning[];
}

/**
 * Domain-level validation on top of actionSchemas' structural (Zod) checks —
 * sentinel rejection, non-negative checks, and directionality/benchmark
 * flags. Errors block the action; warnings are attached to the response but
 * never silently correct a consultant-entered value.
 */
export function validateAction(action: GdpAgentAction, context: { existingIndicator?: IndicatorRow } = {}): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: CalcWarning[] = [];

  switch (action.type) {
    case 'create_indicator': {
      if (!action.unit.trim()) errors.push({ field: 'unit', message: 'unit is required' });
      break;
    }
    case 'update_indicator_field': {
      for (const [field, raw] of [
        ['current', action.current],
        ['expected', action.expected],
        ['potential', action.potential],
      ] as const) {
        if (raw === undefined) continue;
        if (isSentinelValue(raw)) {
          errors.push({ field, message: `${raw} looks like a placeholder for "missing" — leave the field unset (null) instead of using a sentinel value.` });
          continue;
        }
        const fraction = normalizePercent(raw);
        const rangeWarning = flagOutOfNormalPercentRange(fraction);
        if (rangeWarning) warnings.push(rangeWarning);
      }

      if (action.eligiblePopulationMn !== undefined && action.eligiblePopulationMn < 0) {
        errors.push({ field: 'eligiblePopulationMn', message: 'Population cannot be negative.' });
      }
      if (action.careerDurationYears !== undefined && action.careerDurationYears <= 0) {
        errors.push({ field: 'careerDurationYears', message: 'Career duration must be positive.' });
      }

      const directionality = action.directionality ?? context.existingIndicator?.directionality ?? 'higher_is_better';
      const current = action.current !== undefined ? normalizePercent(action.current) : (context.existingIndicator?.current_value ?? null);
      const expected = action.expected !== undefined ? normalizePercent(action.expected) : (context.existingIndicator?.expected_value ?? null);
      const potential = action.potential !== undefined ? normalizePercent(action.potential) : (context.existingIndicator?.potential_value ?? null);

      const dirWarning = flagDirectionalityIssue(current, expected, directionality as 'higher_is_better' | 'lower_is_better');
      if (dirWarning) warnings.push(dirWarning);
      const benchmarkWarning = flagBenchmarkInconsistency(current, potential, directionality as 'higher_is_better' | 'lower_is_better');
      if (benchmarkWarning) warnings.push(benchmarkWarning);

      if (action.potential !== undefined && action.benchmarkCountry === undefined && !context.existingIndicator?.potential_benchmark_country) {
        warnings.push({ code: 'missing_benchmark_geography', message: 'A benchmark value was set without a benchmark country/group — country-based benchmarks should name a geography.' });
      }
      break;
    }
    case 'set_macro_assumption': {
      for (const [field, raw] of [
        ['gdpToday', action.gdpToday],
        ['gdpProjection2047', action.gdpProjection2047],
        ['gdpBau2047', action.gdpBau2047],
        ['gdpPerCapita2047', action.gdpPerCapita2047],
      ] as const) {
        if (raw !== undefined && raw < 0) errors.push({ field, message: `${field} cannot be negative.` });
      }
      break;
    }
    case 'set_monetization_assumption': {
      if (action.careerDurationYears !== undefined && action.careerDurationYears <= 0) {
        errors.push({ field: 'careerDurationYears', message: 'Career duration must be positive.' });
      }
      (
        [
          'participationFactorOverride',
          'realizationRateOverride',
          'employmentRateOverride',
          'attributionRateOverride',
          'overlapHaircutOverride',
          'programCostHaircutOverride',
          'annualWorkforceDropoffOverride',
          'discountRateOverride',
        ] as const
      ).forEach((field) => {
        const value = action[field];
        if (value != null && (value < 0 || value > 1)) {
          errors.push({ field, message: `${field} must be between 0 and 1 (it's a rate/share, not a percentage-point number).` });
        }
      });
      break;
    }
    default:
      break;
  }

  return { valid: errors.length === 0, errors, warnings };
}

/** Double-counting pairs called out explicitly in the brief — deterministic, name-based detection; DeepSeek may also flag overlap in its critique, but this check always runs regardless of provider availability. */
const DOUBLE_COUNTING_PAIRS: [RegExp, RegExp, string][] = [
  [/enroll?ment/i, /foundational|learning/i, 'Primary enrolment and foundational learning can overlap (both touch the same lifetime-income channel).'],
  [/secondary.*enroll?ment/i, /secondary.*(proficiency|learning)/i, 'Secondary enrolment and secondary proficiency can overlap.'],
  [/completion/i, /enroll?ment/i, 'Completion and enrolment can overlap.'],
  [/vocational/i, /digital|ai skills/i, 'Vocational training and digital/AI skills coverage can overlap.'],
  [/female|women/i, /\bsc\b|\bst\b|scheduled/i, 'Women and SC/ST pathways can overlap for workers who are both.'],
  [/labou?r.?force|participation/i, /productivity|output/i, 'Labour-force expansion and productivity uplift pathways can overlap.'],
];

export function detectDoubleCounting(indicatorNames: string[]): CalcWarning[] {
  const warnings: CalcWarning[] = [];
  for (const [a, b, message] of DOUBLE_COUNTING_PAIRS) {
    const hasA = indicatorNames.some((n) => a.test(n));
    const hasB = indicatorNames.some((n) => b.test(n));
    if (hasA && hasB) warnings.push({ code: 'possible_double_counting', message });
  }
  return warnings;
}
