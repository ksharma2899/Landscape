import { useQuery } from '@tanstack/react-query';
import type { Observation } from '@landscape/shared';
import { api } from './client';

export interface ObservationQuery {
  indicatorId?: string;
  stateLgdCode?: string;
  districtLgdCode?: string;
  domain?: string;
}

export function useObservations(query: ObservationQuery) {
  const params = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]))
  ).toString();

  return useQuery<Observation[]>({
    queryKey: ['observations', query],
    queryFn: () => api.get(`/observations${params ? `?${params}` : ''}`),
    enabled: Boolean(query.indicatorId || query.stateLgdCode || query.districtLgdCode || query.domain),
  });
}
