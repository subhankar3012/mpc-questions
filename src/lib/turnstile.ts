/**
 * MPC Questions - Cloudflare Turnstile Client
 * Validates Turnstile tokens with backend Worker for abuse protection
 */

const WORKER_URL =
  (import.meta as any).env?.VITE_R2_WORKER_URL ||
  "https://mpc-r2-upload.subhankardas1534.workers.dev";

export interface TurnstileVerifyResult {
  success: boolean;
  action?: string;
  error?: string;
}

/**
 * Verifies a Turnstile response token with the server-side Cloudflare Worker.
 */
export async function verifyTurnstileToken(
  token: string,
  action: "upload" | "donation" | "report" | "general" = "general",
  signal?: AbortSignal
): Promise<TurnstileVerifyResult> {
  if (!token) {
    return {
      success: false,
      error: "Please complete the security check before submitting.",
    };
  }

  if (signal?.aborted) {
    return {
      success: false,
      error: "Security verification was cancelled.",
    };
  }

  try {
    // 20-second timeout if caller did not supply a signal
    const timeoutSignal = AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined;
    const effectiveSignal = signal || timeoutSignal;

    const res = await fetch(`${WORKER_URL}/verify-turnstile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token, action }),
      signal: effectiveSignal,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      return {
        success: false,
        error:
          data.error ||
          "Human verification failed. Please complete the security challenge and try again.",
      };
    }

    return {
      success: true,
      action: data.action,
    };
  } catch (err: any) {
    if (err?.name === "AbortError" || signal?.aborted) {
      return {
        success: false,
        error: "Verification request cancelled.",
      };
    }
    if (err?.name === "TimeoutError") {
      return {
        success: false,
        error: "Security verification timed out. Please check your connection and try again.",
      };
    }
    console.error("[Turnstile] verification network error:", err);
    return {
      success: false,
      error:
        "Security verification service temporarily unreachable. Please check your network connection.",
    };
  }
}
