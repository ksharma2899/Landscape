import type { Domain, GeographyScope, ResolvedScope, SourceType } from '@landscape/shared';
import { SEED_STATES, getSeedDistricts } from './lgdDistricts.js';
import {
  loadExcelSource,
  normalizeName,
  type CensusDistrictRow,
  type NfhsKeyRow,
  type NfhsMarriageRow,
  type NfhsChangeRow,
} from './excelSource.js';

export interface IndicatorMeta {
  indicatorId: string;
  indicatorName: string;
  domain: Domain;
  geographyScope: GeographyScope;
  unit: string;
  sourceKey: string;
  sourceType: SourceType;
  referencePeriod: string;
  min: number;
  max: number;
  decimals: number;
  description?: string;
}

const HEALTH: Domain = 'Health and nutrition';
const EDU: Domain = 'Education and skills';
const GENDER: Domain = 'Gender equity';
const ECON: Domain = 'Economic security and livelihoods';
const BASIC: Domain = 'Basic services, housing, and connectivity';
const DEMOG: Domain = 'Demography and social inclusion';

export const INDICATORS: IndicatorMeta[] = [
  // --- Health and nutrition (NFHS-5, D) — real data ---
  { indicatorId: 'stunting', indicatorName: 'Child stunting (under-5)', domain: HEALTH, geographyScope: 'D', unit: '% children under 5', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 15, max: 47, decimals: 1, description: 'Headline nutrition outcome measure; survey year and uncertainty should be shown alongside.' },
  { indicatorId: 'wasting', indicatorName: 'Child wasting (under-5)', domain: HEALTH, geographyScope: 'D', unit: '% children under 5', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 5, max: 25, decimals: 1 },
  { indicatorId: 'child_anaemia', indicatorName: 'Anaemia, children 6-59 months', domain: HEALTH, geographyScope: 'D', unit: '% children 6-59 months', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 30, max: 72, decimals: 1 },
  { indicatorId: 'women_anaemia', indicatorName: 'Anaemia, women 15-49', domain: HEALTH, geographyScope: 'D', unit: '% women 15-49', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 25, max: 70, decimals: 1 },
  { indicatorId: 'anc4', indicatorName: '4+ ANC visits', domain: HEALTH, geographyScope: 'D', unit: '% of pregnant women', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 25, max: 85, decimals: 1, description: 'Use NFHS for population coverage; HMIS for current service reporting.' },
  { indicatorId: 'institutional_delivery', indicatorName: 'Institutional delivery', domain: HEALTH, geographyScope: 'D', unit: '% of births', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 55, max: 99, decimals: 1 },
  { indicatorId: 'full_immunisation', indicatorName: 'Full immunisation', domain: HEALTH, geographyScope: 'D', unit: '% children 12-23 months', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 45, max: 95, decimals: 1 },
  { indicatorId: 'modern_contraceptive', indicatorName: 'Modern contraceptive prevalence', domain: HEALTH, geographyScope: 'D', unit: '% currently married women 15-49', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 20, max: 70, decimals: 1 },

  // --- Education and skills ---
  { indicatorId: 'grade3_language', indicatorName: 'Grade 3 language competency', domain: EDU, geographyScope: 'D', unit: '% students at grade level', sourceKey: 'parakh', sourceType: 'assessment', referencePeriod: '2024', min: 20, max: 75, decimals: 0 },
  { indicatorId: 'grade3_maths', indicatorName: 'Grade 3 mathematics competency', domain: EDU, geographyScope: 'D', unit: '% students at grade level', sourceKey: 'parakh', sourceType: 'assessment', referencePeriod: '2024', min: 18, max: 70, decimals: 0 },
  { indicatorId: 'aser_reading', indicatorName: 'ASER: Grade 3-5 reading Grade 2 text', domain: EDU, geographyScope: 'RD', unit: '% rural children Grade 3-5', sourceKey: 'aser', sourceType: 'assessment', referencePeriod: '2024', min: 30, max: 78, decimals: 0, description: 'Rural household assessment including out-of-school children; not directly comparable to PARAKH.' },
  { indicatorId: 'aser_arithmetic', indicatorName: 'ASER: Grade 3-5 subtraction', domain: EDU, geographyScope: 'RD', unit: '% rural children Grade 3-5', sourceKey: 'aser', sourceType: 'assessment', referencePeriod: '2024', min: 18, max: 60, decimals: 0 },
  { indicatorId: 'secondary_enrollment', indicatorName: 'Secondary enrollment (GER)', domain: EDU, geographyScope: 'D', unit: 'GER %', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 55, max: 105, decimals: 1 },
  { indicatorId: 'transition_rate', indicatorName: 'Secondary transition rate', domain: EDU, geographyScope: 'D', unit: '%', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 60, max: 98, decimals: 1 },
  { indicatorId: 'dropout_rate', indicatorName: 'Secondary dropout rate', domain: EDU, geographyScope: 'D', unit: '%', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 2, max: 25, decimals: 1 },
  { indicatorId: 'ptr', indicatorName: 'Pupil-teacher ratio', domain: EDU, geographyScope: 'D', unit: 'students per teacher', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 15, max: 45, decimals: 0 },
  { indicatorId: 'girls_toilets', indicatorName: 'Functional girls toilets', domain: EDU, geographyScope: 'D', unit: '% of schools', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 55, max: 99, decimals: 1 },
  { indicatorId: 'school_internet', indicatorName: 'Schools with internet access', domain: EDU, geographyScope: 'D', unit: '% of schools', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 10, max: 80, decimals: 1 },

  // --- Gender equity ---
  { indicatorId: 'child_marriage', indicatorName: 'Child marriage (women 20-24 married before 18)', domain: GENDER, geographyScope: 'D', unit: '% women 20-24', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 5, max: 45, decimals: 1 },
  { indicatorId: 'adolescent_pregnancy', indicatorName: 'Adolescent pregnancy (women 15-19)', domain: GENDER, geographyScope: 'D', unit: '% women 15-19', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 2, max: 20, decimals: 1 },
  { indicatorId: 'girls_transition', indicatorName: 'Girls secondary transition', domain: GENDER, geographyScope: 'D', unit: '%', sourceKey: 'udise', sourceType: 'administrative', referencePeriod: '2023-24', min: 55, max: 98, decimals: 1 },
  { indicatorId: 'mgnrega_women_share', indicatorName: "Women's share of MGNREGA person-days", domain: GENDER, geographyScope: 'D', unit: '% of person-days', sourceKey: 'mgnrega', sourceType: 'administrative', referencePeriod: '2023-24', min: 30, max: 65, decimals: 1, description: 'Programme participation, not overall female employment.' },
  { indicatorId: 'shg_coverage', indicatorName: 'SHG household coverage', domain: GENDER, geographyScope: 'RD', unit: '% rural households mobilised', sourceKey: 'day_nrlm', sourceType: 'administrative', referencePeriod: '2023-24', min: 15, max: 75, decimals: 1 },
  { indicatorId: 'female_deposit_share', indicatorName: 'Female share of bank deposits', domain: GENDER, geographyScope: 'D', unit: '% of deposit accounts', sourceKey: 'rbi_dbie', sourceType: 'administrative', referencePeriod: '2023-24', min: 20, max: 48, decimals: 1 },
  { indicatorId: 'female_lfpr', indicatorName: 'Female labour force participation rate', domain: GENDER, geographyScope: 'S', unit: '% women 15-64', sourceKey: 'plfs', sourceType: 'survey', referencePeriod: '2023-24', min: 20, max: 45, decimals: 1, description: 'No current nationally representative official district LFPR series exists; state-level only.' },

  // --- Economic security and livelihoods ---
  { indicatorId: 'percapita_ddp', indicatorName: 'Per-capita District Domestic Product', domain: ECON, geographyScope: 'D', unit: 'INR / year', sourceKey: 'state_des', sourceType: 'administrative', referencePeriod: '2022-23', min: 60000, max: 350000, decimals: 0, description: 'Closest district-wide proxy for average income; measures production, not household disposable income.' },
  { indicatorId: 'mpi_headcount', indicatorName: 'MPI headcount ratio', domain: ECON, geographyScope: 'D', unit: '% of population', sourceKey: 'niti_mpi', sourceType: 'survey', referencePeriod: '2023', min: 2, max: 55, decimals: 1 },
  { indicatorId: 'mpi_intensity', indicatorName: 'MPI intensity of deprivation', domain: ECON, geographyScope: 'D', unit: 'average deprivation share', sourceKey: 'niti_mpi', sourceType: 'survey', referencePeriod: '2023', min: 35, max: 55, decimals: 1 },
  { indicatorId: 'mgnrega_avg_days', indicatorName: 'MGNREGA average days worked', domain: ECON, geographyScope: 'D', unit: 'days / household', sourceKey: 'mgnrega', sourceType: 'administrative', referencePeriod: '2023-24', min: 30, max: 90, decimals: 0 },
  { indicatorId: 'deposits_percapita', indicatorName: 'Bank deposits per capita', domain: ECON, geographyScope: 'D', unit: 'INR', sourceKey: 'rbi_dbie', sourceType: 'administrative', referencePeriod: '2023-24', min: 15000, max: 200000, decimals: 0 },
  { indicatorId: 'credit_deposit_ratio', indicatorName: 'Credit-deposit ratio', domain: ECON, geographyScope: 'D', unit: 'ratio %', sourceKey: 'rbi_dbie', sourceType: 'administrative', referencePeriod: '2023-24', min: 25, max: 110, decimals: 1 },
  { indicatorId: 'msme_density', indicatorName: 'Registered MSMEs per working-age population', domain: ECON, geographyScope: 'D', unit: 'per 1,000 working-age', sourceKey: 'ndap', sourceType: 'aggregator', referencePeriod: '2023-24', min: 2, max: 40, decimals: 1, description: 'Registration does not cover the entire informal economy.' },

  // --- Basic services, housing, and connectivity ---
  { indicatorId: 'improved_sanitation', indicatorName: 'Improved sanitation access', domain: BASIC, geographyScope: 'D', unit: '% households', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 55, max: 99, decimals: 1 },
  { indicatorId: 'clean_cooking_fuel', indicatorName: 'Clean cooking fuel access', domain: BASIC, geographyScope: 'D', unit: '% households', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 35, max: 98, decimals: 1 },
  { indicatorId: 'rural_tap_water', indicatorName: 'Rural tap water connections', domain: BASIC, geographyScope: 'RD', unit: '% rural households', sourceKey: 'jjm', sourceType: 'administrative', referencePeriod: '2024', min: 20, max: 99, decimals: 1, description: 'Connection coverage is not the same as regular, safe water availability.' },
  { indicatorId: 'electricity_access', indicatorName: 'Household electricity access', domain: BASIC, geographyScope: 'D', unit: '% households', sourceKey: 'nfhs5', sourceType: 'survey', referencePeriod: '2019-21', min: 75, max: 100, decimals: 1 },
  { indicatorId: 'pmayg_completion', indicatorName: 'PMAY-G completion rate', domain: BASIC, geographyScope: 'RD', unit: '% of sanctioned houses', sourceKey: 'pmayg', sourceType: 'administrative', referencePeriod: '2023-24', min: 45, max: 98, decimals: 1 },
  { indicatorId: 'rural_connectivity', indicatorName: 'Rural all-weather road connectivity', domain: BASIC, geographyScope: 'RD', unit: '% villages connected', sourceKey: 'mission_antyodaya', sourceType: 'administrative', referencePeriod: '2023-24', min: 55, max: 99, decimals: 1 },

  // --- Demography and social inclusion (Census 2011, real) ---
  { indicatorId: 'population_density', indicatorName: 'Population density', domain: DEMOG, geographyScope: 'C11', unit: 'persons / sq. km', sourceKey: 'census', sourceType: 'census', referencePeriod: '2011', min: 80, max: 1200, decimals: 0, description: 'Census 2011 structural baseline; use only with a transparent projection method for current estimates.' },
  { indicatorId: 'female_literacy', indicatorName: 'Female literacy rate', domain: DEMOG, geographyScope: 'C11', unit: '% women 7+', sourceKey: 'census', sourceType: 'census', referencePeriod: '2011', min: 45, max: 92, decimals: 1 },
  { indicatorId: 'scst_population_share', indicatorName: 'SC/ST population share', domain: DEMOG, geographyScope: 'D', unit: '% of population', sourceKey: 'census', sourceType: 'census', referencePeriod: '2011', min: 5, max: 65, decimals: 1 },
  { indicatorId: 'disability_prevalence', indicatorName: 'Persons with disabilities', domain: DEMOG, geographyScope: 'D', unit: '% of population', sourceKey: 'census', sourceType: 'census', referencePeriod: '2011', min: 1, max: 4, decimals: 2 },
  { indicatorId: 'out_migration', indicatorName: 'Out-migration rate', domain: DEMOG, geographyScope: 'C11', unit: '% of population', sourceKey: 'census', sourceType: 'census', referencePeriod: '2011', min: 2, max: 25, decimals: 1, description: 'Useful for typologies but dated for current migration flows.' },
];

