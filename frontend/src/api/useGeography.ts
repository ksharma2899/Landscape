import { useQuery } from '@tanstack/react-query';
import type { District, StateEntity } from '@landscape/shared';
import { api } from './client';

export function useStates() {
  return useQuery<StateEntity[]>({
    queryKey: ['states'],
    queryFn: () => api.get('/states'),
    staleTime: Infinity,
  });
}

export function useDistricts(stateLgdCode?: string) {
  return useQuery<District[]>({
    queryKey: ['districts', stateLgdCode ?? 'all'],
    queryFn: () => api.get(stateLgdCode ? `/districts?stateLgdCode=${stateLgdCode}` : '/districts'),
    staleTime: Infinity,
  });
}
