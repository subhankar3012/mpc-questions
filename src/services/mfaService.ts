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

function validFactors(value: unknown): boolean {
  return Array.isArray(value) && value.every(f =>
    typeof f?.id === "string" && f.id.length > 0 &&
    typeof f.factor_type === "string" && ["verified", "unverified"].includes(f.status));
}

export interface MfaRequirementStatus {
  state: "verified" | "unenrolled" | "challenge";
  isMfaEnforced: boolean;
  factorId?: string;
  choices?: {id:string; label:string}[];
  currentLevel: string | null;
  nextLevel: string | null;
}

/**
 * Checks whether the current admin session is subject to MFA step-up verification.
 * If user has a verified TOTP factor and the current session is not at AAL2, returns isMfaEnforced = true.
 */
export async function checkMfaRequirement(): Promise<MfaRequirementStatus> {
  try {
    const { data: levels, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
    if (error || factorError || !levels || !factors || !validFactors(factors.all)) throw new Error();
    const { currentLevel, nextLevel } = levels;
    const verified = factors.all.filter(f => f.status === "verified");
    const choices = verified.filter(f => f.factor_type === "totp").map((f,i) => ({
      id:f.id, label:f.friendly_name || "Authenticator " + (i+1),
    }));
    const totp = choices[0];
    if (currentLevel === "aal2" && nextLevel === "aal2" && totp?.id &&
        levels.currentAuthenticationMethods?.some(entry => typeof entry === "object" && entry !== null && entry.method === "totp"))
      return { state: "verified", isMfaEnforced: false, choices, factorId: totp?.id, currentLevel, nextLevel };
    if (currentLevel === "aal1" && nextLevel === "aal1" && !verified.length)
      return { state: "unenrolled", isMfaEnforced: false, currentLevel, nextLevel };
    if (currentLevel === "aal1" && nextLevel === "aal2" && totp?.id)
      return { state: "challenge", isMfaEnforced: true, choices, factorId: totp.id, currentLevel, nextLevel };
  } catch {
    // No session details or provider errors in browser logs.
  }
  throw new Error("Could not verify MFA. Sign in again to retry.");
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
    if (error || !data || !validFactors(data.all)) throw new Error();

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
  } catch {
    throw new Error("Could not verify MFA. Please retry.");
  }
}

/**
 * Start TOTP Authenticator enrollment.
 * Never remove existing factors during sign-in.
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
    const {data,error:lookupError}=await supabase.auth.mfa.listFactors();
    if (lookupError || !data?.totp.some(f=>f.id!==factorId && f.status==="verified"))
      return {success:false,error:"Set up another authenticator before removing this one."};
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
