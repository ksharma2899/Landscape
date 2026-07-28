import type { CalcWarning, Domain, GdpFactor, GdpIndicator, GdpMacroSettings } from '@landscape/shared';
import * as gdpFactorsService from './gdpFactorsService.js';
import { resolveEligiblePopulationMn } from './populationModel.js';
import { validateAction, type FieldError } from './actionValidator.js';
import type { GdpAgentAction } from './actionSchemas.js';

export interface ActionOutcome {
  action: GdpAgentAction;
  applied: boolean;
  error?: string;
  fieldErrors?: FieldError[];
  warnings: CalcWarning[];
  factor?: GdpFactor;
  indicator?: GdpIndicator;
  macro?: GdpMacroSettings;
}

/**
 * Validates every action in the batch BEFORE applying any of them — an
 * invalid action anywhere in the batch means nothing in the batch is written.
 * (True multi-statement rollback across already-committed single-action
 * writes isn't practical with this codebase's per-function transactions, but
 * validate-then-apply gives the same practical guarantee: garbage input never
 * gets partially written.) Actions after a validation failure are not
 * attempted at all.
 */
export function validateBatch(domain: Domain, actions: GdpAgentAction[]): { valid: boolean; perAction: { action: GdpAgentAction; errors: FieldError[]; warnings: CalcWarning[] }[] } {
  const perAction = actions.map((action) => {
    const context: { existingIndicator?: gdpFactorsService.IndicatorRow } = {};
    if ('indicatorId' in action) {
      context.existingIndicator = gdpFactorsService.getIndicatorRow(action.indicatorId);
      if (!context.existingIndicator) {
        return { action, errors: [{ field: 'indicatorId', message: `Indicator ${action.indicatorId} not found` }], warnings: [] };
      }
    }
    if ('factorId' in action) {
      const factor = gdpFactorsService.getFactorRow(action.factorId);
      if (!factor) return { action, errors: [{ field: 'factorId', message: `Factor ${action.factorId} not found` }], warnings: [] };
      if (factor.domain !== domain) {
        return { action, errors: [{ field: 'factorId', message: `Factor ${action.factorId} belongs to a different issue area (${factor.domain}), not ${domain}` }], warnings: [] };
      }
    }
    const result = validateAction(action, context);
    return { action, errors: result.errors, warnings: result.warnings };
  });

  return { valid: perAction.every((p) => p.errors.length === 0), perAction };
}

