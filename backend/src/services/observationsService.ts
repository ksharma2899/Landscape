import { getDb } from '../db.js';
import { mapDistrict, mapIndicator, mapObservation, mapState } from './mappers.js';

export interface ObservationFilters {
  indicatorId?: string;
  stateLgdCode?: string;
  districtLgdCode?: string;
  domain?: string;
}

export function listStates() {
  const rows = getDb().prepare('SELECT * FROM states ORDER BY state_name').all();
  return rows.map(mapState);
}

export function listDistricts(stateLgdCode?: string) {
  const db = getDb();
  const rows = stateLgdCode
    ? db
        .prepare(
          `SELECT d.*, s.state_name FROM districts d
           JOIN states s ON s.state_lgd_code = d.state_lgd_code
           WHERE d.state_lgd_code = ? ORDER BY d.district_name`
        )
        .all(stateLgdCode)
    : db
        .prepare(
          `SELECT d.*, s.state_name FROM districts d
           JOIN states s ON s.state_lgd_code = d.state_lgd_code
           ORDER BY s.state_name, d.district_name`
        )
        .all();
  return rows.map(mapDistrict);
}

export function listIndicators(domain?: string) {
  const db = getDb();
  const rows = domain
    ? db.prepare('SELECT * FROM indicators WHERE domain = ? ORDER BY indicator_name').all(domain)
    : db.prepare('SELECT * FROM indicators ORDER BY domain, indicator_name').all();
  return rows.map(mapIndicator);
}

export function listObservations(filters: ObservationFilters) {
  const db = getDb();
  const clauses: string[] = [];
  const params: Record<string, string> = {};

  if (filters.indicatorId) {
    clauses.push('o.indicator_id = @indicatorId');
    params.indicatorId = filters.indicatorId;
  }
  if (filters.stateLgdCode) {
    clauses.push('o.state_lgd_code = @stateLgdCode');
    params.stateLgdCode = filters.stateLgdCode;
  }
  if (filters.districtLgdCode) {
    clauses.push('o.district_lgd_code = @districtLgdCode');
    params.districtLgdCode = filters.districtLgdCode;
  }
  if (filters.domain) {
    clauses.push('i.domain = @domain');
    params.domain = filters.domain;
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT o.* FROM observations o
       JOIN indicators i ON i.indicator_id = o.indicator_id
       ${where}
       ORDER BY o.state_lgd_code, o.district_lgd_code IS NOT NULL, o.source_district_name`
    )
    .all(params);
  return rows.map(mapObservation);
}
