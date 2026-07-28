/**
 * Maps our seed data's state abbreviation (used as `state_lgd_code` — see
 * backend/data/seed/lgdDistricts.ts) to the state name string used as the
 * `st_nm` property in the vendored TopoJSON
 * (frontend/public/geo/india-states.topo.json, from udit-001/india-maps-data).
 * Only Jammu & Kashmir differs in spelling ("&" vs "and") — everything else
 * matches verbatim.
 */
export const STATE_ABBR_TO_TOPOJSON_NAME: Record<string, string> = {
  JK: 'Jammu and Kashmir',
  HP: 'Himachal Pradesh',
  PB: 'Punjab',
  UK: 'Uttarakhand',
  HR: 'Haryana',
  RJ: 'Rajasthan',
  DL: 'Delhi',
  UP: 'Uttar Pradesh',
  BR: 'Bihar',
  SK: 'Sikkim',
  AR: 'Arunachal Pradesh',
  GJ: 'Gujarat',
  MP: 'Madhya Pradesh',
  CT: 'Chhattisgarh',
  JH: 'Jharkhand',
  WB: 'West Bengal',
  AS: 'Assam',
  NL: 'Nagaland',
  MH: 'Maharashtra',
  TS: 'Telangana',
  OD: 'Odisha',
  ML: 'Meghalaya',
  MN: 'Manipur',
  GA: 'Goa',
  KA: 'Karnataka',
  AP: 'Andhra Pradesh',
  TR: 'Tripura',
  MZ: 'Mizoram',
  KL: 'Kerala',
  TN: 'Tamil Nadu',
};

export const TOPOJSON_NAME_TO_STATE_ABBR: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_ABBR_TO_TOPOJSON_NAME).map(([abbr, name]) => [name, abbr])
);