/** Applies one already-validated action. Every write goes through gdpFactorsService's fixed, typed setters — an LLM never writes an arbitrary column. */
async function applyOne(domain: Domain, action: GdpAgentAction, changedBy: string): Promise<ActionOutcome> {
  switch (action.type) {
    case 'create_factor': {
      const factor = gdpFactorsService.createFactor(domain, action.name, action.rationale ?? null, true);
      return { action, applied: true, warnings: [], factor };
    }
    case 'rename_factor': {
      gdpFactorsService.updateFactor(action.factorId, { name: action.name });
      return { action, applied: true, warnings: [] };
    }
    case 'update_factor_rationale': {
      gdpFactorsService.updateFactor(action.factorId, { rationale: action.rationale });
      return { action, applied: true, warnings: [] };
    }
    case 'expand_factor_rationale': {
      const factorRow = gdpFactorsService.getFactorRow(action.factorId)!;
      const expanded = await gdpFactorsService.generateNarrative(domain, factorRow.name);
      gdpFactorsService.updateFactor(action.factorId, { rationale: expanded });
      return { action, applied: true, warnings: [] };
    }
    case 'delete_factor': {
      gdpFactorsService.deleteFactor(action.factorId);
      return { action, applied: true, warnings: [] };
    }
    case 'create_indicator': {
      const indicator = gdpFactorsService.createIndicator(action.factorId, action.name, action.unit, true, action.directionality ?? 'higher_is_better');
      return { action, applied: true, warnings: [], indicator };
    }
    case 'update_indicator_field': {
      const patch: gdpFactorsService.IndicatorPatch = {};
      if (action.name !== undefined) patch.name = action.name;
      if (action.directionality !== undefined) patch.directionality = action.directionality;
      if (action.current !== undefined) patch.current = { value: action.current };
      if (action.expected !== undefined) patch.expected = { value: action.expected };
      if (action.potential !== undefined) patch.potential = { value: action.potential, benchmarkCountry: action.benchmarkCountry };
      if (action.eligiblePopulationMn !== undefined) patch.eligiblePopulation = { value: action.eligiblePopulationMn };
      if (action.targetPopulationDescription !== undefined) patch.targetPopulationDescription = action.targetPopulationDescription;
      if (action.careerDurationYears !== undefined) patch.careerDurationYears = action.careerDurationYears;
      if (action.benefitLagYears !== undefined) patch.benefitLagYears = action.benefitLagYears;
      if (action.productivityOutputFactor !== undefined) patch.productivityOutputFactor = action.productivityOutputFactor;
      const indicator = gdpFactorsService.updateIndicator(action.indicatorId, patch, changedBy);
      return { action, applied: true, warnings: indicator.warnings, indicator };
    }
    case 'delete_indicator': {
      gdpFactorsService.deleteIndicator(action.indicatorId);
      return { action, applied: true, warnings: [] };
    }
    case 'research_indicator_current_state':
    case 'research_indicator_benchmark': {
      const row = gdpFactorsService.getIndicatorRow(action.indicatorId)!;
      const factorRow = gdpFactorsService.getFactorRow(row.factor_id)!;
      const result = await gdpFactorsService.finalizeIndicators(factorRow.domain, [action.indicatorId]);
      const failed = result.failed.find((f) => f.id === action.indicatorId);
      return { action, applied: !failed, error: failed?.error, warnings: [], indicator: gdpFactorsService.getIndicator(action.indicatorId) };
    }
    case 'research_macro_assumption': {
      const macro = action.assumption === 'gdp_bau_2047' ? await gdpFactorsService.researchGdpBau2047() : await gdpFactorsService.researchGdpPerCapita2047();
      return { action, applied: true, warnings: [], macro };
    }
    case 'set_macro_assumption': {
      const macro = gdpFactorsService.updateMacroSettings(
        {
          gdpToday: action.gdpToday,
          gdpProjection2047: action.gdpProjection2047,
          gdpBau2047: action.gdpBau2047,
          gdpPerCapita2047: action.gdpPerCapita2047,
        },
        changedBy
      );
      return { action, applied: true, warnings: [], macro };
    }
    case 'set_population_mapping': {
      const resolvedMn = resolveEligiblePopulationMn(action.method);
      const patch: gdpFactorsService.IndicatorPatch = {
        populationMappingMethod: action.method,
        populationMappingSource: action.source ?? null,
      };
      if (action.segmentDescription !== undefined) patch.populationSegment = action.segmentDescription;
      if (resolvedMn !== null) patch.eligiblePopulation = { value: resolvedMn, sourceName: action.source ?? 'Population model', sourceUrl: null, rationale: `Resolved via population mapping method "${action.method}".` };
      const indicator = gdpFactorsService.updateIndicator(action.indicatorId, patch, changedBy);
      return { action, applied: true, warnings: resolvedMn === null ? [{ code: 'population_mapping_unresolved', message: `Could not resolve population for method "${action.method}" — check the age-band/group name.` }] : [], indicator };
    }
    case 'set_monetization_assumption': {
      const patch: gdpFactorsService.IndicatorPatch = {
        productivityOutputFactor: action.productivityOutputFactor,
        participationFactorOverride: action.participationFactorOverride,
        realizationRateOverride: action.realizationRateOverride,
        employmentRateOverride: action.employmentRateOverride,
        attributionRateOverride: action.attributionRateOverride,
        overlapHaircutOverride: action.overlapHaircutOverride,
        programCostHaircutOverride: action.programCostHaircutOverride,
        annualWorkforceDropoffOverride: action.annualWorkforceDropoffOverride,
        discountRateOverride: action.discountRateOverride,
        careerDurationYears: action.careerDurationYears,
        benefitLagYears: action.benefitLagYears,
      };
      const indicator = gdpFactorsService.updateIndicator(action.indicatorId, patch, changedBy);
      return { action, applied: true, warnings: indicator.warnings, indicator };
    }
    case 'calculate_indicator': {
      const indicator = gdpFactorsService.updateIndicator(action.indicatorId, {}, changedBy);
      return { action, applied: true, warnings: indicator.warnings, indicator };
    }
    case 'calculate_factor':
    case 'calculate_issue_area': {
      // Recalculation is implicit — every read already reflects the deterministic engine's current output; nothing to mutate.
      return { action, applied: true, warnings: [] };
    }
    case 'explain_indicator': {
      const row = gdpFactorsService.getIndicatorRow(action.indicatorId)!;
      const factorRow = gdpFactorsService.getFactorRow(row.factor_id)!;
      await gdpFactorsService.generateNarrative(domain, factorRow.name);
      return { action, applied: true, warnings: [] };
    }
    case 'explain_factor': {
      const factorRow = gdpFactorsService.getFactorRow(action.factorId)!;
      await gdpFactorsService.generateNarrative(domain, factorRow.name);
      return { action, applied: true, warnings: [] };
    }
    case 'finalize_indicator': {
      const row = gdpFactorsService.getIndicatorRow(action.indicatorId)!;
      const factorRow = gdpFactorsService.getFactorRow(row.factor_id)!;
      const result = await gdpFactorsService.finalizeIndicators(factorRow.domain, [action.indicatorId]);
      const failed = result.failed.find((f) => f.id === action.indicatorId);
      return { action, applied: !failed, error: failed?.error, warnings: [] };
    }
    case 'audit_factor':
    case 'audit_issue_area': {
      // Handled by auditService at the route/orchestrator level, not a mutation.
      return { action, applied: true, warnings: [] };
    }
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

export async function applyBatch(domain: Domain, actions: GdpAgentAction[], changedBy: string): Promise<ActionOutcome[]> {
  const { valid, perAction } = validateBatch(domain, actions);
  if (!valid) {
    return perAction.map(({ action, errors, warnings }) => ({ action, applied: false, fieldErrors: errors, warnings, error: errors.map((e) => e.message).join('; ') || undefined }));
  }

  const outcomes: ActionOutcome[] = [];
  for (const action of actions) {
    try {
      outcomes.push(await applyOne(domain, action, changedBy));
    } catch (err) {
      outcomes.push({ action, applied: false, warnings: [], error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }
  return outcomes;
}
