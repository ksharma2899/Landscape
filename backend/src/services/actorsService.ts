import { getDb } from '../db.js';
import type { Actor, ActorFunding } from '@landscape/shared';

function mapActor(row: any): Actor {
  return {
    actorId: row.actor_id,
    name: row.name,
    type: row.type,
    issueAreas: row.issue_areas.split('|'),
    isPlaceholder: true,
  };
}

function mapFunding(row: any): ActorFunding {
  return {
    actorId: row.actor_id,
    districtLgdCode: row.district_lgd_code,
    stateLgdCode: row.state_lgd_code,
    amountInr: row.amount_inr,
    granularity: row.granularity,
    sourceName: row.source_name,
    referencePeriod: row.reference_period,
    isPlaceholder: true,
  };
}

export function listActors(): Actor[] {
  const rows = getDb().prepare('SELECT * FROM actors ORDER BY name').all();
  return rows.map(mapActor);
}

export interface ActorFundingFilters {
  stateLgdCode?: string;
  districtLgdCode?: string;
  domain?: string;
}

export function listActorFunding(filters: ActorFundingFilters): ActorFunding[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: Record<string, string> = {};

  if (filters.stateLgdCode) {
    clauses.push('f.state_lgd_code = @stateLgdCode');
    params.stateLgdCode = filters.stateLgdCode;
  }
  if (filters.districtLgdCode) {
    clauses.push('f.district_lgd_code = @districtLgdCode');
    params.districtLgdCode = filters.districtLgdCode;
  }
  if (filters.domain) {
    clauses.push("('|' || a.issue_areas || '|') LIKE @domainLike");
    params.domainLike = `%|${filters.domain}|%`;
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT f.* FROM actor_funding f
       JOIN actors a ON a.actor_id = f.actor_id
       ${where}
       ORDER BY f.amount_inr DESC`
    )
    .all(params);
  return rows.map(mapFunding);
}