/** Indicators backed by real data from the Excel workbook (see excelSource.ts). Everything else stays synthetic/seeded. */
const REAL_DATA_INDICATOR_IDS = new Set([
  'stunting', 'wasting', 'child_anaemia', 'women_anaemia', 'anc4', 'institutional_delivery',
  'full_immunisation', 'modern_contraceptive', 'improved_sanitation', 'clean_cooking_fuel', 'electricity_access',
  'mpi_headcount', 'mpi_intensity', 'child_marriage', 'adolescent_pregnancy',
  'female_literacy', 'scst_population_share', 'aser_reading', 'aser_arithmetic',
]);

const NFHS4_REFERENCE_PERIOD = '2015-16';

/** Indicators the `NFHS4_5_Change_Selected` sheet covers, and which of its
 * change columns to subtract from the NFHS-5 value to recover a real NFHS-4
 * data point (see excelSource.ts's NfhsChangeRow). Everything else has no
 * matching column in the sheet and correctly stays single-period. */
type NfhsChangeNumericField = Exclude<keyof NfhsChangeRow, 'sourceUrl'>;

const NFHS4_COMPARISON_FIELD: Record<string, NfhsChangeNumericField> = {
  women_anaemia: 'womenAnaemiaChange',
  full_immunisation: 'fullImmunisationChange',
  child_anaemia: 'childAnaemiaChange',
  stunting: 'stuntingChange',
  wasting: 'wastingChange',
  clean_cooking_fuel: 'cleanCookingFuelChange',
  institutional_delivery: 'institutionalDeliveryChange',
  anc4: 'anc4Change',
  improved_sanitation: 'improvedSanitationChange',
  electricity_access: 'electricityAccessChange',
};

