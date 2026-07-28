import { useQuery } from '@tanstack/react-query';
import type { SourceRegistry } from '@landscape/shared';
import { api } from './client';

export function useSources() {
  return useQuery<SourceRegistry>({
    queryKey: ['sources'],
    queryFn: () => api.get('/sources'),
    staleTime: Infinity,
  });
}
