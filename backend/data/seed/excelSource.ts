import XLSX from 'xlsx';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXCEL_PATH = path.resolve(__dirname, '../../../Data and instructions/india_district_nfhs_nas_census_expanded.xlsx');

/**
 * Census 2011 state codes -> our internal state abbreviations. Standard
 * ORGI codes; verified against known district names (code 1 = Kupwara/J&K,
 * code 9 = Saharanpur/UP, code 19 = Darjiling/WB, code 28 = undivided AP,
 * code 29 = Belgaum/Karnataka, etc). Excludes UT-only codes not in our
 * 30-state seed list (4 Chandigarh, 25 Daman & Diu, 26 D&N Haveli,
 * 31 Lakshadweep, 34 Puducherry, 35 A&N Islands).
 */
export const CENSUS_CODE_TO_ABBR: Record<number, string> = {
  1: 'JK', 2: 'HP', 3: 'PB', 5: 'UK', 6: 'HR', 7: 'DL', 8: 'RJ', 9: 'UP', 10: 'BR', 11: 'SK',
  12: 'AR', 13: 'NL', 14: 'MN', 15: 'MZ', 16: 'TR', 17: 'ML', 18: 'AS', 19: 'WB', 20: 'JH',
  21: 'OD', 22: 'CT', 23: 'MP', 24: 'GJ', 27: 'MH', 29: 'KA', 30: 'GA', 32: 'KL', 33: 'TN',
};

/** Undivided Andhra Pradesh (census code 28) districts that are now Telangana. */
export const TELANGANA_DISTRICTS = new Set([
  'Adilabad', 'Nizamabad', 'Karimnagar', 'Medak', 'Hyderabad', 'Rangareddy', 'Mahbubnagar', 'Nalgonda', 'Warangal', 'Khammam',
]);

function resolveAbbr(stateCode: number | string, districtName: string): string | null {
  const code = Number(stateCode);
  if (code === 28) return TELANGANA_DISTRICTS.has(districtName) ? 'TS' : 'AP';
  return CENSUS_CODE_TO_ABBR[code] ?? null;
}

/** All downstream lookups key by `${abbr}:${districtCensusCode}` — resolved
 * once per row here — so generateIndicatorData.ts never has to deal with
 * raw Census state-code numbers or the AP/Telangana split itself. */
const abbrKey = (abbr: string, districtCode: number | string) => `${abbr}:${districtCode}`;

export interface CensusDistrictRow {
  abbr: string;
  censusDistrictCode: number;
  name: string;
  populationTotal: number;
  population0To6: number;
  femaleLiteracyPct: number | null;
  scstSharePct: number | null;
}

export interface NfhsKeyRow {
  electricityPct: number | null;
  improvedSanitationPct: number | null;
  cleanCookingFuelPct: number | null;
  modernContraceptivePct: number | null;
  anc4Pct: number | null;
  institutionalBirthsPct: number | null;
  fullyVaccinatedPct: number | null;
  stuntedPct: number | null;
  wastedPct: number | null;
  childAnaemiaPct: number | null;
  womenAnaemiaPct: number | null;
  mpiHeadcountPct: number | null;
  mpiIntensityPct: number | null;
}

export interface NfhsMarriageRow {
  childMarriagePct: number | null;
  adolescentPregnancyPct: number | null;
}

/** NFHS-5 minus NFHS-4 district changes, from the `NFHS4_5_Change_Selected`
 * sheet — real deltas, not estimates. Subtracting from the NFHS-5 value
 * (already loaded in `nfhsKey`) recovers a genuine NFHS-4 data point for
 * whichever of our indicators this sheet covers. */
export interface NfhsChangeRow {
  womenAnaemiaChange: number | null;
  fullImmunisationChange: number | null;
  childAnaemiaChange: number | null;
  stuntingChange: number | null;
  wastingChange: number | null;
  cleanCookingFuelChange: number | null;
  institutionalDeliveryChange: number | null;
  anc4Change: number | null;
  improvedSanitationChange: number | null;
  electricityAccessChange: number | null;
  sourceUrl: string;
}

export interface AserRow {
  stateName: string;
  districtName: string;
  readingPct: number | null;
  subtractionPct: number | null;
}

let cache: {
  census: Map<string, CensusDistrictRow>;
  nfhsKey: Map<string, NfhsKeyRow>;
  nfhsMarriage: Map<string, NfhsMarriageRow>;
  nfhsChange: Map<string, NfhsChangeRow>;
  aser: AserRow[];
} | null = null;

