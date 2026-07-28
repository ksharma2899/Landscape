import { withRetry } from './retry.js';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface DeepSeekToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: DeepSeekToolCall[];
  tool_call_id?: string;
}

const PLACEHOLDER_KEY_PREFIX = 'REPLACE_ME';

export function isDeepSeekConfigured(): boolean {
  const key = process.env.DEEPSEEK_API_KEY;
  return Boolean(key && !key.startsWith(PLACEHOLDER_KEY_PREFIX));
}

export class DeepSeekNotConfiguredError extends Error {
  constructor() {
    super('DEEPSEEK_API_KEY not configured');
    this.name = 'DeepSeekNotConfiguredError';
  }
}

const WEB_SEARCH_TOOL = {
  type: 'function' as const,
  function: {
    name: 'web_search',
    description: 'Search the web for real-time information',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'The search query' } },
      required: ['query'],
    },
  },
};

/**
 * Thin wrapper around DeepSeek's OpenAI-compatible chat completions endpoint
 * (verified against https://api-docs.deepseek.com/ on 2026-07-26). Model
 * defaults to deepseek-v4-flash — the legacy "deepseek-chat"/"deepseek-reasoner"
 * aliases retire 2026-07-24, so this project uses the current names directly.
 */
async function callDeepSeek(systemPrompt: string, messages: DeepSeekMessage[], tools?: unknown[]): Promise<DeepSeekMessage> {
  const model = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash';

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      ...(tools ? { tools } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`DeepSeek request failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as { choices: { message: DeepSeekMessage }[] };
  return data.choices[0]?.message ?? { role: 'assistant', content: '' };
}

export async function deepSeekChat(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
  if (!isDeepSeekConfigured()) {
    throw new DeepSeekNotConfiguredError();
  }

  return withRetry(async () => {
    const message = await callDeepSeek(systemPrompt, messages);
    return message.content ?? '';
  });
}

/**
 * DeepSeek-driven research: DeepSeek plans its own `web_search` tool call
 * (rather than us hardcoding the query) via one round of function calling;
 * `executeSearch` runs that query for real (Tinyfish, in this project) and
 * the result is fed back so DeepSeek can synthesize the final answer grounded
 * in it. This is the "reasoning: DeepSeek / research: Tinyfish" pairing —
 * DeepSeek never touches the network itself, it only decides what to search
 * for and reads back what was found. Falls straight through to the plain
 * reply if DeepSeek judges no search is needed.
 */
export async function deepSeekResearch(
  systemPrompt: string,
  userPrompt: string,
  executeSearch: (query: string) => Promise<string>
): Promise<string> {
  if (!isDeepSeekConfigured()) {
    throw new DeepSeekNotConfiguredError();
  }

  return withRetry(async () => {
    const messages: DeepSeekMessage[] = [{ role: 'user', content: userPrompt }];
    const planned = await callDeepSeek(systemPrompt, messages, [WEB_SEARCH_TOOL]);

    const toolCall = planned.tool_calls?.[0];
    if (!toolCall) return planned.content ?? '';

    const { query } = JSON.parse(toolCall.function.arguments) as { query: string };
    const searchResult = await executeSearch(query);

    const synthesized = await callDeepSeek(systemPrompt, [
      ...messages,
      { role: 'assistant', content: planned.content, tool_calls: planned.tool_calls },
      { role: 'tool', content: searchResult, tool_call_id: toolCall.id },
    ]);
    return synthesized.content ?? '';
  });
}
