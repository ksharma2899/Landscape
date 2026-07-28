import { useQuery } from '@tanstack/react-query';
import type { CoverageInfo } from '@landscape/shared';
import { api } from './client';

export function useCoverageAll() {
  return useQuery<CoverageInfo[]>({
    queryKey: ['coverage', 'all'],
    queryFn: () => api.get('/coverage'),
  });
}
