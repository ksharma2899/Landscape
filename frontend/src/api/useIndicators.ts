import { useQuery } from '@tanstack/react-query';
import type { Indicator } from '@landscape/shared';
import { api } from './client';

export function useIndicators(domain?: string) {
  return useQuery<Indicator[]>({
    queryKey: ['indicators', domain ?? 'all'],
    queryFn: () => api.get(domain ? `/indicators?domain=${encodeURIComponent(domain)}` : '/indicators'),
  });
}
