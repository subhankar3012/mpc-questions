export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
export const OCR_PDF_TIMEOUT_MS = 45_000;

export class FetchTimeoutError extends Error {
  public readonly timeoutMs: number;
  constructor(message: string, timeoutMs: number) {
    super(message);
    this.name = "FetchTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export interface FetchWithTimeoutInit extends RequestInit {
  timeoutMs?: number;
}

/**
 * Fetch wrapper enforcing an AbortController timeout (15s default, 45s for AI OCR / PDF)
 * while still honoring an optional caller-supplied AbortSignal.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: FetchWithTimeoutInit = {}
): Promise<Response> {
  const { timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, signal: callerSignal, ...rest } = init;
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const timerId =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    return await fetch(input, { ...rest, signal: controller.signal });
  } catch (err: any) {
    if (timedOut) {
      throw new FetchTimeoutError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and retry.`,
        timeoutMs
      );
    }
    throw err;
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    if (callerSignal) callerSignal.removeEventListener("abort", onCallerAbort);
  }
}
