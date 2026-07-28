import { loadExcelSource } from './excelSource.js';

export interface SeedState {
  abbr: string;
  name: string;
}

const STATE_NAMES: Record<string, string> = {
  JK: 'Jammu & Kashmir', HP: 'Himachal Pradesh', PB: 'Punjab', UK: 'Uttarakhand', HR: 'Haryana',
  RJ: 'Rajasthan', DL: 'Delhi', UP: 'Uttar Pradesh', BR: 'Bihar', SK: 'Sikkim',
  AR: 'Arunachal Pradesh', GJ: 'Gujarat', MP: 'Madhya Pradesh', CT: 'Chhattisgarh', JH: 'Jharkhand',
  WB: 'West Bengal', AS: 'Assam', NL: 'Nagaland', MH: 'Maharashtra', TS: 'Telangana',
  OD: 'Odisha', ML: 'Meghalaya', MN: 'Manipur', GA: 'Goa', KA: 'Karnataka',
  AP: 'Andhra Pradesh', TR: 'Tripura', MZ: 'Mizoram', KL: 'Kerala', TN: 'Tamil Nadu',
};

export const SEED_STATES: SeedState[] = Object.entries(STATE_NAMES).map(([abbr, name]) => ({ abbr, name }));

export interface SeedDistrict {
  code: string;
  name: string;
  censusDistrictCode: number;
  populationTotal: number;
  population0To6: number;
}

/**
 * Real Census 2011 districts per state (post AP/Telangana split), derived
 * from Data/india_district_nfhs_nas_census_expanded.xlsx — replaces the
 * earlier curated ~8-districts-per-state demo subset with the full real
 * district list (~628 districts).
 */
export function getSeedDistricts(): Record<string, SeedDistrict[]> {
  const { census } = loadExcelSource();
  const byState: Record<string, SeedDistrict[]> = {};
  for (const row of census.values()) {
    const list = byState[row.abbr] ?? (byState[row.abbr] = []);
    list.push({
      code: `${row.abbr}-${row.censusDistrictCode}`,
      name: row.name,
      censusDistrictCode: row.censusDistrictCode,
      populationTotal: row.populationTotal,
      population0To6: row.population0To6,
    });
  }
  for (const list of Object.values(byState)) list.sort((a, b) => a.name.localeCompare(b.name));
  return byState;
}