export function resolveScope(scope: GeographyScope): ResolvedScope {
  if (scope === 'S') return 'state_only';
  if (scope === 'RD') return 'rural_district';
  return 'district';
}

/** Deterministic string hash -> [0,1), so seeded placeholder data is reproducible across re-seeds. */
function seedFraction(key: string): number {
  let h = 7;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return h / 99991;
}

export interface GeneratedObservation {
  indicatorId: string;
  districtLgdCode: string | null;
  sourceDistrictName: string | null;
  sourceDistrictCode: string | null;
  stateLgdCode: string;
  value: number;
  unit: string;
  numerator: null;
  denominator: null;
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
  isPlaceholder: 0 | 1;
}

type SourceRegistry = Record<string, { name: string; url: string }>;

/** Looks up a district's real value for an indicator, by census code for
 * most sheets and by normalized name for ASER (which has no code column). */
function getRealValue(
  indicatorId: string,
  censusRow: CensusDistrictRow | undefined,
  keyRow: NfhsKeyRow | undefined,
  marriageRow: NfhsMarriageRow | undefined,
  aserByName: Map<string, { readingPct: number | null; subtractionPct: number | null }>,
  districtName: string
): number | null {
  switch (indicatorId) {
    case 'stunting': return keyRow?.stuntedPct ?? null;
    case 'wasting': return keyRow?.wastedPct ?? null;
    case 'child_anaemia': return keyRow?.childAnaemiaPct ?? null;
    case 'women_anaemia': return keyRow?.womenAnaemiaPct ?? null;
    case 'anc4': return keyRow?.anc4Pct ?? null;
    case 'institutional_delivery': return keyRow?.institutionalBirthsPct ?? null;
    case 'full_immunisation': return keyRow?.fullyVaccinatedPct ?? null;
    case 'modern_contraceptive': return keyRow?.modernContraceptivePct ?? null;
    case 'improved_sanitation': return keyRow?.improvedSanitationPct ?? null;
    case 'clean_cooking_fuel': return keyRow?.cleanCookingFuelPct ?? null;
    case 'electricity_access': return keyRow?.electricityPct ?? null;
    case 'mpi_headcount': return keyRow?.mpiHeadcountPct ?? null;
    case 'mpi_intensity': return keyRow?.mpiIntensityPct ?? null;
    case 'child_marriage': return marriageRow?.childMarriagePct ?? null;
    case 'adolescent_pregnancy': return marriageRow?.adolescentPregnancyPct ?? null;
    case 'female_literacy': return censusRow?.femaleLiteracyPct ?? null;
    case 'scst_population_share': return censusRow?.scstSharePct ?? null;
    case 'aser_reading': return aserByName.get(normalizeName(districtName))?.readingPct ?? null;
    case 'aser_arithmetic': return aserByName.get(normalizeName(districtName))?.subtractionPct ?? null;
    default: return null;
  }
}