const num = (v: unknown): number | null => (typeof v === 'number' && !Number.isNaN(v) ? v : null);

export function loadExcelSource() {
  if (cache) return cache;

  const wb = XLSX.readFile(EXCEL_PATH);
  const sheetRows = (name: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: null }).slice(4);

  const census = new Map<string, CensusDistrictRow>();
  for (const r of sheetRows('Census2011_District')) {
    const stateCode = r[0] as number, districtCode = r[1] as number, name = r[3] as string;
    const abbr = resolveAbbr(stateCode, name);
    if (!abbr) continue;
    census.set(abbrKey(abbr, districtCode), {
      abbr,
      censusDistrictCode: districtCode,
      name,
      populationTotal: r[6] as number,
      population0To6: r[9] as number,
      femaleLiteracyPct: num(r[27]),
      scstSharePct: (num(r[30]) ?? 0) + (num(r[31]) ?? 0),
    });
  }

  // NFHS5_Key_Indicators/NFHS5_All_Indicators ship their own
  // "District_Census_Code" column, but it does NOT use the same numbering
  // as Census2011_District's District_Code for the same district (verified:
  // e.g. UP's Saharanpur is 132 in one sheet, a different per-state ID in
  // the other) — so joining by that code silently matched <5% of districts.
  // Join by normalized (state abbr + district name) instead, which matches
  // ~87% nationally.
  const nfhsKey = new Map<string, NfhsKeyRow>();
  for (const r of sheetRows('NFHS5_Key_Indicators')) {
    const stateCode = r[1] as string, districtName = r[2] as string;
    const abbr = resolveAbbr(stateCode, districtName);
    if (!abbr) continue;
    nfhsKey.set(abbrKey(abbr, normalizeName(districtName)), {
      electricityPct: num(r[6]), improvedSanitationPct: num(r[7]), cleanCookingFuelPct: num(r[8]),
      modernContraceptivePct: num(r[14]), anc4Pct: num(r[15]), institutionalBirthsPct: num(r[16]),
      fullyVaccinatedPct: num(r[17]), stuntedPct: num(r[18]), wastedPct: num(r[19]),
      childAnaemiaPct: num(r[21]), womenAnaemiaPct: num(r[22]), mpiHeadcountPct: num(r[25]), mpiIntensityPct: num(r[26]),
    });
  }

  const nfhsMarriage = new Map<string, NfhsMarriageRow>();
  for (const r of sheetRows('NFHS5_All_Indicators')) {
    const stateCode = r[1] as string, districtName = r[2] as string;
    const abbr = resolveAbbr(stateCode, districtName);
    if (!abbr) continue;
    nfhsMarriage.set(abbrKey(abbr, normalizeName(districtName)), {
      childMarriagePct: num(r[21]), adolescentPregnancyPct: num(r[23]),
    });
  }

  const aser: AserRow[] = sheetRows('ASER2024_Education').map((r) => ({
    stateName: r[0] as string,
    districtName: r[1] as string,
    readingPct: num(r[5]),
    subtractionPct: num(r[6]),
  }));

  // Same join pattern as nfhsKey above (state census code + normalized
  // district name — the sheet's own District_Census_Code doesn't line up
  // with Census2011_District's numbering, verified when nfhsKey was built).
  const nfhsChange = new Map<string, NfhsChangeRow>();
  for (const r of sheetRows('NFHS4_5_Change_Selected')) {
    const stateCode = r[1] as string, districtName = r[2] as string;
    const abbr = resolveAbbr(stateCode, districtName);
    if (!abbr) continue;
    nfhsChange.set(abbrKey(abbr, normalizeName(districtName)), {
      womenAnaemiaChange: num(r[6]),
      fullImmunisationChange: num(r[8]),
      childAnaemiaChange: num(r[10]),
      stuntingChange: num(r[12]),
      wastingChange: num(r[14]),
      cleanCookingFuelChange: num(r[16]),
      institutionalDeliveryChange: num(r[18]),
      anc4Change: num(r[20]),
      improvedSanitationChange: num(r[22]),
      electricityAccessChange: num(r[23]),
      sourceUrl: (r[25] as string) ?? '',
    });
  }

  cache = { census, nfhsKey, nfhsMarriage, nfhsChange, aser };
  return cache;
}

export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}
