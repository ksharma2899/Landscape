// Transcribed from "Data and instructions/India_Education_GDP_Training_Data_Sample.xlsx"
// (structured on an uploaded "Wadhwani AI economic impact model" reference).
// Every number here is read directly off that workbook's cells — nothing
// invented. See shared/src/calc/gdpCalc.test.ts for the arithmetic that
// reproduces the workbook's own computed outputs from these inputs.

export const MACRO_REFERENCE = {
  gdpTodayUsdBn: 3956.067,
  gdpTodaySourceName: 'World Bank — GDP (current US$), India',
  gdpTodaySourceUrl: 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD?locations=IN',
  gdpTodayRationale: 'World Bank 2025 nominal GDP for India, approximately $3.956tn.',

  gdpProjectionAspirational2047UsdBn: 30000,
  gdpProjectionSourceName: 'Wadhwani AI economic impact calculations (reference workbook)',
  gdpProjectionRationale: 'Viksit Bharat-style aspirational planning case, not a BAU projection.',

  nominalGdpCagrAssumption: 0.086,
  gdpBau2047UsdBn: 24295.161691460606,
  gdpBauSourceName: 'Illustrative model assumption (reference workbook)',
  gdpBauRationale: 'Current GDP compounded forward at an assumed 8.6% nominal CAGR through 2047 — the counterfactual "business as usual" baseline, distinct from the aspirational target.',

  gdpPerCapita2047Usd: 14814.12298259793,
  gdpPerCapitaSourceName: 'Calculation — BAU GDP ÷ total population (2047)',
  gdpPerCapitaRationale: 'BAU-based (not aspirational): $24,295.16Bn ÷ 1,640mn people = $14,814.12/person, nominal USD, market terms, total-population basis.',

  participationFactorDefault: 0.6,
  employmentRateDefault: 0.94,
  annualWorkforceDropoffDefault: 0.02,
  overlapHaircutDefault: 0.2,
  attributionRateDefault: 0.35,
  realizationRateDefault: 0.7,
  discountRateDefault: 0.05,
  programCostHaircutDefault: 0.1,
};

export const POPULATION_PYRAMID = [
  { ageBand: '0-5', share2025: 0.09, pop2025Mn: 131.76, share2047: 0.06, pop2047Mn: 98.39999999999999, men2025Mn: 67.98816, women2025Mn: 63.77183999999999, men2047Mn: 50.4792, women2047Mn: 47.92079999999999 },
  { ageBand: '6-10', share2025: 0.08, pop2025Mn: 117.12, share2047: 0.07, pop2047Mn: 114.80000000000001, men2025Mn: 60.43392, women2025Mn: 56.686080000000004, men2047Mn: 58.89240000000001, women2047Mn: 55.9076 },
  { ageBand: '11-14', share2025: 0.07, pop2025Mn: 102.48, share2047: 0.06, pop2047Mn: 98.39999999999999, men2025Mn: 52.87968, women2025Mn: 49.60032, men2047Mn: 50.4792, women2047Mn: 47.92079999999999 },
  { ageBand: '15-19', share2025: 0.08, pop2025Mn: 117.12, share2047: 0.07, pop2047Mn: 114.80000000000001, men2025Mn: 60.43392, women2025Mn: 56.686080000000004, men2047Mn: 58.89240000000001, women2047Mn: 55.9076 },
  { ageBand: '20-24', share2025: 0.08, pop2025Mn: 117.12, share2047: 0.07, pop2047Mn: 114.80000000000001, men2025Mn: 60.43392, women2025Mn: 56.686080000000004, men2047Mn: 58.89240000000001, women2047Mn: 55.9076 },
  { ageBand: '25-34', share2025: 0.17, pop2025Mn: 248.88000000000002, share2047: 0.15, pop2047Mn: 246, men2025Mn: 128.42208000000002, women2025Mn: 120.45792, men2047Mn: 126.19800000000001, women2047Mn: 119.80199999999999 },
  { ageBand: '35-44', share2025: 0.15, pop2025Mn: 219.6, share2047: 0.16, pop2047Mn: 262.4, men2025Mn: 113.3136, women2025Mn: 106.2864, men2047Mn: 134.6112, women2047Mn: 127.78879999999998 },
  { ageBand: '45-54', share2025: 0.12, pop2025Mn: 175.68, share2047: 0.15, pop2047Mn: 246, men2025Mn: 90.65088, women2025Mn: 85.02912, men2047Mn: 126.19800000000001, women2047Mn: 119.80199999999999 },
  { ageBand: '55-64', share2025: 0.09, pop2025Mn: 131.76, share2047: 0.12, pop2047Mn: 196.79999999999998, men2025Mn: 67.98816, women2025Mn: 63.77183999999999, men2047Mn: 100.9584, women2047Mn: 95.84159999999999 },
  { ageBand: '65+', share2025: 0.07, pop2025Mn: 102.48, share2047: 0.09, pop2047Mn: 147.6, men2025Mn: 52.87968, women2025Mn: 49.60032, men2047Mn: 75.7188, women2047Mn: 71.88119999999999 },
];

