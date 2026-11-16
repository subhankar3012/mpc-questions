/**
 * MPC Questions: Admin Authentication, Password Recovery & Password Change Service
 * 
 * Enforces:
 * - 12-character minimum strong password policy
 * - Client-side sliding-window rate limiting & abuse prevention
 * - Server-side Cloudflare Turnstile verification
 * - Generic, anti-enumeration responses for password reset requests
 * - Sanitized audit logging (zero secret, password, or token leakage)
 * - Safe session invalidation and re-authentication checks
 */

import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { logAdminAction } from "@/services/auditService";
import { checkClientRateLimit, recordActionAttempt } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { ADMIN_BASE_PATH, ADMIN_RESET_PASSWORD_PATH, SITE_URL } from "@/config/routes";
import { touchAdminActivity } from "@/hooks/useAdminSession";

export interface PasswordPolicyCheck {
  isValid: boolean;
  hasMinLength: boolean; // >= 12 chars
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
  errors: string[];
}

/**
 * Validates candidate password against strict 12-character administrative policy.
 */
export function validatePasswordPolicy(password: string): PasswordPolicyCheck {
  const hasMinLength = password.length >= 12;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  const errors: string[] = [];
  if (!hasMinLength) errors.push("Password must be at least 12 characters in length.");
  if (!hasUppercase) errors.push("Password must contain at least one uppercase letter (A-Z).");
  if (!hasLowercase) errors.push("Password must contain at least one lowercase letter (a-z).");
  if (!hasNumber) errors.push("Password must contain at least one number (0-9).");
  if (!hasSpecialChar) errors.push("Password must contain at least one special character (!@#$%^&*...).");

  // Basic check for obvious weak patterns
  const lower = password.toLowerCase();
  if (lower.includes("password") || lower.includes("admin123") || lower.includes("mpcquestions")) {
    errors.push("Password cannot contain obvious words or project identifiers.");
  }

  const isValid =
    hasMinLength &&
    hasUppercase &&
    hasLowercase &&
    hasNumber &&
    hasSpecialChar &&
    errors.length === 0;

  return {
    isValid,
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar,
    errors,
  };
}

export interface PasswordResetRequestResult {
  success: boolean;
  message: string;
  error?: string;
}

/**
 * Request password recovery email.
 * - Rate limited to 3 requests per 15 minutes.
 * - Server-side Turnstile verification enforced.
 * - Generic response returned regardless of account existence.
 */
export async function requestAdminPasswordReset(
  email: string,
  turnstileToken?: string
): Promise<PasswordResetRequestResult> {
  const sanitizedEmail = email.trim().toLowerCase();
  if (!sanitizedEmail || !sanitizedEmail.includes("@")) {
    return {
      success: false,
      message: "Please provide a valid administrator email address.",
      error: "INVALID_EMAIL",
    };
  }

  // 1. Sliding window rate limiting: max 3 requests per 15 minutes (900s)
  const rl = checkClientRateLimit("admin_pwd_reset_req", 3, 900);
  if (!rl.allowed) {
    return {
      success: false,
      message: `Too many password reset requests. Please wait ${rl.resetInSeconds} seconds before trying again.`,
      error: "RATE_LIMITED",
    };
  }

  // 2. Server-Side Turnstile Verification
  if (!turnstileToken) {
    return {
      success: false,
      message: "Please complete the security verification challenge before requesting a password reset.",
      error: "TURNSTILE_REQUIRED",
    };
  }

  const turnstileCheck = await verifyTurnstileToken(turnstileToken, "general");
  if (!turnstileCheck.success) {
    return {
      success: false,
      message: turnstileCheck.error || "Security verification challenge failed. Please try again.",
      error: "TURNSTILE_FAILED",
    };
  }

  recordActionAttempt("admin_pwd_reset_req");

  // Derive domain for safe audit log metadata (never log full private emails or secrets)
  const domain = sanitizedEmail.split("@")[1] || "unknown";

  try {
    // Dynamic origin aware: use window.location.origin in browser, or fallback to site URL
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : ((import.meta as any).env?.VITE_SITE_URL || SITE_URL || "https://mpcquestions.com");
    const cleanOrigin = origin.replace(/\/+$/, "");
    const redirectTo = `${cleanOrigin}${ADMIN_RESET_PASSWORD_PATH}`;

    // Trigger Supabase GoTrue recovery flow (clean redirect URL)
    const { error } = await supabase.auth.resetPasswordForEmail(sanitizedEmail, {
      redirectTo,
    });

    if (error) {
      console.warn("[adminAuthService] Password recovery request returned notice:", error.message);
    }

    // Always log audit event with sanitized domain only
    await logAdminAction({
      action: "PASSWORD_RESET_REQUESTED",
      metadata: { emailDomain: domain, route: ADMIN_RESET_PASSWORD_PATH },
    });

    // Strictly return generic response to prevent account enumeration
    return {
      success: true,
      message: "If an account matching that email address exists, a secure password recovery link has been dispatched.",
    };
  } catch (err: any) {
    console.error("[adminAuthService] Unexpected error during password reset request:", err);
    return {
      success: true, // Still return generic response on network/server error to prevent timing attacks
      message: "If an account matching that email address exists, a secure password recovery link has been dispatched.",
    };
  }
}