export function generateObservations(sources: SourceRegistry): GeneratedObservation[] {
  const rows: GeneratedObservation[] = [];
  const seedDistricts = getSeedDistricts();
  const { census, nfhsKey, nfhsMarriage, nfhsChange, aser } = loadExcelSource();

  // ASER has no census code column — join by normalized "state|district" name.
  const aserByStateDistrict = new Map<string, Map<string, { readingPct: number | null; subtractionPct: number | null }>>();
  for (const a of aser) {
    const stateKey = normalizeName(a.stateName);
    const m = aserByStateDistrict.get(stateKey) ?? (aserByStateDistrict.set(stateKey, new Map()), aserByStateDistrict.get(stateKey)!);
    m.set(normalizeName(a.districtName), { readingPct: a.readingPct, subtractionPct: a.subtractionPct });
  }

  for (const meta of INDICATORS) {
    const src = sources[meta.sourceKey];
    const isRealIndicator = REAL_DATA_INDICATOR_IDS.has(meta.indicatorId);
    const ruralUrbanScope: GeneratedObservation['ruralUrbanScope'] =
      meta.geographyScope === 'RD' ? 'rural' : 'both';

    const valueFor = (key: string) => {
      const frac = seedFraction(meta.indicatorId + '::' + key);
      const raw = meta.min + frac * (meta.max - meta.min);
      const factor = Math.pow(10, meta.decimals);
      return Math.round(raw * factor) / factor;
    };
    const round = (v: number) => {
      const factor = Math.pow(10, meta.decimals);
      return Math.round(v * factor) / factor;
    };

    for (const state of SEED_STATES) {
      const districts = seedDistricts[state.abbr] ?? [];
      const aserByName = aserByStateDistrict.get(normalizeName(state.name)) ?? new Map();

      // Resolve district values first (real where available, else seeded),
      // so the state aggregate below can average the real ones directly
      // instead of re-deriving a separate synthetic state figure.
      const districtResults: { code: string; name: string; value: number; isPlaceholder: 0 | 1 }[] = [];
      if (meta.geographyScope !== 'S') {
        for (const d of districts) {
          let value: number | null = null;
          let placeholder: 0 | 1 = 1;
          if (isRealIndicator) {
            const censusKey = `${state.abbr}:${d.censusDistrictCode}`;
            const nameKey = `${state.abbr}:${normalizeName(d.name)}`;
            const real = getRealValue(meta.indicatorId, census.get(censusKey), nfhsKey.get(nameKey), nfhsMarriage.get(nameKey), aserByName, d.name);
            if (real !== null) { value = round(real); placeholder = 0; }
          }
          if (value === null) value = valueFor(d.code);
          districtResults.push({ code: d.code, name: d.name, value, isPlaceholder: placeholder });
        }
      }

      // State-level aggregate row — always present, even for district-level
      // indicators, since the frontend's state dossier and map need a
      // state figure regardless of underlying district granularity. Real
      // indicators average their real district values; if none of a
      // state's districts have real data, it falls back to the seeded value.
      const realDistrictValues = districtResults.filter((d) => d.isPlaceholder === 0).map((d) => d.value);
      const stateHasReal = isRealIndicator && realDistrictValues.length > 0;
      const stateValue = stateHasReal
        ? round(realDistrictValues.reduce((a, v) => a + v, 0) / realDistrictValues.length)
        : valueFor(state.abbr);

      rows.push({
        indicatorId: meta.indicatorId,
        districtLgdCode: null,
        sourceDistrictName: null,
        sourceDistrictCode: null,
        stateLgdCode: state.abbr,
        value: stateValue,
        unit: meta.unit,
        numerator: null,
        denominator: null,
        referencePeriod: meta.referencePeriod,
        sourceName: src.name,
        sourceUrl: src.url,
        sourceType: meta.sourceType,
        geographyScope: meta.geographyScope,
        ruralUrbanScope,
        boundaryVersion: 'census2011',
        standardErrorOrCi: meta.sourceType === 'survey' ? '±' + (1 + seedFraction(meta.indicatorId + state.abbr + 'ci') * 3).toFixed(1) : null,
        reportingCompleteness: meta.sourceType === 'administrative' ? Math.round((70 + seedFraction(meta.indicatorId + state.abbr + 'rc') * 30) * 10) / 10 : null,
        lastUpdated: '2026-01-01',
        isPlaceholder: stateHasReal ? 0 : 1,
      });

      if (meta.geographyScope === 'S') continue; // state-only indicators stop here

      for (const d of districtResults) {
        rows.push({
          indicatorId: meta.indicatorId,
          districtLgdCode: d.code,
          sourceDistrictName: d.name,
          sourceDistrictCode: d.code,
          stateLgdCode: state.abbr,
          value: d.value,
          unit: meta.unit,
          numerator: null,
          denominator: null,
          referencePeriod: meta.referencePeriod,
          sourceName: src.name,
          sourceUrl: src.url,
          sourceType: meta.sourceType,
          geographyScope: meta.geographyScope,
          ruralUrbanScope,
          boundaryVersion: 'census2011',
          standardErrorOrCi: meta.sourceType === 'survey' ? '±' + (1 + seedFraction(meta.indicatorId + d.code + 'ci') * 4).toFixed(1) : null,
          reportingCompleteness: meta.sourceType === 'administrative' ? Math.round((60 + seedFraction(meta.indicatorId + d.code + 'rc') * 40) * 10) / 10 : null,
          lastUpdated: '2026-01-01',
          isPlaceholder: d.isPlaceholder,
        });
      }

      // Real NFHS-4 comparison point, only where the change sheet actually
      // covers this indicator and this district's NFHS-5 value was real
      // (never subtract a change off a synthetic placeholder).
      const changeField = NFHS4_COMPARISON_FIELD[meta.indicatorId];
      if (changeField) {
        let derivedSourceUrl = src.url;
        const nfhs4Districts: { code: string; name: string; value: number }[] = [];
        for (const d of districtResults) {
          if (d.isPlaceholder !== 0) continue;
          const changeRow = nfhsChange.get(`${state.abbr}:${normalizeName(d.name)}`);
          const change = changeRow?.[changeField] ?? null;
          if (change === null) continue;
          if (changeRow!.sourceUrl) derivedSourceUrl = changeRow!.sourceUrl;
          nfhs4Districts.push({ code: d.code, name: d.name, value: round(d.value - change) });
        }

        if (nfhs4Districts.length) {
          const derivedSourceName = `${src.name} — NFHS-4 (derived: NFHS-5 minus published district change)`;
          const nfhs4StateValue = round(nfhs4Districts.reduce((a, v) => a + v.value, 0) / nfhs4Districts.length);

          rows.push({
            indicatorId: meta.indicatorId,
            districtLgdCode: null,
            sourceDistrictName: null,
            sourceDistrictCode: null,
            stateLgdCode: state.abbr,
            value: nfhs4StateValue,
            unit: meta.unit,
            numerator: null,
            denominator: null,
            referencePeriod: NFHS4_REFERENCE_PERIOD,
            sourceName: derivedSourceName,
            sourceUrl: derivedSourceUrl,
            sourceType: meta.sourceType,
            geographyScope: meta.geographyScope,
            ruralUrbanScope,
            boundaryVersion: 'census2011',
            standardErrorOrCi: null,
            reportingCompleteness: null,
            lastUpdated: '2026-01-01',
            isPlaceholder: 0,
          });

          for (const d of nfhs4Districts) {
            rows.push({
              indicatorId: meta.indicatorId,
              districtLgdCode: d.code,
              sourceDistrictName: d.name,
              sourceDistrictCode: d.code,
              stateLgdCode: state.abbr,
              value: d.value,
              unit: meta.unit,
              numerator: null,
              denominator: null,
              referencePeriod: NFHS4_REFERENCE_PERIOD,
              sourceName: derivedSourceName,
              sourceUrl: derivedSourceUrl,
              sourceType: meta.sourceType,
              geographyScope: meta.geographyScope,
              ruralUrbanScope,
              boundaryVersion: 'census2011',
              standardErrorOrCi: null,
              reportingCompleteness: null,
              lastUpdated: '2026-01-01',
              isPlaceholder: 0,
            });
          }
        }
      }
    }
  }

  return rows;
}
