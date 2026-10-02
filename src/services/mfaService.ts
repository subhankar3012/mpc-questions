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

    const hasVerifiedTotp = factors.some(
      (f) => f.factorType === "totp" && f.status === "verified"
    );

    return { factors, hasVerifiedTotp };
  } catch (err) {
    console.warn("[mfaService] Failed to query MFA factors:", err);
    return { factors: [], hasVerifiedTotp: false };
  }
}

/**
 * Start TOTP Authenticator enrollment.
 * Returns factorId, QR code SVG data/URL, and secret text.
 */
export async function enrollMfaTotp(
  friendlyName = "MPC Questions Admin"
): Promise<MfaEnrollmentResponse | null> {
  try {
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
