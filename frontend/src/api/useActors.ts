import { useQuery } from '@tanstack/react-query';
import type { Actor, ActorFunding } from '@landscape/shared';
import { api } from './client';

export function useActors() {
  return useQuery<Actor[]>({
    queryKey: ['actors'],
    queryFn: () => api.get('/actors'),
    staleTime: Infinity,
  });
}

export interface ActorFundingQuery {
  stateLgdCode?: string;
  districtLgdCode?: string;
  domain?: string;
}

export function useActorFunding(query: ActorFundingQuery) {
  const params = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]))
  ).toString();

  return useQuery<ActorFunding[]>({
    queryKey: ['actor-funding', query],
    queryFn: () => api.get(`/actors/funding${params ? `?${params}` : ''}`),
  });
}
