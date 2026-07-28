import type { Actor, ActorFunding, ActorType } from '@landscape/shared';
import { getSeedDistricts } from './lgdDistricts.js';

/**
 * Stub Actors data (funders/CSRs/NGOs) — the CSR platform integration method
 * is still an open item (per the brief's section 6), so this is entirely
 * fictional placeholder data, deliberately NOT modeled on any real
 * organization, to avoid attributing fabricated funding figures to a real
 * entity. Every name is suffixed "(placeholder)" for exactly that reason —
 * do not remove the suffix when real data replaces this.
 */
interface ActorMeta {
  actorId: string;
  name: string;
  type: ActorType;
  issueAreas: string[];
  /** States this actor is active in — drives which districts get funding rows. */
  states: string[];
}

const ACTORS: ActorMeta[] = [
  { actorId: 'funder-01', name: 'Sample Foundation for Child Health (placeholder)', type: 'funder', issueAreas: ['Health and nutrition'], states: ['BR', 'UP', 'MP'] },
  { actorId: 'funder-02', name: 'Northbridge Philanthropy Trust (placeholder)', type: 'funder', issueAreas: ['Education and skills', 'Gender equity'], states: ['RJ', 'JH', 'OD'] },
  { actorId: 'funder-03', name: 'Global Education Alliance (placeholder)', type: 'funder', issueAreas: ['Education and skills'], states: ['UP', 'BR', 'MP', 'CT'] },
  { actorId: 'csr-01', name: 'Placeholder Industries CSR Trust', type: 'csr', issueAreas: ['Basic services, housing, and connectivity'], states: ['GJ', 'MH', 'RJ'] },
  { actorId: 'csr-02', name: 'Sample Bank Foundation (CSR, placeholder)', type: 'csr', issueAreas: ['Economic security and livelihoods'], states: ['UP', 'BR', 'WB'] },
  { actorId: 'csr-03', name: 'Riverstone Manufacturing CSR Cell (placeholder)', type: 'csr', issueAreas: ['Health and nutrition', 'Basic services, housing, and connectivity'], states: ['MP', 'CT', 'JH'] },
  { actorId: 'ngo-01', name: 'Sample Rural Development Society (placeholder)', type: 'ngo', issueAreas: ['Basic services, housing, and connectivity', 'Economic security and livelihoods'], states: ['OD', 'RJ', 'MP'] },
  { actorId: 'ngo-02', name: 'Community Health Access Collective (placeholder)', type: 'ngo', issueAreas: ['Health and nutrition'], states: ['BR', 'UP', 'JH'] },
  { actorId: 'ngo-03', name: 'Placeholder Learning Trust', type: 'ngo', issueAreas: ['Education and skills'], states: ['RJ', 'MP', 'CT', 'OD'] },
  { actorId: 'ngo-04', name: "Sample Women's Livelihoods Network (placeholder)", type: 'ngo', issueAreas: ['Gender equity', 'Economic security and livelihoods'], states: ['BR', 'WB', 'JH'] },
];

function seedFraction(key: string): number {
  let h = 11;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return h / 99991;
}

export function generateActors(): Actor[] {
  return ACTORS.map((a) => ({
    actorId: a.actorId,
    name: a.name,
    type: a.type,
    issueAreas: a.issueAreas,
    isPlaceholder: true,
  }));
}

export function generateActorFunding(): ActorFunding[] {
  const rows: ActorFunding[] = [];
  const seedDistricts = getSeedDistricts();

  for (const actor of ACTORS) {
    actor.states.forEach((stateAbbr) => {
      const districts = seedDistricts[stateAbbr] ?? [];
      // Roughly half the actor's state presences report at district
      // granularity, half only at state level — deliberately mixed so the
      // UI's granularity labeling (requirement 6) has both cases to show.
      const districtLevel = seedFraction(actor.actorId + stateAbbr) > 0.45 && districts.length > 0;

      if (districtLevel) {
        const pickCount = Math.min(districts.length, 2 + Math.floor(seedFraction(actor.actorId + stateAbbr + 'n') * 3));
        for (let i = 0; i < pickCount; i++) {
          const districtLgdCode = districts[i].code;
          const amount = Math.round((5 + seedFraction(actor.actorId + districtLgdCode + 'amt') * 45) * 100000);
          rows.push({
            actorId: actor.actorId,
            districtLgdCode,
            stateLgdCode: stateAbbr,
            amountInr: amount,
            granularity: 'district',
            sourceName: 'Stub data — CSR platform integration pending',
            referencePeriod: '2024-25',
            isPlaceholder: true,
          });
        }
      } else {
        const amount = Math.round((20 + seedFraction(actor.actorId + stateAbbr + 'samt') * 180) * 100000);
        rows.push({
          actorId: actor.actorId,
          districtLgdCode: null,
          stateLgdCode: stateAbbr,
          amountInr: amount,
          granularity: 'state',
          sourceName: 'Stub data — CSR platform integration pending',
          referencePeriod: '2024-25',
          isPlaceholder: true,
        });
      }
    });
  }

  return rows;
}