export interface CompletePasswordResetResult {
  success: boolean;
  message: string;
  error?: string;
}

/**
 * Complete password reset using active recovery session.
 * - Enforces 12-character strong password policy.
 * - Rates limits reset attempts to 5 per 15 minutes.
 * - Invalidation: signs out immediately after updating password to eliminate the recovery session.
 */
export async function completeAdminPasswordReset(
  newPassword: string,
  confirmPassword: string,
  confirmedEmail?: string
): Promise<CompletePasswordResetResult> {
  // 1. Check rate limiting
  const rl = checkClientRateLimit("admin_pwd_reset_complete", 5, 900);
  if (!rl.allowed) {
    return {
      success: false,
      message: `Too many attempts. Please wait ${rl.resetInSeconds} seconds before trying again.`,
      error: "RATE_LIMITED",
    };
  }

  // 2. Validate passwords match
  if (newPassword !== confirmPassword) {
    return {
      success: false,
      message: "New password and confirmation password do not match.",
      error: "PASSWORD_MISMATCH",
    };
  }

  // 3. Validate strong password policy
  const policy = validatePasswordPolicy(newPassword);
  if (!policy.isValid) {
    return {
      success: false,
      message: policy.errors[0] || "Password does not satisfy administrative security requirements.",
      error: "WEAK_PASSWORD",
    };
  }

  recordActionAttempt("admin_pwd_reset_complete");

  try {
    // 4. Verify recovery session exists
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionUser = sessionData?.session?.user;
    if (!sessionData?.session || !sessionUser?.email) {
      await logAdminAction({
        action: "INVALID_RECOVERY_ATTEMPT",
        metadata: { reason: "No active recovery session present" },
      });
      return {
        success: false,
        message: "Your password reset session is invalid or has expired. Please request a new recovery link.",
        error: "NO_ACTIVE_SESSION",
      };
    }

    // 5. Strict Email Ownership Check: Ensure the link is used strictly for the email that requested it
    if (confirmedEmail) {
      const normalizedConfirmed = confirmedEmail.trim().toLowerCase();
      const normalizedSession = sessionUser.email.trim().toLowerCase();
      if (normalizedConfirmed !== normalizedSession) {
        await logAdminAction({
          action: "RECOVERY_EMAIL_MISMATCH",
          metadata: { attemptedEmail: normalizedConfirmed, sessionEmail: normalizedSession },
        });
        return {
          success: false,
          message: `Security verification failed. This recovery link was dispatched strictly for ${normalizedSession} and cannot be used for ${normalizedConfirmed}.`,
          error: "EMAIL_MISMATCH",
        };
      }
    }

    // 6. Strict 10-Minute Expiration Verification (600 seconds)
    const recoverySentAt = sessionUser.recovery_sent_at;
    if (recoverySentAt) {
      const elapsedSeconds = (Date.now() - new Date(recoverySentAt).getTime()) / 1000;
      if (elapsedSeconds > 600) {
        await logAdminAction({
          action: "RECOVERY_LINK_EXPIRED_10M",
          metadata: { elapsedSeconds: Math.round(elapsedSeconds), email: sessionUser.email },
        });
        await supabase.auth.signOut({ scope: "global" }).catch(() => {});
        return {
          success: false,
          message: "This password recovery link has expired (10-minute security window exceeded). Please request a fresh reset link.",
          error: "LINK_EXPIRED_10M",
        };
      }
    }

    // 7. Authoritative Server-Side Admin Check via SECURITY DEFINER RPC
    const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", {
      lookup_uid: sessionUser.id,
    });
    if (rpcError || !isAdmin) {
      await logAdminAction({
        action: "UNAUTHORIZED_PASSWORD_UPDATE_ATTEMPT",
        metadata: { userId: sessionUser.id },
      });
      await supabase.auth.signOut({ scope: "global" }).catch(() => {});
      return {
        success: false,
        message: "Access Denied: Account is not an authorized administrator.",
        error: "UNAUTHORIZED",
      };
    }

    // 8. Update user password in Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      await logAdminAction({
        action: "PASSWORD_RESET_FAILED",
        metadata: { reason: updateError.message },
      });
      return {
        success: false,
        message: updateError.message || "Failed to update password. Please request a fresh reset link.",
        error: "UPDATE_FAILED",
      };
    }

    // 6. Audit log successful reset
    await logAdminAction({
      action: "PASSWORD_RESET_COMPLETED",
      metadata: { status: "success" },
    });

    // 7. Full invalidation: sign out of recovery session so it cannot be reused
    await supabase.auth.signOut({ scope: "global" }).catch(() => {});

    return {
      success: true,
      message: "Password reset successful! You may now sign in to the Administrative Command Center with your new credentials.",
    };
  } catch (err: any) {
    console.error("[adminAuthService] Error in completeAdminPasswordReset:", err);
    return {
      success: false,
      message: "An unexpected error occurred while resetting your password. Please try again.",
      error: "INTERNAL_ERROR",
    };
  }
}

