import { supabase } from "@/lib/supabase";

export interface MfaFactorInfo {
  id: string;
  factorType: string;
  status: "verified" | "unverified";
  friendlyName?: string;
  createdAt: string;
}

export interface MfaEnrollmentResponse {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

export interface MfaRequirementStatus {
  isMfaEnforced: boolean;
  factorId?: string;
  currentLevel: string | null;
  nextLevel: string | null;
}

/**
 * Checks whether the current admin session is subject to MFA step-up verification.
 * If user has a verified TOTP factor and the current session is not at AAL2, returns isMfaEnforced = true.
 */
export async function checkMfaRequirement(): Promise<MfaRequirementStatus> {
  try {
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: factorsData } = await supabase.auth.mfa.listFactors();

    const verifiedTotp =
      (factorsData?.totp && factorsData.totp.length > 0)
        ? factorsData.totp[0]
        : (factorsData?.all || []).find(
            (f: any) =>
              (f.factor_type === "totp" || f.factorType === "totp") &&
              f.status === "verified"
          );

    const hasVerifiedTotp = Boolean(verifiedTotp);
    const currentLevel = aalData?.currentLevel || null;
    const nextLevel = aalData?.nextLevel || null;

    // If current session has already achieved AAL2, MFA verification is already complete!
    if (currentLevel === "aal2") {
      return {
        isMfaEnforced: false,
        factorId: verifiedTotp?.id,
        currentLevel,
        nextLevel,
      };
    }

    // MFA is only enforced if the user actually has a verified TOTP factor AND is at AAL1
    const isMfaEnforced =
      hasVerifiedTotp && (currentLevel === "aal1" || nextLevel === "aal2" || !currentLevel);

    return {
      isMfaEnforced,
      factorId: verifiedTotp?.id,
      currentLevel,
      nextLevel,
    };
  } catch (err) {
    console.warn("[mfaService] checkMfaRequirement failed:", err);
    return { isMfaEnforced: false, currentLevel: null, nextLevel: null };
  }
}

/**
 * Fetch all enrolled MFA factors for the current logged-in admin.
 */
export async function getMfaFactors(): Promise<{
  factors: MfaFactorInfo[];
  hasVerifiedTotp: boolean;
}> {
  try {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error || !data) {
      return { factors: [], hasVerifiedTotp: false };
    }

    const factors: MfaFactorInfo[] = (data.all || []).map((f: any) => ({
      id: f.id,
      factorType: f.factor_type || f.factorType || "totp",
      status: f.status,
      friendlyName: f.friendly_name || f.friendlyName || "Authenticator App",
      createdAt: f.created_at || f.createdAt || new Date().toISOString(),
    }));

    const hasVerifiedTotp =
      (data.totp && data.totp.length > 0) ||
      factors.some((f) => f.factorType === "totp" && f.status === "verified");

    return { factors, hasVerifiedTotp };
  } catch (err) {
    console.warn("[mfaService] Failed to query MFA factors:", err);
    return { factors: [], hasVerifiedTotp: false };
  }
}

/**
 * Start TOTP Authenticator enrollment.
 * Automatically cleans up any stale unverified factors before starting a new enrollment.
 * Returns factorId, QR code SVG data/URL, and secret text.
 */
export async function enrollMfaTotp(
  friendlyName = "MPC Questions Admin"
): Promise<MfaEnrollmentResponse | null> {
  try {
    // Clean up stale unverified factors to avoid duplication
    const { data: existing } = await supabase.auth.mfa.listFactors();
    if (existing?.all) {
      for (const factor of existing.all) {
        if (factor.status === "unverified") {
          await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => {});
        }
      }
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName,
    });

    if (error || !data) {
      throw new Error(error?.message || "Failed to initiate MFA enrollment.");
    }

    return {
      factorId: data.id,
      qrCode: data.totp?.qr_code || "",
      secret: data.totp?.secret || "",
      uri: data.totp?.uri || "",
    };
  } catch (err) {
    console.warn("[mfaService] enrollMfaTotp error:", err);
    throw err;
  }
}

/**
 * Challenge and verify an enrolled MFA factor code.
 */
export async function verifyMfaChallenge(
  factorId: string,
  code: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: code.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to verify authenticator code." };
  }
}

/**
 * Remove / unenroll an MFA factor.
 */
export async function unenrollMfaFactor(
  factorId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.auth.mfa.unenroll({
      factorId,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to remove authenticator." };
  }
}
