/** Stub types for the Actors tab (Phase 4) — CSR data source not yet connected. */
export type ActorType = 'funder' | 'csr' | 'ngo';

export interface Actor {
  actorId: string;
  name: string;
  type: ActorType;
  issueAreas: string[];
  isPlaceholder: true;
}

export interface ActorFunding {
  actorId: string;
  districtLgdCode: string | null;
  stateLgdCode: string;
  amountInr: number;
  granularity: 'district' | 'state';
  sourceName: string;
  referencePeriod: string;
  isPlaceholder: true;
}
