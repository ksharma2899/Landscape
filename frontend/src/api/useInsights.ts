import { useMutation, useQuery } from '@tanstack/react-query';
import type { GdpChatMessage } from '@landscape/shared';
import { api } from './client';

export function useInsightsStatus() {
  return useQuery<{ configured: boolean }>({
    queryKey: ['insights-status'],
    queryFn: () => api.get('/insights/status'),
  });
}

export interface InsightsChatRequest {
  domain: string | null;
  indicatorIds: string[];
  stateLgdCodes: string[];
  periods: string[];
  messages: GdpChatMessage[];
}

async function postChat(payload: InsightsChatRequest): Promise<string> {
  const res = await fetch('/api/insights/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `Request failed: ${res.status}`);
  return body.reply as string;
}

export function useInsightsChat() {
  return useMutation({
    mutationFn: (payload: InsightsChatRequest) => postChat(payload),
  });
}
