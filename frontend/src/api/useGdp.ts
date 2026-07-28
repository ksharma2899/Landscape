import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Domain, GdpChatMessage, GdpReference } from '@landscape/shared';
import { api } from './client';

export function useGdpReference() {
  return useQuery<GdpReference>({
    queryKey: ['gdp-reference'],
    queryFn: () => api.get('/gdp/reference'),
    staleTime: Infinity,
  });
}

export function useGdpStatus() {
  return useQuery<{ configured: boolean }>({
    queryKey: ['gdp-status'],
    queryFn: () => api.get('/gdp/status'),
  });
}

interface GdpChatResponse {
  reply: string;
  /** True when the assistant actually created/edited/deleted a factor, indicator, or macro setting this turn. */
  changed: boolean;
}

async function postChat(domain: Domain, messages: GdpChatMessage[]): Promise<GdpChatResponse> {
  const res = await fetch('/api/gdp/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ domain, messages }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `Request failed: ${res.status}`);
  return body as GdpChatResponse;
}

/** The chat can directly edit factors/indicators/macro settings via tool calls — when it does, the rest of the page's cached data needs to refetch. */
export function useGdpChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ domain, messages }: { domain: Domain; messages: GdpChatMessage[] }) => postChat(domain, messages),
    onSuccess: (data) => {
      if (data.changed) {
        queryClient.invalidateQueries({ queryKey: ['gdp-factors'] });
        queryClient.invalidateQueries({ queryKey: ['gdp-macro'] });
      }
    },
  });
}
