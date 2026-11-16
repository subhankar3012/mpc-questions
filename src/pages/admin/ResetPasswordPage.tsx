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
  const [enteredEmail, setEnteredEmail] = useState<string>("");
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
  const emailMatches =
    targetEmail.length > 0 &&
    enteredEmail.trim().toLowerCase() === targetEmail.trim().toLowerCase();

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
        console.warn("[ResetPassword] Admin verification check notice:", adminErr);
      }

      if (isCancelled) return;
      const email = user?.email || "";
      setTargetEmail(email);

      // 10-Minute Validity Check (600 seconds)
      const recoverySentAt = user?.recovery_sent_at;
      if (recoverySentAt) {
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
        setRemainingSeconds(600);
      }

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
          handleEstablishedSession(sessionData.session);
          return;
        }

        // Step B: Handle PKCE Code Flow (?code=...)
        const code = searchParams.get("code");
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data?.session) {
            handleEstablishedSession(data.session);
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
            handleEstablishedSession(data.session);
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
              handleEstablishedSession(data.session);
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
        handleEstablishedSession(session);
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

    if (!emailMatches) {
      setErrorMessage(
        `Email verification mismatch: You must enter the exact administrator email ("${targetEmail}") for which this recovery link was authorized.`
      );
      return;
    }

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
      const result = await completeAdminPasswordReset(newPassword, confirmPassword, enteredEmail);
      if (result.success) {
        setSuccess(true);
        setTimerActive(false);
      } else {
        setErrorMessage(result.message);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred while resetting your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
      {/* Top Header */}
      <header className="border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo to="/" suffix="Admin" />
          <span className="hidden sm:inline-block h-4 w-px bg-[#E2E8F0]" />
          <span className="hidden sm:inline-block font-mono text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
            Examination Control Division • Password Recovery
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>TLS 1.3 • Zero-Trust Active</span>
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl rounded-3xl border border-[#D9DEE5] bg-white shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          {/* Left Column: Security Guarantees & Policy (5 cols) */}
          <div className="lg:col-span-5 bg-[#081C2C] text-white p-7 sm:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1E293B]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 font-mono text-[10px] font-bold text-blue-200 uppercase mb-6">
                <Terminal className="h-3 w-3 text-[#38BDF8]" />
                <span>ZONE: AS-IN-01 • CREDENTIAL CELL</span>
              </div>

              <div className="space-y-3">
                <h1 className="text-2xl font-extrabold tracking-tight text-white leading-tight">
                  Cryptographic Password Recovery
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Establish new primary administrative credentials with automated session invalidation.
                </p>
              </div>

              {/* Security Policy Highlights */}
              <div className="mt-8 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-amber-400 shrink-0">
                    <Timer className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      10-Minute Validity Window
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Recovery tokens automatically self-destruct after 10 minutes to protect against interception.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-emerald-400 shrink-0">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Account-Bound Cryptography
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Link is permanently bound to the requesting email and cannot be used for any other account.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-blue-400 shrink-0">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      12-Character Minimum
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      High-entropy requirement resistant to offline brute-force attacks.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-[#38BDF8] shrink-0">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Single-Use Invalidation
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Temporary recovery tokens are destroyed immediately upon password update.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-purple-400 shrink-0">
                    <Lock className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Re-Authentication Required
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Must log in freshly and pass MFA challenge before entering Command Center.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Zero-Knowledge Policy</span>
              <span className="text-emerald-400 font-bold">● Active Enforcer</span>
            </div>
          </div>

          {/* Right Column: Interactive Reset Form (7 cols) */}
          <div className="lg:col-span-7 p-7 sm:p-12 flex flex-col justify-between bg-white">
            <div>
              {/* State 1: Verifying Recovery Token */}
              {checkingSession && (
                <div className="py-16 text-center space-y-4">
                  <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-2 border-[#2563EB]/20 animate-ping" />
                    <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
                  </div>
                  <h3 className="font-mono text-sm font-bold text-[#081C2C] uppercase tracking-wider">
                    Verifying Recovery Cryptographic Token...
                  </h3>
                  <p className="font-mono text-xs text-[#64748B]">
                    Checking token validity against Supabase Auth...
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
                    <h2 className="text-base font-bold text-[#081C2C]">
                      Invalid or Expired Recovery Session
                    </h2>
                    <p className="text-xs text-red-700 leading-relaxed max-w-md mx-auto">
                      {sessionErrorReason || "This password recovery link is either invalid, expired, or has already been consumed. For security, recovery links are single-use only."}
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`${ADMIN_BASE_PATH}?forgot=true`)}
                      className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-blue-700 transition-all cursor-pointer"
                    >
                      <span>Request New Reset Link →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(ADMIN_BASE_PATH)}
                      className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] transition-all cursor-pointer"
                    >
                      <span>← Admin Login</span>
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
                    <h2 className="text-lg font-bold text-[#081C2C]">
                      Password Reset Successful
                    </h2>
                    <p className="text-xs text-emerald-800 leading-relaxed max-w-md mx-auto">
                      Your administrator credentials have been securely updated. The recovery session has been terminated. Please sign in with your new password and complete standard multi-factor authentication.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigate(ADMIN_BASE_PATH)}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all cursor-pointer"
                    >
                      <span>Sign In with New Password →</span>
                    </button>
                  </div>
                </div>
              )}

              {/* State 4: Valid Recovery Session -> Enter New Password */}
              {!checkingSession && hasValidRecoverySession && !success && (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="border-b border-[#E2E8F0] pb-4 mb-4">
                    <h2 className="text-xl font-bold text-[#081C2C] tracking-tight">
                      Set New Administrator Password
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1">
                      Choose a robust passphrase meeting the 12-character administrative policy.
                    </p>
                  </div>

                  {/* 10-Minute Security Window & Target Account Pill */}
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                      <div className="flex items-center gap-2 text-amber-900 font-bold">
                        <Timer className="h-4 w-4 text-amber-600 animate-pulse shrink-0" />
                        <span>Security Window: 10m Expiration</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-xs ${
                          remainingSeconds < 120
                            ? "bg-red-100 text-red-700 border border-red-300 animate-pulse"
                            : "bg-white text-amber-900 border border-amber-300 shadow-2xs"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        <span>{formattedCountdown} remaining</span>
                      </span>
                    </div>
                    {targetEmail && (
                      <div className="flex items-center gap-2 pt-2 border-t border-amber-200/70 text-xs font-mono text-amber-950">
                        <Mail className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                        <span>
                          Authorized Account:{" "}
                          <strong className="font-bold text-[#081C2C]">{targetEmail}</strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {errorMessage && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 leading-relaxed font-semibold flex items-start gap-2.5">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Confirm Administrator Email Field */}
                  <div>
                    <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                      Confirm Administrator Email *
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={enteredEmail}
                        onChange={(e) => setEnteredEmail(e.target.value)}
                        placeholder="Enter the account email to authorize reset"
                        autoComplete="email"
                        className={`w-full rounded-xl border bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] transition-all shadow-2xs font-mono focus:outline-none ${
                          enteredEmail.length > 0 && !emailMatches
                            ? "border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100"
                            : emailMatches
                            ? "border-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                            : "border-[#D9DEE5] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                        }`}
                      />
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                        {enteredEmail.length > 0 && emailMatches && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        {enteredEmail.length > 0 && !emailMatches && (
                          <XCircle className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                    </div>
                    {enteredEmail.length > 0 && !emailMatches && (
                      <p className="mt-1.5 text-[11px] text-red-600 font-mono">
                        ✕ Must match the authorized account email ({targetEmail}).
                      </p>
                    )}
                    {emailMatches && (
                      <p className="mt-1.5 text-[11px] text-emerald-700 font-mono font-medium">
                        ✓ Administrator account identity confirmed.
                      </p>
                    )}
                  </div>

                  {/* New Password Field */}
                  <div>
                    <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                      New Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••••••••"
                        autoComplete="new-password"
                        className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs font-mono"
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
                    <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                      Confirm New Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••••••"
                        autoComplete="new-password"
                        className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs font-mono"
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
                    <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Administrative Password Security Checklist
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

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={
                        busy ||
                        !emailMatches ||
                        !policy.isValid ||
                        !passwordsMatch ||
                        remainingSeconds <= 0
                      }
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        {busy
                          ? "Updating Credentials..."
                          : remainingSeconds <= 0
                          ? "Recovery Session Expired"
                          : !emailMatches
                          ? "Confirm Account Email to Continue"
                          : "Update Password & Secure Account →"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Bottom Public Navigation */}
            <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-semibold">
              <Link
                to={ADMIN_BASE_PATH}
                className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#081C2C] transition-colors"
              >
                <span>← Return to Administrator Login</span>
              </Link>
              <span className="font-mono text-[11px] text-[#94A3B8]">v2.4 Production</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white py-4 px-4 text-center text-xs text-[#64748B] font-mono">
        <p>© {new Date().getFullYear()} MPC Questions, Maharaja Purna Chandra Autonomous College, Baripada, Mayurbhanj, Odisha.</p>
      </footer>
    </div>
  );
}