export const DEMOGRAPHIC_ASSUMPTIONS = {
  totalPopulation2025Mn: 1464,
  totalPopulation2047Mn: 1640,
  workingAgeShare2025: 0.69,
  workingAgeShare2047: 0.7200000000000001,
  womenShare2025: 0.484,
  womenShare2047: 0.487,
  menShare2025: 0.516,
  menShare2047: 0.513,
  scShare: 0.166,
  stShare: 0.086,
};

export const SOURCE_REGISTER: Record<string, { title: string; publisher: string; period: string; url: string; notes: string }> = {
  'SRC-WB-GDP': { title: 'GDP (current US$), India', publisher: 'World Bank', period: '2025', url: 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD?locations=IN', notes: 'Most recent value shown as about $3.956tn.' },
  'SRC-UN-WPP': { title: 'World Population Prospects 2024', publisher: 'UN DESA', period: '2024 revision', url: 'https://population.un.org/wpp/', notes: 'Use downloadable age/sex projections for production modeling.' },
  'SRC-UDISE': { title: 'UDISE+ 2023-24', publisher: 'Ministry of Education (India)', period: '2023-24', url: 'https://www.education.gov.in/en/udise-report-2023-24-existing-structure', notes: 'Training values are rounded illustrative figures.' },
  'SRC-ASER': { title: 'ASER 2024', publisher: 'ASER Centre', period: '2024', url: 'https://asercentre.org/aser-2024/', notes: 'ASER is a rural household survey; use care when scaling nationally.' },
  'SRC-PLFS': { title: 'PLFS Annual Report 2023-24 press note', publisher: 'MoSPI', period: '2023-24', url: 'https://www.mospi.gov.in/sites/default/files/press_release/Press_note_AR_PLFS_2023_24_22092024.pdf', notes: 'Female LFPR age 15+ in usual status reported as 41.7%.' },
  'SRC-WB-RETURNS': { title: 'Returns to investment in education', publisher: 'World Bank', period: 'Global review', url: 'https://datatopics.worldbank.org/education/wQueries/qreturneducation', notes: 'Global private return to an extra year of schooling is roughly 9%.' },
  'SRC-CENSUS': { title: 'Census of India 2011', publisher: 'Government of India', period: '2011', url: 'https://censusindia.gov.in/census.website/data/census-tables', notes: 'Refresh when a newer official census table is selected.' },
  'SRC-UNESCO': { title: 'UNESCO Institute for Statistics — SDG 4', publisher: 'UNESCO', period: 'Current framework', url: 'https://uis.unesco.org/en/topic/sustainable-development-goal-4', notes: 'Benchmarks in this workbook are illustrative planning cases.' },
  'SRC-OECD-PISA': { title: 'PISA', publisher: 'OECD', period: '2022 cycle', url: 'https://www.oecd.org/pisa/', notes: 'Use a defined proficiency threshold in a production version.' },
  'SRC-ILO': { title: 'ILOStat', publisher: 'ILO', period: 'Latest available', url: 'https://ilostat.ilo.org/data/', notes: 'International benchmark source family.' },
  'SRC-REFERENCE': { title: 'Wadhwani AI — Economic impact calculations v1', publisher: 'Wadhwani AI (uploaded reference)', period: 'Uploaded workbook', url: '', notes: 'Used as a structural reference; this deliverable is a separate sample.' },
  'SRC-MODEL': { title: 'Illustrative model assumption', publisher: 'Model author', period: '2026-07-27', url: '', notes: 'Must be validated by the model owner.' },
};

export interface ReferenceIndicator {
  name: string;
  definition: string;
  populationSegment: string;
  populationMappingMethod: string;
  currentValuePct: number;
  targetValuePct: number;
  benchmarkValuePct: number;
  benchmarkCountry: string;
  productivityOutputFactor: number;
  /** Null/omitted means "use the macro default (0.6)". 1.0 for pathways whose eligible population is already labor-force-scoped (female LFP) — per the brief, these must NOT also be filtered by the general participation assumption. */
  participationFactorOverride?: number;
  careerYears: number;
  benefitLagYears: number;
  currentSourceId: string;
  benchmarkSourceId: string;
}

export interface ReferenceFactor {
  name: string;
  rationale: string;
  indicators: ReferenceIndicator[];
}

// Grouped by the workbook's own 4 pillars (Access/Quality/Workforce quality/Equity).
export const REFERENCE_FACTORS: ReferenceFactor[] = [
  {
    name: 'Increased access to education',
    rationale: 'Higher enrolment and completion expand the pool of workers who complete foundational and secondary education and later enter productive work.',
    indicators: [
      {
        name: 'Primary education enrolment',
        definition: 'Higher enrolment increases the pool completing foundational education and later entering productive work.',
        populationSegment: 'Age 20-44 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44:2047',
        currentValuePct: 93,
        targetValuePct: 99,
        benchmarkValuePct: 100,
        benchmarkCountry: 'Cross-country near-universal enrolment benchmark',
        productivityOutputFactor: 0.09,
        careerYears: 35,
        benefitLagYears: 12,
        currentSourceId: 'SRC-UDISE',
        benchmarkSourceId: 'SRC-UNESCO',
      },
      {
        name: 'Secondary school enrolment',
        definition: 'Higher secondary completion expands the skilled and trainable workforce.',
        populationSegment: 'Age 20-44 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44:2047',
        currentValuePct: 78,
        targetValuePct: 95,
        benchmarkValuePct: 100,
        benchmarkCountry: 'Cross-country near-universal enrolment benchmark',
        productivityOutputFactor: 0.11,
        careerYears: 35,
        benefitLagYears: 7,
        currentSourceId: 'SRC-UDISE',
        benchmarkSourceId: 'SRC-UNESCO',
      },
    ],
  },
  {
    name: 'Improved learning quality',
    rationale: 'Foundational and secondary learning proficiency raise lifetime productivity, adaptability, earnings, and job mobility beyond what enrolment alone captures.',
    indicators: [
      {
        name: 'Foundational literacy and numeracy proficiency',
        definition: 'Foundational skills raise lifetime productivity, adaptability, and earnings.',
        populationSegment: 'Age 20-44 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44:2047',
        currentValuePct: 55,
        targetValuePct: 90,
        benchmarkValuePct: 95,
        benchmarkCountry: 'International proficiency benchmark',
        productivityOutputFactor: 0.12,
        careerYears: 35,
        benefitLagYears: 10,
        currentSourceId: 'SRC-ASER',
        benchmarkSourceId: 'SRC-MODEL',
      },
      {
        name: 'Secondary learning proficiency',
        definition: 'Stronger numeracy/science performance raises worker productivity and job mobility.',
        populationSegment: 'Age 20-44 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44:2047',
        currentValuePct: 50,
        targetValuePct: 80,
        benchmarkValuePct: 85,
        benchmarkCountry: 'OECD PISA proficiency threshold',
        productivityOutputFactor: 0.15,
        careerYears: 35,
        benefitLagYears: 5,
        currentSourceId: 'SRC-REFERENCE',
        benchmarkSourceId: 'SRC-OECD-PISA',
      },
    ],
  },
  {
    name: 'Workforce and digital skills readiness',
    rationale: 'Job-relevant vocational and digital/AI skills improve employability and productivity of working-age adults and support technology adoption.',
    indicators: [
      {
        name: 'Vocational training coverage',
        definition: 'Job-relevant training improves employability and productivity of working-age adults.',
        populationSegment: 'Age 20-64 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44|45-54|55-64:2047',
        currentValuePct: 22,
        targetValuePct: 50,
        benchmarkValuePct: 60,
        benchmarkCountry: 'ILO cross-country benchmark',
        productivityOutputFactor: 0.1,
        careerYears: 30,
        benefitLagYears: 2,
        currentSourceId: 'SRC-REFERENCE',
        benchmarkSourceId: 'SRC-ILO',
      },
      {
        name: 'Digital and AI skills coverage',
        definition: 'Digital and AI skills support technology adoption and task augmentation.',
        populationSegment: 'Age 20-64 in 2047',
        populationMappingMethod: 'age_band_sum:20-24|25-34|35-44|45-54|55-64:2047',
        currentValuePct: 15,
        targetValuePct: 55,
        benchmarkValuePct: 70,
        benchmarkCountry: 'ILO cross-country benchmark',
        productivityOutputFactor: 0.12,
        careerYears: 30,
        benefitLagYears: 1,
        currentSourceId: 'SRC-MODEL',
        benchmarkSourceId: 'SRC-ILO',
      },
    ],
  },
  {
    name: 'Inclusive workforce participation',
    rationale: 'Higher female labour-force participation directly expands the number of workers contributing to GDP; inclusive skilling raises employment quality and productivity among SC/ST workers.',
    indicators: [
      {
        name: 'Female labour force participation',
        definition: 'Higher participation directly expands the number of workers contributing to GDP.',
        populationSegment: 'Working-age women in 2047',
        populationMappingMethod: 'population_share:women:2047',
        currentValuePct: 41.7,
        targetValuePct: 55,
        benchmarkValuePct: 65,
        benchmarkCountry: 'ILO cross-country benchmark',
        productivityOutputFactor: 1,
        participationFactorOverride: 1,
        careerYears: 30,
        benefitLagYears: 0,
        currentSourceId: 'SRC-PLFS',
        benchmarkSourceId: 'SRC-ILO',
      },
      {
        name: 'SC skilled workforce share',
        definition: 'Inclusive skilling raises employment quality and productivity among SC workers.',
        populationSegment: 'Working-age SC population',
        populationMappingMethod: 'population_share:sc',
        currentValuePct: 20,
        targetValuePct: 45,
        benchmarkValuePct: 60,
        benchmarkCountry: 'Illustrative inclusive-skilling target',
        productivityOutputFactor: 0.1,
        careerYears: 30,
        benefitLagYears: 2,
        currentSourceId: 'SRC-REFERENCE',
        benchmarkSourceId: 'SRC-MODEL',
      },
      {
        name: 'ST skilled workforce share',
        definition: 'Inclusive skilling raises employment quality and productivity among ST workers.',
        populationSegment: 'Working-age ST population',
        populationMappingMethod: 'population_share:st',
        currentValuePct: 14,
        targetValuePct: 40,
        benchmarkValuePct: 60,
        benchmarkCountry: 'Illustrative inclusive-skilling target',
        productivityOutputFactor: 0.1,
        careerYears: 30,
        benefitLagYears: 2,
        currentSourceId: 'SRC-REFERENCE',
        benchmarkSourceId: 'SRC-MODEL',
      },
    ],
  },
];
