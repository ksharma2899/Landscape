export type Domain =
  | 'Health and nutrition'
  | 'Education and skills'
  | 'Gender equity'
  | 'Economic security and livelihoods'
  | 'Basic services, housing, and connectivity'
  | 'Demography and social inclusion';

/**
 * Geography scope labels as defined in the reference brief
 * (docs/india_district_dashboard_claude_brief.md):
 * D = direct district estimate, RD = rural-district only,
 * S = state/UT-level only, C11 = Census 2011 baseline, P = admin/programme proxy.
 */
export type GeographyScope = 'D' | 'RD' | 'S' | 'C11' | 'P';

export type ResolvedScope = 'district' | 'rural_district' | 'state_only';

export type SourceType = 'survey' | 'assessment' | 'census' | 'administrative' | 'aggregator';

export interface Indicator {
  indicatorId: string;
  indicatorName: string;
  domain: Domain;
  geographyScope: GeographyScope;
  resolvedScope: ResolvedScope;
  unit: string;
  sourceKey: string;
  sourceType: SourceType;
  description?: string;
}

export interface Observation {
  indicatorId: string;
  districtLgdCode: string | null;
  sourceDistrictName: string | null;
  sourceDistrictCode: string | null;
  stateLgdCode: string;
  value: number;
  unit: string;
  numerator: number | null;
  denominator: number | null;
  referencePeriod: string;
  sourceName: string;
  sourceUrl: string;
  sourceType: SourceType;
  geographyScope: GeographyScope;
  ruralUrbanScope: 'rural' | 'urban' | 'both' | 'na';
  boundaryVersion: string;
  standardErrorOrCi: string | null;
  reportingCompleteness: number | null;
  lastUpdated: string;
  isPlaceholder: boolean;
}

export interface District {
  districtLgdCode: string;
  districtName: string;
  stateLgdCode: string;
  stateName: string;
  /** Census 2011 total population, for computing "people impacted" style KPIs. Null where not resolvable. */
  populationTotal: number | null;
  /** Census 2011 population age 0-6 — the closest available proxy for "children under 5." Null where not resolvable. */
  population0To6: number | null;
}

export interface StateEntity {
  stateLgdCode: string;
  stateName: string;
}

export interface CoverageInfo {
  indicatorId: string;
  scope: ResolvedScope;
  districtsWithData: number;
  districtsTotal: number;
  coveragePct: number | null;
}
