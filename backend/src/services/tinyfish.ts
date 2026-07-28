import { withRetry } from './retry.js';

const PLACEHOLDER_KEY_PREFIX = 'REPLACE_ME';

export function isTinyfishConfigured(): boolean {
  const key = process.env.TINYFISH_API_KEY;
  return Boolean(key && !key.startsWith(PLACEHOLDER_KEY_PREFIX));
}

export class TinyfishNotConfiguredError extends Error {
  constructor() {
    super('TINYFISH_API_KEY not configured');
    this.name = 'TinyfishNotConfiguredError';
  }
}

export interface TinyfishSearchResult {
  position: number;
  siteName: string;
  title: string;
  snippet: string;
  url: string;
}

export interface TinyfishFetchResult {
  url: string;
  finalUrl: string;
  title: string | null;
  description: string | null;
  publishedDate: string | null;
  text: string;
}

/**
 * Thin wrappers around TinyFish's Search and Fetch APIs (verified against
 * https://docs.tinyfish.ai/openapi/search.json and .../fetch.json on
 * 2026-07-26). Neither endpoint returns a single "here's the statistic you
 * asked for" value — they return raw ranked web results / page content. The
 * "research a benchmark value" orchestration (search -> fetch top result ->
 * ask DeepSeek to extract the number) lives in gdpFactorsService.ts, not here,
 * matching how gdpService.ts keeps prompt/orchestration logic out of openai.ts.
 */
export async function tinyfishSearch(query: string): Promise<TinyfishSearchResult[]> {
  if (!isTinyfishConfigured()) {
    throw new TinyfishNotConfiguredError();
  }

  return withRetry(async () => {
    const url = new URL('https://api.search.tinyfish.ai/');
    url.searchParams.set('query', query);

    const res = await fetch(url, {
      headers: { 'X-API-Key': process.env.TINYFISH_API_KEY! },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Tinyfish search failed (${res.status}): ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      results: { position: number; site_name: string; title: string; snippet: string; url: string }[];
    };

    return data.results.map((r) => ({
      position: r.position,
      siteName: r.site_name,
      title: r.title,
      snippet: r.snippet,
      url: r.url,
    }));
  });
}

export async function tinyfishFetch(urls: string[]): Promise<TinyfishFetchResult[]> {
  if (!isTinyfishConfigured()) {
    throw new TinyfishNotConfiguredError();
  }

  return withRetry(async () => {
    const res = await fetch('https://api.fetch.tinyfish.ai/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': process.env.TINYFISH_API_KEY!,
      },
      body: JSON.stringify({ urls, format: 'markdown' }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Tinyfish fetch failed (${res.status}): ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      results: { url: string; final_url: string; title: string | null; description: string | null; published_date: string | null; text: string }[];
    };

    return data.results.map((r) => ({
      url: r.url,
      finalUrl: r.final_url,
      title: r.title,
      description: r.description,
      publishedDate: r.published_date,
      text: r.text,
    }));
  });
}
