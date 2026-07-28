import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Domain,
  GdpFactor,
  GdpFactorSuggestion,
  GdpIndicator,
  GdpIndicatorSuggestion,
  GdpMacroSettings,
} from '@landscape/shared';
import { api } from './client';

export function useGdpMacro() {
  return useQuery<GdpMacroSettings>({
    queryKey: ['gdp-macro'],
    queryFn: () => api.get('/gdp/macro'),
  });
}

export function useUpdateGdpMacro() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: { gdpToday?: number; gdpProjection2047?: number; gdpPerCapita2047?: number }) =>
      api.patch<GdpMacroSettings>('/gdp/macro', patch),
    onSuccess: (data, patch) => {
      queryClient.setQueryData(['gdp-macro'], data);
      // gdpPerCapita2047 feeds every indicator's monetized value — the backend
      // recomputed them all, so every domain's factor cache is now stale.
      if (patch.gdpPerCapita2047 !== undefined) queryClient.invalidateQueries({ queryKey: ['gdp-factors'] });
    },
  });
}

export function useResearchGdpPerCapita() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<GdpMacroSettings>('/gdp/macro/research-gdp-per-capita'),
    onSuccess: (data) => {
      queryClient.setQueryData(['gdp-macro'], data);
      queryClient.invalidateQueries({ queryKey: ['gdp-factors'] });
    },
  });
}

export function useGdpFactors(domain: Domain) {
  return useQuery<GdpFactor[]>({
    queryKey: ['gdp-factors', domain],
    queryFn: () => api.get(`/gdp/factors?domain=${encodeURIComponent(domain)}`),
  });
}

function updateFactorsCache(queryClient: ReturnType<typeof useQueryClient>, domain: Domain, updater: (factors: GdpFactor[]) => GdpFactor[]) {
  queryClient.setQueryData<GdpFactor[]>(['gdp-factors', domain], (old) => updater(old ?? []));
}

export function useCreateFactor(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; rationale?: string | null; aiSourced?: boolean }) =>
      api.post<GdpFactor>('/gdp/factors', { domain, name: input.name, rationale: input.rationale ?? null, aiSourced: input.aiSourced ?? false }),
    onSuccess: (factor) => updateFactorsCache(queryClient, domain, (factors) => [...factors, factor]),
  });
}

export function useSuggestFactors() {
  return useMutation({
    mutationFn: (domain: Domain) => api.post<{ suggestions: GdpFactorSuggestion[] }>('/gdp/factors/suggest', { domain }).then((r) => r.suggestions),
  });
}

export function useUpdateFactor(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: { name?: string; rationale?: string | null } }) =>
      api.patch(`/gdp/factors/${id}`, patch),
    onSuccess: (_data, { id, patch }) =>
      updateFactorsCache(queryClient, domain, (factors) => factors.map((f) => (f.id === id ? { ...f, ...patch } : f))),
  });
}

export function useDeleteFactor(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/gdp/factors/${id}`),
    onSuccess: (_data, id) => updateFactorsCache(queryClient, domain, (factors) => factors.filter((f) => f.id !== id)),
  });
}

export function useCreateIndicator(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ factorId, name, unit, aiSourced }: { factorId: number; name: string; unit: string; aiSourced?: boolean }) =>
      api.post<GdpIndicator>(`/gdp/factors/${factorId}/indicators`, { name, unit, aiSourced: aiSourced ?? false }),
    onSuccess: (indicator, { factorId }) =>
      updateFactorsCache(queryClient, domain, (factors) =>
        factors.map((f) => (f.id === factorId ? { ...f, indicators: [...f.indicators, indicator] } : f))
      ),
  });
}

export function useSuggestIndicators() {
  return useMutation({
    mutationFn: ({ factorId, domain, factorName }: { factorId: number; domain: Domain; factorName: string }) =>
      api
        .post<{ suggestions: GdpIndicatorSuggestion[] }>(`/gdp/factors/${factorId}/indicators/suggest`, { domain, factorName })
        .then((r) => r.suggestions),
  });
}

export interface IndicatorPatchInput {
  name?: string;
  unit?: string;
  finalized?: boolean;
  current?: { value?: number | null; sourceName?: string | null; sourceUrl?: string | null };
  expected?: { value?: number | null; sourceName?: string | null; sourceUrl?: string | null };
  potential?: { value?: number | null; sourceName?: string | null; sourceUrl?: string | null; benchmarkCountry?: string | null };
  targetPopulationDescription?: string | null;
  eligiblePopulation?: { value?: number | null; sourceName?: string | null; sourceUrl?: string | null };
  careerDurationYears?: number;
  monetizedValueOverride?: number | null;
  monetizedValueIsOverridden?: boolean;
}

export function useUpdateIndicator(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: IndicatorPatchInput }) => api.patch<GdpIndicator>(`/gdp/indicators/${id}`, patch),
    onSuccess: (indicator) =>
      updateFactorsCache(queryClient, domain, (factors) =>
        factors.map((f) => ({ ...f, indicators: f.indicators.map((ind) => (ind.id === indicator.id ? indicator : ind)) }))
      ),
  });
}

export function useDeleteIndicator(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; factorId: number }) => api.delete(`/gdp/indicators/${id}`),
    onSuccess: (_data, { id, factorId }) =>
      updateFactorsCache(queryClient, domain, (factors) =>
        factors.map((f) => (f.id === factorId ? { ...f, indicators: f.indicators.filter((ind) => ind.id !== id) } : f))
      ),
  });
}

export function useFinalizeIndicators(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (indicatorIds: number[]) =>
      api.post<{ succeeded: number[]; failed: { id: number; error: string }[] }>('/gdp/indicators/finalize', { domain, indicatorIds }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gdp-factors', domain] }),
  });
}

export function useResearchPopulation(domain: Domain) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.post<GdpIndicator>(`/gdp/indicators/${id}/research-population`),
    onSuccess: (indicator) =>
      updateFactorsCache(queryClient, domain, (factors) =>
        factors.map((f) => ({ ...f, indicators: f.indicators.map((ind) => (ind.id === indicator.id ? indicator : ind)) }))
      ),
  });
}

export function useGdpNarrative() {
  return useMutation({
    mutationFn: ({ domain, factorName }: { domain: Domain; factorName?: string | null }) =>
      api.post<{ narrative: string }>('/gdp/narrative', { domain, factorName: factorName ?? null }).then((r) => r.narrative),
  });
}
