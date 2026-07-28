import type { Domain } from './indicator';

export interface GovernmentTarget {
  label: string;
  targetValue: number | null;
  targetYear: string | null;
  sourceNote: string;
}

export interface GdpIssueAreaReference {
  governmentTargets: GovernmentTarget[];
  /** Non-empty only while governmentTargets is still awaiting manual curation. */
  needsCurationNote: string | null;
}

export interface GdpMacroReference {
  gdp2025UsdBn: number | null;
  bau2047UsdBn: number | null;
  viksitBharatTarget2047UsdBn: number | null;
  needsCurationNote: string | null;
}

export interface GdpReference {
  macro: GdpMacroReference;
  issueAreas: Record<Domain, GdpIssueAreaReference>;
}

export interface GdpChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

// --- Bottom-up factor model (Issue Area -> Upswing Factor -> Indicators ->
// benchmarked values -> monetized contribution) ---

export type ProvenanceStatus = 'ai_suggested' | 'ai_researched' | 'user_edited' | 'user_entered';

export interface ProvenanceValue {
  value: number | null;
  sourceName: string | null;
  sourceUrl: string | null;
  /** 1-2 sentences of concrete reasoning/quote from the source (AI-researched/suggested values), or the consultant's own note. */
  rationale: string | null;
  retrievedAt: string | null;
  status: ProvenanceStatus;
}

export interface BenchmarkValue extends ProvenanceValue {
  /** Only meaningful on the "potential" (aspirational international) column. */
  benchmarkCountry?: string | null;
}

export type IndicatorDirectionality = 'higher_is_better' | 'lower_is_better';

/** A deterministic-engine-produced flag — never silently corrects a consultant value, just surfaces it. */
export interface CalcWarning {
  code: string;
  message: string;
}

/** The full evidence record a researched value must retain — not just a URL and a generated summary. */
export interface ResearchEvidence {
  id: number;
  entityType: 'indicator' | 'factor' | 'macro';
  entityId: number;
  fieldName: string;
  sourceTitle: string | null;
  publisher: string | null;
  url: string | null;
  publicationPeriod: string | null;
  accessedAt: string | null;
  geography: string | null;
  extractedValue: number | null;
  extractedUnit: string | null;
  excerptLocation: string | null;
  excerpt: string | null;
  researchProvider: string | null;
  confidence: string | null;
  researchedAt: string;
}

/** One entry in a field's edit history — satisfies "preserve the previous value and evidence" and feeds the audit output. */
export interface FieldHistoryEntry {
  id: number;
  entityType: 'indicator' | 'factor' | 'macro';
  entityId: number;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  oldStatus: ProvenanceStatus | null;
  newStatus: ProvenanceStatus | null;
  changedBy: string;
  providerModel: string | null;
  actionType: string | null;
  createdAt: string;
}

export interface GdpIndicator {
  id: number;
  factorId: number;
  name: string;
  unit: string;
  aiSourced: boolean;
  finalized: boolean;
  displayOrder: number;
  directionality: IndicatorDirectionality;
  current: BenchmarkValue;
  expected: BenchmarkValue;
  potential: BenchmarkValue;
  /** Free-text description of the population segment (e.g. "Age 20-44 in 2047") — resolved by the deterministic population model, not by an LLM. */
  populationSegment: string | null;
  populationMappingMethod: string | null;
  populationMappingSource: string | null;
  /** Consultant's free-text description of who's impacted (e.g. "children aged 6 to 11") — legacy free-text alongside the structured populationSegment. */
  targetPopulationDescription: string | null;
  /** Millions of people (spec-mandated unit) — resolved by the population model or entered/researched directly. */
  eligiblePopulation: ProvenanceValue;
  /** Share of GDP-per-capita attributable to this indicator's output per worker (e.g. 0.09 for a 9% wage/productivity premium). */
  productivityOutputFactor: number;
  /** Null means "use the macro default" — 1.0 for pathways whose eligible population is already labor-force-scoped (e.g. female LFP). */
  participationFactorOverride: number | null;
  realizationRateOverride: number | null;
  employmentRateOverride: number | null;
  attributionRateOverride: number | null;
  overlapHaircutOverride: number | null;
  programCostHaircutOverride: number | null;
  annualWorkforceDropoffOverride: number | null;
  discountRateOverride: number | null;
  /** Plain consultant-set assumption (not researched), years — default 40. */
  careerDurationYears: number;
  /** Stored/displayed only — verified against the reference workbook that it is NOT applied as a PV discount. */
  benefitLagYears: number;
  /** Server-computed net annual GDP impact, in USD Bn. Null (not 0) when required inputs are missing/invalid. */
  monetizedValue: number | null;
  monetizedValueOverride: number | null;
  monetizedValueIsOverridden: boolean;
  /** Server-computed lifetime present value, in USD Bn — a separate output from monetizedValue, never summed into it. */
  lifetimePresentValue: number | null;
  warnings: CalcWarning[];
}

export interface GdpFactor {
  id: number;
  domain: Domain;
  name: string;
  rationale: string | null;
  aiSourced: boolean;
  displayOrder: number;
  indicators: GdpIndicator[];
}

export interface GdpMacroSettings {
  gdpToday: ProvenanceValue;
  /** Aspirational/policy target (e.g. Viksit Bharat $30,000Bn) — NOT the same as the BAU baseline used for growth-gap and per-capita calculations. */
  gdpProjection2047: ProvenanceValue;
  /** Current GDP compounded forward at nominalGdpCagrAssumption — the counterfactual baseline the upswing factors are measured against. */
  gdpBau2047: ProvenanceValue;
  nominalGdpCagrAssumption: number;
  /** USD per person, BAU-based (not aspirational) — shared across every indicator's monetization formula. */
  gdpPerCapita2047: ProvenanceValue;
  targetYear: number;
  // Global monetization defaults (per the reference workbook's "03 Monetization" sheet) — used whenever an indicator's own override is null.
  participationFactorDefault: number;
  employmentRateDefault: number;
  annualWorkforceDropoffDefault: number;
  overlapHaircutDefault: number;
  attributionRateDefault: number;
  realizationRateDefault: number;
  discountRateDefault: number;
  programCostHaircutDefault: number;
}

export interface GdpFactorSuggestion {
  name: string;
  rationale: string;
}

export interface GdpIndicatorSuggestion {
  name: string;
  unit: string;
  rationale?: string;
}
