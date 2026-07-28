import { z } from 'zod';

// Typed schema per agent action — an LLM never writes an arbitrary database
// field; every mutation the chat can make goes through one of these fixed
// shapes, validated here before modelMutationService touches the database.

const directionality = z.enum(['higher_is_better', 'lower_is_better']);

export const createFactorAction = z.object({ type: z.literal('create_factor'), name: z.string().min(1), rationale: z.string().optional() });
export const renameFactorAction = z.object({ type: z.literal('rename_factor'), factorId: z.number(), name: z.string().min(1) });
export const updateFactorRationaleAction = z.object({ type: z.literal('update_factor_rationale'), factorId: z.number(), rationale: z.string() });
export const expandFactorRationaleAction = z.object({ type: z.literal('expand_factor_rationale'), factorId: z.number() });
export const deleteFactorAction = z.object({ type: z.literal('delete_factor'), factorId: z.number() });

export const createIndicatorAction = z.object({
  type: z.literal('create_indicator'),
  factorId: z.number(),
  name: z.string().min(1),
  unit: z.string().min(1),
  directionality: directionality.optional(),
});

export const updateIndicatorFieldAction = z.object({
  type: z.literal('update_indicator_field'),
  indicatorId: z.number(),
  name: z.string().optional(),
  directionality: directionality.optional(),
  current: z.number().optional(),
  expected: z.number().optional(),
  potential: z.number().optional(),
  benchmarkCountry: z.string().optional(),
  eligiblePopulationMn: z.number().optional(),
  targetPopulationDescription: z.string().optional(),
  careerDurationYears: z.number().optional(),
  benefitLagYears: z.number().optional(),
  productivityOutputFactor: z.number().optional(),
});

export const deleteIndicatorAction = z.object({ type: z.literal('delete_indicator'), indicatorId: z.number() });

export const researchIndicatorCurrentStateAction = z.object({ type: z.literal('research_indicator_current_state'), indicatorId: z.number() });
export const researchIndicatorBenchmarkAction = z.object({ type: z.literal('research_indicator_benchmark'), indicatorId: z.number() });
export const researchMacroAssumptionAction = z.object({
  type: z.literal('research_macro_assumption'),
  assumption: z.enum(['gdp_per_capita_2047', 'gdp_bau_2047']),
});
export const setMacroAssumptionAction = z.object({
  type: z.literal('set_macro_assumption'),
  gdpToday: z.number().positive().optional(),
  gdpProjection2047: z.number().positive().optional(),
  gdpBau2047: z.number().positive().optional(),
  gdpPerCapita2047: z.number().positive().optional(),
});

export const setPopulationMappingAction = z.object({
  type: z.literal('set_population_mapping'),
  indicatorId: z.number(),
  method: z.string().min(1),
  source: z.string().optional(),
  segmentDescription: z.string().optional(),
});

export const setMonetizationAssumptionAction = z.object({
  type: z.literal('set_monetization_assumption'),
  indicatorId: z.number(),
  productivityOutputFactor: z.number().optional(),
  participationFactorOverride: z.number().nullable().optional(),
  realizationRateOverride: z.number().nullable().optional(),
  employmentRateOverride: z.number().nullable().optional(),
  attributionRateOverride: z.number().nullable().optional(),
  overlapHaircutOverride: z.number().nullable().optional(),
  programCostHaircutOverride: z.number().nullable().optional(),
  annualWorkforceDropoffOverride: z.number().nullable().optional(),
  discountRateOverride: z.number().nullable().optional(),
  careerDurationYears: z.number().positive().optional(),
  benefitLagYears: z.number().min(0).optional(),
});

export const calculateIndicatorAction = z.object({ type: z.literal('calculate_indicator'), indicatorId: z.number() });
export const calculateFactorAction = z.object({ type: z.literal('calculate_factor'), factorId: z.number() });
export const calculateIssueAreaAction = z.object({ type: z.literal('calculate_issue_area') });
export const explainIndicatorAction = z.object({ type: z.literal('explain_indicator'), indicatorId: z.number() });
export const explainFactorAction = z.object({ type: z.literal('explain_factor'), factorId: z.number() });
export const auditFactorAction = z.object({ type: z.literal('audit_factor'), factorId: z.number() });
export const auditIssueAreaAction = z.object({ type: z.literal('audit_issue_area') });
export const finalizeIndicatorAction = z.object({ type: z.literal('finalize_indicator'), indicatorId: z.number() });

export const gdpAgentActionSchema = z.discriminatedUnion('type', [
  createFactorAction,
  renameFactorAction,
  updateFactorRationaleAction,
  expandFactorRationaleAction,
  deleteFactorAction,
  createIndicatorAction,
  updateIndicatorFieldAction,
  deleteIndicatorAction,
  researchIndicatorCurrentStateAction,
  researchIndicatorBenchmarkAction,
  researchMacroAssumptionAction,
  setMacroAssumptionAction,
  setPopulationMappingAction,
  setMonetizationAssumptionAction,
  calculateIndicatorAction,
  calculateFactorAction,
  calculateIssueAreaAction,
  explainIndicatorAction,
  explainFactorAction,
  auditFactorAction,
  auditIssueAreaAction,
  finalizeIndicatorAction,
]);

export type GdpAgentAction = z.infer<typeof gdpAgentActionSchema>;
export type GdpAgentActionType = GdpAgentAction['type'];

export const GDP_AGENT_ACTION_TYPES: GdpAgentActionType[] = gdpAgentActionSchema.options.map((o) => o.shape.type.value);
