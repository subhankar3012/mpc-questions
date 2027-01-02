import AccessCard, { AuthenticatorPicker } from "./AccessCard";
import {adminEvent,checkReset} from "@/services/adminAccess";
import {TurnstileWidget} from "@/components/TurnstileWidget";
import {checkMfaRequirement,verifyMfaChallenge} from "@/services/mfaService";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Timer,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { ADMIN_BASE_PATH } from "@/config/routes";
import { supabase } from "@/lib/supabase";
import {
  completeAdminPasswordReset,
  validatePasswordPolicy,
  type PasswordPolicyCheck,
} from "@/services/adminAuthService";

export default function ResetPasswordPage() {
  const navigate = useNavigate();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasValidRecoverySession, setHasValidRecoverySession] = useState(false);
  const [sessionErrorReason, setSessionErrorReason] = useState<string>("");

  // Target Account & Security Constraints (10m expiration & email ownership)
  const [targetEmail, setTargetEmail] = useState<string>("");
  const [choices,setChoices] = useState<{id:string;label:string}[]>([]);
  const [selected,setSelected] = useState("");
  const [totp,setTotp]=useState("");
  const [challenge,setChallenge]=useState("");
  const [widget,setWidget]=useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(600); // 10 minutes (600s)
  const [timerActive, setTimerActive] = useState<boolean>(false);

  // Form states
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Submission state
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [success, setSuccess] = useState(false);

  // Policy validation
  const policy: PasswordPolicyCheck = validatePasswordPolicy(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  // Active 10-Minute Countdown Timer
  useEffect(() => {
    if (!timerActive || remainingSeconds <= 0 || !hasValidRecoverySession || success) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setHasValidRecoverySession(false);
          setSessionErrorReason(
            "This password recovery session has timed out (10-minute limit reached). For your security, recovery links are valid for exactly 10 minutes only. Please request a fresh reset link."
          );
          supabase.auth.signOut({ scope: "global" }).catch(() => {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timerActive, remainingSeconds, hasValidRecoverySession, success]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedCountdown = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;

  useEffect(() => {
    document.title = "Reset Admin Password | MPC Questions";

    if (typeof window === "undefined") return;

    const hash = window.location.hash || "";
    const search = window.location.search || "";
    const searchParams = new URLSearchParams(search);
    const hashParams = new URLSearchParams(hash.replace(/^#/, ""));

    // 1. Check URL parameters for explicit GoTrue errors (e.g. #error=access_denied&error_code=otp_expired)
    const errorCode = searchParams.get("error_code") || hashParams.get("error_code") || "";
    const errorDesc =
      searchParams.get("error_description") ||
      hashParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error") ||
      "";

    if (errorCode || errorDesc) {
      if (
        errorCode.includes("otp_expired") ||
        errorCode.includes("token_expired") ||
        errorDesc.toLowerCase().includes("expired")
      ) {
        setSessionErrorReason(
          "The password recovery link has expired (10-minute security window exceeded). Please request a fresh recovery link."
        );
      } else {
        setSessionErrorReason(
          errorDesc || "The password recovery link is invalid or has already been used."
        );
      }
      setCheckingSession(false);
      setHasValidRecoverySession(false);
      return;
    }

    let isCancelled = false;

    // Helper: Validates recovery session, asserts target account email, and enforces 10-minute window
    const handleEstablishedSession = async (session: any) => {
      if (isCancelled || !session) return;
      const {data,error}=await supabase.auth.getClaims(session.access_token);
      if(error||!data?.claims.amr?.some((entry:any)=>entry.method==="otp"||entry.method==="recovery")){
        setHasValidRecoverySession(false);setCheckingSession(false);setSessionErrorReason("Open your latest recovery link.");return;
      }
      const user = session.user;
      if (!user) return;

      // Authoritative Server-Side Admin Check via SECURITY DEFINER RPC
      try {
        const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", {
          lookup_uid: user.id,
        });
        if (rpcError || !isAdmin) {
          if (!isCancelled) {
            setHasValidRecoverySession(false);
            setSessionErrorReason(
              "Access Denied: This account is not an authorized administrator on MPC Questions."
            );
            setCheckingSession(false);
          }
          await supabase.auth.signOut({ scope: "global" }).catch(() => {});
          return;
        }
      } catch (adminErr) {
        setHasValidRecoverySession(false); setCheckingSession(false); setSessionErrorReason("Could not verify access."); return;
      }

      if (isCancelled) return;
      const email = user?.email || "";
      setTargetEmail(email);

      // 10-Minute Validity Check (600 seconds)
      const recoverySentAt = user?.recovery_sent_at;
      if (recoverySentAt && Number.isFinite(Date.parse(recoverySentAt)) && Date.parse(recoverySentAt)<=Date.now()+30000) {
        const elapsed = Math.floor((Date.now() - new Date(recoverySentAt).getTime()) / 1000);
        if (elapsed >= 600) {
          setHasValidRecoverySession(false);
          setSessionErrorReason(
            "This password recovery link has expired (10-minute security window exceeded). Recovery links are valid for strictly 10 minutes only. Please request a new recovery link."
          );
          setCheckingSession(false);
          supabase.auth.signOut({ scope: "global" }).catch(() => {});
          return;
        }
        setRemainingSeconds(Math.max(1, 600 - elapsed));
      } else {
        setHasValidRecoverySession(false); setCheckingSession(false); setSessionErrorReason("Request a new link."); return;
      }

      const factors = await checkMfaRequirement();
      if (isCancelled) return;
      if (!factors.factorId) throw Error("No enrolled authenticator. Contact the site owner.");
      setChoices(factors.choices ?? []);
      setSelected(factors.factorId);
      setTimerActive(true);
      setHasValidRecoverySession(true);
      setCheckingSession(false);
    };

    // 2. Comprehensive Recovery Authentication Handler
    const authenticateRecoverySession = async () => {
      try {
        // Step A: Check if session is already established
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session) {
          await handleEstablishedSession(sessionData.session);
          return;
        }

        // Step B: Handle PKCE Code Flow (?code=...)
        const code = searchParams.get("code");
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data?.session) {
            await handleEstablishedSession(data.session);
            return;
          }
          if (error) {
            console.warn("[ResetPassword] exchangeCodeForSession notice:", error.message);
            if (!isCancelled) {
              setSessionErrorReason(
                error.message || "Failed to exchange recovery code. The link may have expired."
              );
              setHasValidRecoverySession(false);
              setCheckingSession(false);
            }
            return;
          }
        }

        // Step C: Handle OTP Token Hash Flow (?token_hash=...&type=recovery)
        const tokenHash = searchParams.get("token_hash");
        const type = searchParams.get("type") || "recovery";
        if (tokenHash) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: (type as any) || "recovery",
          });
          if (!error && data?.session) {
            await handleEstablishedSession(data.session);
            return;
          }
          if (error) {
            console.warn("[ResetPassword] verifyOtp notice:", error.message);
            if (!isCancelled) {
              setSessionErrorReason(
                error.message || "Invalid or expired password recovery token."
              );
              setHasValidRecoverySession(false);
              setCheckingSession(false);
            }
            return;
          }
        }

        // Step D: Handle Hash Tokens (#access_token=...&refresh_token=...)
        if (hash.includes("access_token=")) {
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { data, error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!error && data?.session) {
              await handleEstablishedSession(data.session);
              return;
            }
          }
        }

        // Step E: Check if any tokens exist in URL at all
        const hasAnyToken =
          Boolean(code) ||
          Boolean(tokenHash) ||
          hash.includes("access_token=") ||
          hash.includes("type=recovery");

        if (!hasAnyToken) {
          if (!isCancelled) {
            setHasValidRecoverySession(false);
            setSessionErrorReason(
              "No active password recovery session detected. Please request a new recovery link from the login portal."
            );
            setCheckingSession(false);
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          setHasValidRecoverySession(false);
          setSessionErrorReason(
            err.message || "Unable to verify recovery credentials. Please try requesting a new link."
          );
          setCheckingSession(false);
        }
      }
    };

    authenticateRecoverySession();

    // 3. Supabase Auth state change listener (catches implicit recovery events)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === "PASSWORD_RECOVERY" ||
        event === "USER_UPDATED" ||
        (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED"))
      ) {
        window.setTimeout(()=>void handleEstablishedSession(session).catch(()=>{
          if (!isCancelled) { setHasValidRecoverySession(false); setCheckingSession(false); setSessionErrorReason("Could not verify access."); }
        }),0);
      }
    });

    // 4. Safety Timeout fallback (increased to 8s for slow mobile connections)
    const timeout = setTimeout(() => {
      if (!isCancelled) {
        setCheckingSession((current) => {
          if (current) {
            setHasValidRecoverySession(false);
            setSessionErrorReason(
              "Unable to verify recovery credentials. The link may have expired or already been used."
            );
            return false;
          }
          return current;
        });
      }
    }, 8000);

    return () => {
      isCancelled = true;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if(busy || !challenge || !targetEmail)return;
    if (remainingSeconds <= 0) {
      setErrorMessage(
        "This password recovery session has expired (10-minute limit exceeded). Please request a fresh reset link."
      );
      return;
    }

    if (!policy.isValid) {
      setErrorMessage(policy.errors[0] || "Password does not meet administrative security requirements.");
      return;
    }

    if (!passwordsMatch) {
      setErrorMessage("New password and confirmation password do not match.");
      return;
    }

    setBusy(true);

    try {
      if(!await checkReset(targetEmail,challenge))throw Error("Complete verification again.");
      const factor=await checkMfaRequirement();
      if(!factor.choices?.some(f=>f.id===selected))throw Error("No enrolled authenticator. Contact the site owner.");
      const verification=await verifyMfaChallenge(selected,totp);
      setTotp("");
      if(!verification.success){
        const {data}=await supabase.auth.getSession();
        if(data.session)void adminEvent("mfa-failed",data.session.access_token);
        throw Error("Check your authenticator code and try again.");
      }
      const result = await completeAdminPasswordReset(newPassword, confirmPassword, targetEmail);
      if (result.success) {
        setSuccess(true);
        setTimerActive(false);
      } else {
        setErrorMessage(result.message);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred while resetting your password.");
    } finally {
      setBusy(false);setChallenge("");setWidget(v=>v+1);
    }
  };

  return <AccessCard title={success?"Password saved":"Reset password"}>
  {/* State 1: Verifying Recovery Token */}
  {checkingSession && (
    <div className="py-16 text-center space-y-4">
      <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-[#2563EB]/20 animate-ping" />
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
      </div>
      <h3 className="text-sm font-semibold text-[#081C2C] ">
        Checking your link…
      </h3>
      <p className="text-xs text-[#64748B]">
        Please keep this tab open.
      </p>
    </div>
  )}

  {/* State 2: Invalid or Expired Recovery Session */}
  {!checkingSession && !hasValidRecoverySession && !success && (
    <div className="space-y-6">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white border border-red-200 text-red-600 shadow-2xs">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-base font-semibold text-[#081C2C]">
          Invalid or expired recovery session
        </h2>
        <p className="text-xs text-red-700 leading-relaxed max-w-md mx-auto">
          {sessionErrorReason || "This password recovery link is either invalid, expired, or has already been consumed. For security, recovery links are single-use only."}
        </p>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => navigate(`${ADMIN_BASE_PATH}?forgot=true`)}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-md hover:bg-blue-700 transition-all cursor-pointer"
        >
          <span>Request a new link</span>
        </button>
        <button
          type="button"
          onClick={() => navigate(ADMIN_BASE_PATH)}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 text-xs font-semibold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] transition-all cursor-pointer"
        >
          <span>← Admin login</span>
        </button>
      </div>
    </div>
  )}

  {/* State 3: Successful Password Reset */}
  {success && (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white border border-emerald-200 text-emerald-600 shadow-2xs">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <p className="text-xs text-emerald-800 leading-relaxed max-w-md mx-auto">
          Your administrator credentials have been securely updated. The recovery session has been terminated. Please sign in with your new password and complete standard multi-factor authentication.
        </p>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => navigate(ADMIN_BASE_PATH)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all cursor-pointer"
        >
          <span>Sign in with new password →</span>
        </button>
      </div>
    </div>
  )}

  {/* State 4: Valid Recovery Session -> Enter New Password */}
  {!checkingSession && hasValidRecoverySession && !success && (
    <form onSubmit={handleSubmit} className="space-y-5">


      {/* 10-Minute Security Window & Target Account Pill */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ">
          <div className="flex items-center gap-2 text-amber-900 font-semibold">
            <Timer className="h-4 w-4 text-amber-600 animate-pulse shrink-0" />
            <span>Security window: 10m expiration</span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-xs ${
              remainingSeconds < 120
                ? "bg-red-100 text-red-700 border border-red-300 animate-pulse"
                : "bg-white text-amber-900 border border-amber-300 shadow-2xs"
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            <span>{formattedCountdown} remaining</span>
          </span>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 leading-relaxed font-semibold flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* New Password Field */}
      <div>
        <label className="block text-xs font-semibold text-[#081C2C] mb-1.5 ">
          New password *
        </label>
        <div className="relative">
          <input
            type={showNewPassword ? "text" : "password"}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value.replace(/\s/g, ""))}
            placeholder="••••••••••••••••"
            autoComplete="new-password"
            className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs "
          />
          <button
            type="button"
            onClick={() => setShowNewPassword(!showNewPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
            title={showNewPassword ? "Hide password" : "Show password"}
          >
            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Confirm Password Field */}
      <div>
        <label className="block text-xs font-semibold text-[#081C2C] mb-1.5 ">
          Confirm new password *
        </label>
        <div className="relative">
          <input
            type={showConfirmPassword ? "text" : "password"}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value.replace(/\s/g, ""))}
            placeholder="••••••••••••••••"
            autoComplete="new-password"
            className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs "
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
            title={showConfirmPassword ? "Hide password" : "Show password"}
          >
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Password Strength Checklist */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
        <span className="block text-[11px] font-semibold text-[#64748B]">
          Administrative password security checklist
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2">
            {policy.hasMinLength ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={policy.hasMinLength ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              At least 12 characters ({newPassword.length}/12)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {policy.hasUppercase ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={policy.hasUppercase ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              Uppercase letter (A-Z)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {policy.hasLowercase ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={policy.hasLowercase ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              Lowercase letter (a-z)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {policy.hasNumber ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={policy.hasNumber ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              Number (0-9)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {policy.hasSpecialChar ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={policy.hasSpecialChar ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              Special character (!@#$...)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {passwordsMatch ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
            )}
            <span className={passwordsMatch ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
              Passwords match
            </span>
          </div>
        </div>
      </div>

      <TurnstileWidget key={widget} action="reset" onSuccess={setChallenge} onExpire={()=>setChallenge("")}/>
      <AuthenticatorPicker choices={choices} value={selected} busy={busy} change={id=>{setSelected(id);setTotp("");}}/>
      <label className="block text-sm font-medium">Authenticator code
        <input required autoComplete="one-time-code" inputMode="numeric" maxLength={6}
          value={totp} onChange={e=>setTotp(e.target.value.replace(/\D/g,""))}
          className="mt-2 block h-12 w-full rounded-lg border border-[#D9DEE5] px-4 font-mono"/>
      </label>
      <div className="pt-2">
        <button
          type="submit"
          disabled={
            busy || totp.length!==6 ||
            !challenge ||
            !policy.isValid ||
            !passwordsMatch ||
            remainingSeconds <= 0
          }
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>
            {busy
              ? "Updating credentials..."
              : remainingSeconds <= 0
              ? "Recovery session expired"
              : !challenge
              ? "Complete verification"
              : "Save password"}
          </span>
        </button>
      </div>
    </form>
  )}

    {!success && hasValidRecoverySession && <Link to={ADMIN_BASE_PATH} className="block pt-5 text-center text-sm text-[#2563EB]">Back to login</Link>}
  </AccessCard>;
}
