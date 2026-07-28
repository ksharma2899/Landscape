export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface OpenAiToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: OpenAiToolCall[];
  tool_call_id?: string;
}

const PLACEHOLDER_KEY_PREFIX = 'REPLACE_ME';

export function isOpenAiConfigured(): boolean {
  const key = process.env.OPENAI_API_KEY;
  return Boolean(key && !key.startsWith(PLACEHOLDER_KEY_PREFIX));
}

export class OpenAiNotConfiguredError extends Error {
  constructor() {
    super('OPENAI_API_KEY not configured');
    this.name = 'OpenAiNotConfiguredError';
  }
}

/**
 * Raw chat-completions call that can optionally pass `tools` (OpenAI function
 * calling) and returns the full message (content + tool_calls) rather than
 * just text — callers that need to execute a tool call and continue the
 * conversation need the tool_calls array, not just a flattened string.
 */
async function chatCompletionRaw(systemPrompt: string, messages: OpenAiMessage[], tools?: unknown[]): Promise<OpenAiMessage> {
  if (!isOpenAiConfigured()) {
    throw new OpenAiNotConfiguredError();
  }

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      ...(tools ? { tools } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI request failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as { choices: { message: OpenAiMessage }[] };
  return data.choices[0]?.message ?? { role: 'assistant', content: '' };
}

export async function chatCompletion(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
  const message = await chatCompletionRaw(systemPrompt, messages);
  return message.content ?? '';
}

/**
 * One round of tool-enabled chat: returns the raw message so the caller can
 * inspect tool_calls, execute them for real, and continue the conversation by
 * appending the results as 'tool' role messages before calling again.
 */
export async function chatCompletionWithTools(systemPrompt: string, messages: OpenAiMessage[], tools: unknown[]): Promise<OpenAiMessage> {
  return chatCompletionRaw(systemPrompt, messages, tools);
}

interface ResponsesApiOutputItem {
  type: string;
  content?: { type: string; text?: string }[];
}

/**
 * OpenAI's Responses API (POST /v1/responses, verified against
 * https://developers.openai.com/api/docs/guides/migrate-to-responses on
 * 2026-07-26) — used for the GDP tab's grounded research/extraction calls
 * (benchmark values, monetization datapoints, population estimates), each fed
 * source text retrieved via Tinyfish. `instructions` is the system-prompt
 * equivalent; `input` is the single user turn. The raw HTTP response has no
 * top-level "output_text" field (that's an SDK-only convenience) — the text
 * is walked out of output[].content[].text manually here.
 */
export async function respond(instructions: string, input: string): Promise<string> {
  if (!isOpenAiConfigured()) {
    throw new OpenAiNotConfiguredError();
  }

  const model = process.env.OPENAI_RESPONSES_MODEL || 'gpt-5.6';

  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model, instructions, input }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI Responses request failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as { output: ResponsesApiOutputItem[] };
  const message = data.output?.find((o) => o.type === 'message');
  const textItem = message?.content?.find((c) => c.type === 'output_text');
  return textItem?.text ?? '';
}
