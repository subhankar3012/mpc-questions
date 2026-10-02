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
  action: "upload" | "donation" | "report" | "general" = "general"
): Promise<TurnstileVerifyResult> {
  if (!token) {
    return {
      success: false,
      error: "Please complete the security check before submitting.",
    };
  }

  try {
    const res = await fetch(`${WORKER_URL}/verify-turnstile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token, action }),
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
    console.error("[Turnstile] verification network error:", err);
    return {
      success: false,
      error:
        "Security verification service temporarily unreachable. Please check your network connection.",
    };
  }
}
