import type { District, Indicator, Observation, StateEntity } from '@landscape/shared';

/** Raw sqlite rows come back snake_case; the API always serves camelCase. */

export function mapState(row: any): StateEntity {
  return { stateLgdCode: row.state_lgd_code, stateName: row.state_name };
}

export function mapDistrict(row: any): District {
  return {
    districtLgdCode: row.district_lgd_code,
    districtName: row.district_name,
    stateLgdCode: row.state_lgd_code,
    stateName: row.state_name,
    populationTotal: row.population_total ?? null,
    population0To6: row.population_0_6 ?? null,
  };
}

export function mapIndicator(row: any): Indicator {
  return {
    indicatorId: row.indicator_id,
    indicatorName: row.indicator_name,
    domain: row.domain,
    geographyScope: row.geography_scope,
    resolvedScope: row.resolved_scope,
    unit: row.unit,
    sourceKey: row.source_key,
    sourceType: row.source_type,
    description: row.description ?? undefined,
  };
}

export function mapObservation(row: any): Observation {
  return {
    indicatorId: row.indicator_id,
    districtLgdCode: row.district_lgd_code,
    sourceDistrictName: row.source_district_name,
    sourceDistrictCode: row.source_district_code,
    stateLgdCode: row.state_lgd_code,
    value: row.value,
    unit: row.unit,
    numerator: row.numerator,
    denominator: row.denominator,
    referencePeriod: row.reference_period,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    sourceType: row.source_type,
    geographyScope: row.geography_scope,
    ruralUrbanScope: row.rural_urban_scope,
    boundaryVersion: row.boundary_version,
    standardErrorOrCi: row.standard_error_or_ci,
    reportingCompleteness: row.reporting_completeness,
    lastUpdated: row.last_updated,
    isPlaceholder: !!row.is_placeholder,
  };
}
