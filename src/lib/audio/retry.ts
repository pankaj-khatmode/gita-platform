import { ProviderError } from "./types";

/** Retries rate-limit, server and network errors with exponential backoff; other errors fail at once. */
export async function withRetry<T>(fn: () => Promise<T>, { attempts = 4, baseMs = 1000, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)) } = {}): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const retryable = e instanceof ProviderError ? e.retryable : e instanceof TypeError; // fetch network failure
      if (!retryable || i === attempts - 1) break;
      await sleep(baseMs * 2 ** i);
    }
  }
  throw last;
}
