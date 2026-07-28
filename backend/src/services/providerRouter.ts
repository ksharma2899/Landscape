/**
 * Thin wrapper around the existing provider clients (openai.ts, deepseek.ts,
 * tinyfish.ts) — timeouts/structured errors so a hung provider call can't
 * hang the whole chat turn, and a lightweight in-process call log feeding
 * the audit endpoint's "provider calls made" field. Task->provider selection
 * itself stays where it already lives (gdpFactorsService's reasoningChat/
 * research helpers) — this module doesn't duplicate that logic, it bounds
 * and records it.
 */

export class ProviderTimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'ProviderTimeoutError';
  }
}

export const PROVIDER_TIMEOUTS_MS = {
  reasoning: 30_000,
  research: 60_000,
} as const;

export async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProviderTimeoutError(label, ms)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

export type ProviderName = 'openai' | 'deepseek' | 'tinyfish';

export interface ProviderCallRecord {
  task: string;
  provider: ProviderName;
  at: string;
}

// Bounded ring buffer — an in-process log for the audit endpoint's "provider
// calls made" field, not a durable store (a process restart clears it, which
// is fine: the audit reflects calls made during the current server's up-time).
const MAX_LOG_ENTRIES = 200;
const callLog: ProviderCallRecord[] = [];

export function logProviderCall(task: string, provider: ProviderName): void {
  callLog.push({ task, provider, at: new Date().toISOString() });
  if (callLog.length > MAX_LOG_ENTRIES) callLog.shift();
}

export function getRecentProviderCalls(limit = 20): ProviderCallRecord[] {
  return callLog.slice(-limit);
}