export interface ChangePasswordResult {
  success: boolean;
  message: string;
  error?: string;
}

/**
 * Change password for currently logged-in administrator.
 * - Re-authenticates with current password to prevent unauthorized changes from hijacked sessions.
 * - Enforces 12-character strong password policy.
 * - Ensures new password !== current password.
 * - Revokes other sessions via `signOut({ scope: 'others' })`.
 * - Records sanitized audit log.
 */
export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string
): Promise<ChangePasswordResult> {
  // 1. Rate limiting: max 5 attempts per 15 minutes
  const rl = checkClientRateLimit("admin_pwd_change", 5, 900);
  if (!rl.allowed) {
    return {
      success: false,
      message: `Too many password change attempts. Please wait ${rl.resetInSeconds} seconds.`,
      error: "RATE_LIMITED",
    };
  }

  // 2. Confirmation match check
  if (newPassword !== confirmNewPassword) {
    return {
      success: false,
      message: "New password and confirm password do not match.",
      error: "PASSWORD_MISMATCH",
    };
  }

  // 3. New password !== current password
  if (currentPassword === newPassword) {
    return {
      success: false,
      message: "New password cannot be identical to your current password.",
      error: "PASSWORD_IDENTICAL",
    };
  }

  // 4. Policy validation
  const policy = validatePasswordPolicy(newPassword);
  if (!policy.isValid) {
    return {
      success: false,
      message: policy.errors[0] || "New password does not meet security requirements.",
      error: "WEAK_PASSWORD",
    };
  }

  // 5. Get current session
  const { data: sessionData } = await supabase.auth.getSession();
  const currentSession = sessionData?.session;
  if (!currentSession?.user?.email) {
    return {
      success: false,
      message: "No active administrator session found. Please sign in again.",
      error: "UNAUTHENTICATED",
    };
  }

  recordActionAttempt("admin_pwd_change");

  try {
    // 6. Re-authenticate with current credentials to ensure caller is legitimate account owner.
    // Use an isolated ephemeral client so the user's active AAL2 session, MFA status,
    // and global auth listener are NOT modified or disrupted.
    const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL || "";
    const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || "";
    const ephemeralClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    const { error: reauthError } = await ephemeralClient.auth.signInWithPassword({
      email: currentSession.user.email,
      password: currentPassword,
    });

    if (reauthError) {
      await logAdminAction({
        action: "REAUTHENTICATION_FAILED",
        metadata: { reason: "Invalid current password provided during password change" },
      });
      return {
        success: false,
        message: "Current password is incorrect. Please verify your credentials.",
        error: "INVALID_CURRENT_PASSWORD",
      };
    }

    // 7. Update password via Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      await logAdminAction({
        action: "PASSWORD_CHANGE_FAILED",
        metadata: { reason: updateError.message },
      });
      return {
        success: false,
        message: updateError.message || "Failed to update password. Please try again.",
        error: "UPDATE_FAILED",
      };
    }

    // 8. Revoke all other active sessions across devices
    try {
      await supabase.auth.signOut({ scope: "others" });
    } catch {
      // ignore non-fatal scope errors
    }

    // 9. Touch admin activity timestamp so current session remains active
    touchAdminActivity();

    // 10. Audit log
    await logAdminAction({
      action: "PASSWORD_CHANGED",
      metadata: { scope: "others_revoked" },
    });

    return {
      success: true,
      message: "Administrator password updated successfully. All other active sessions have been revoked.",
    };
  } catch (err: any) {
    console.error("[adminAuthService] Error in changeAdminPassword:", err);
    await logAdminAction({
      action: "PASSWORD_CHANGE_FAILED",
      metadata: { reason: err.message || "Unknown error" },
    });
    return {
      success: false,
      message: "An unexpected error occurred while changing your password.",
      error: "INTERNAL_ERROR",
    };
  }
}
