/**
 * Small retry helper for external API calls that can transiently fail
 * (network blips, rate limits). Callers still see a single rejected promise
 * on final failure — the calling service decides how to fail gracefully
 * (e.g. leaving a cell editable-but-empty) rather than this helper hiding errors.
 */
export async function withRetry<T>(fn: () => Promise<T>, opts: { retries?: number; backoffMs?: number } = {}): Promise<T> {
  const retries = opts.retries ?? 2;
  const backoffMs = opts.backoffMs ?? 300;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}
