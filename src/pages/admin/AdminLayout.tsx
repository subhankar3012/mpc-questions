import AccessCard, { AuthenticatorPicker } from "./AccessCard";
import {signInAdmin, adminEvent} from "@/services/adminAccess";
import AdminNavigation from "./AdminNavigation";
import { Badge } from "@/components/admin/AdminUI";
import {
  ArrowLeft,
  CheckCircle2,

  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,

} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useToast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { store } from "@/services/store";
import { routes, ADMIN_BASE_PATH } from "@/config/routes";
import {
  getAdminLoginLockout,
  recordFailedAdminLogin,
  resetAdminLoginLock,
} from "@/lib/rateLimit";
import {
  useAdminSession,
  isStoredAdminSessionExpired,
  touchAdminActivity,
  clearAdminActivity,
  ADMIN_LAST_ACTIVITY_KEY,
} from "@/hooks/useAdminSession";
import { enrollMfaTotp, checkMfaRequirement, verifyMfaChallenge } from "@/services/mfaService";
import { logAdminAction } from "@/services/auditService";
import { requestAdminPasswordReset } from "@/services/adminAuthService";
import { TurnstileWidget } from "@/components/TurnstileWidget";

async function checkCurrentSession(candidate: { access_token: string; expires_at?: number; user: { id: string } }) {
  const status = await checkMfaRequirement();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session || data.session.access_token !== candidate.access_token ||
      data.session.user.id !== candidate.user.id || !candidate.expires_at ||
      candidate.expires_at * 1000 <= Date.now()) {
    throw new Error("Session changed or expired. Sign in again to retry.");
  }
  return status;
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  // Supabase Authentication state
  const [session, setSession] = useState<any>(null);
  const [pendingSession, setPendingSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  useEffect(()=>{
    const warn=()=>toast("Activity could not be recorded.", "error");
    window.addEventListener("mpc:audit-failed",warn);
    return ()=>window.removeEventListener("mpc:audit-failed",warn);
  },[toast]);
  const [challenge,setChallenge]=useState("");
  const [widget,setWidget]=useState(0);
  const [qr,setQr]=useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // MFA Challenge state during login
  const [mfaStep, setMfaStep] = useState(false);
  const [choices,setChoices] = useState<{id:string;label:string}[]>([]);
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  // References to track active in-flight login and MFA status across renders & navigation
  const generation = useRef(0);
  const cancelled = useRef(false);
  const invalidateLogin = useCallback(() => {
    generation.current++;
    cancelled.current = true;
    isLocalLoginActiveRef.current = false;
    setSession(null);
    setPendingSession(null);
    setQr("");
    setMfaStep(false);
    setMfaCode("");
    setMfaFactorId("");
    setAuthLoading(false);
  }, []);
  const loginInFlight = useRef(false);
  const isLocalLoginActiveRef = useRef(false);
  const mfaStepRef = useRef(mfaStep);

  useEffect(() => {
    mfaStepRef.current = mfaStep;
  }, [mfaStep]);

  // Zero-Trust Browser Navigation / Back Button listener (popstate)
  // If the user reaches Step 2 (OTP) and hits the browser's Back button or swipe-back,
  // cancel the incomplete MFA session, discard the credentials, and start fresh from Step 1.
  useEffect(() => {
    const handlePopState = () => {
      if (mfaStepRef.current) {
        handleCancelMfa();
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Unmount cleanup: If the user navigates away or closes without completing OTP verification,
  // discard the incomplete AAL1 session from Supabase local storage.
  useEffect(() => {
    return () => {
      if (mfaStepRef.current) {
        supabase.auth.signOut().catch(() => {});
        clearAdminActivity();
      }
    };
  }, []);

  // Forgot Password state during login
  const [forgotPasswordMode, setForgotPasswordMode] = useState(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      return sp.get("forgot") === "true";
    }
    return false;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("forgot") === "true") {
        setForgotPasswordMode(true);
      }
    }
  }, []);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotTurnstileToken, setForgotTurnstileToken] = useState("");
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotResult, setForgotResult] = useState<{ success: boolean; message: string } | null>(null);
  const [forgotError, setForgotError] = useState("");

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotResult(null);

    if (!forgotTurnstileToken) {
      setForgotError("Please complete the security verification challenge before submitting.");
      return;
    }

    setForgotBusy(true);
    try {
      const res = await requestAdminPasswordReset(forgotEmail, forgotTurnstileToken);
      if (res.success) {
        setForgotResult({ success: true, message: res.message });
        toast(res.message, "info");
      } else {
        setForgotError(res.message || "Failed to dispatch password recovery request.");
      }
    } catch (err: any) {
      setForgotError(err.message || "An unexpected error occurred.");
    } finally {
      setForgotBusy(false); setForgotTurnstileToken(""); setWidget(v=>v+1);
    }
  };

  // Inactivity timeout (30 minutes)
  const handleSessionExpired = useCallback(() => {
    invalidateLogin();
    clearAdminActivity();
    setSession(null);
    setPendingSession(null);
    setMfaStep(false);
    navigate(routes.admin.dashboard(), { replace: true });
    toast("Your admin session expired due to 30 minutes of inactivity. Please sign in again.", "error");
  }, [navigate, toast]);

  const { remainingMinutes } = useAdminSession(Boolean(session?.user), handleSessionExpired, 30);

  useEffect(() => {
    const expiry = (session ?? pendingSession)?.expires_at;
    if (!expiry) return;
    const timer = window.setTimeout(() => {
      invalidateLogin();
      clearAdminActivity();
      void supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setLoginError("Session expired. Sign in again.");
    }, Math.max(0, expiry * 1000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, pendingSession, invalidateLogin]);

  // Global Admin Refresh handler
  const [globalRefreshing, setGlobalRefreshing] = useState(false);
  const handleGlobalRefresh = useCallback(async () => {
    setGlobalRefreshing(true);
    try {
      window.dispatchEvent(new CustomEvent("mpc:admin-refresh"));
      const { data } = await supabase
        .from("question_papers")
        .select("id")
        .eq("status", "pending");
      if (data) {
        store.update((db) => {
          db.uploads = data.map((d) => ({
            id: d.id,
            status: "pending",
          })) as any;
        });
      }
      toast("Admin data refreshed", "info");
    } catch {
      /* ignore */
    } finally {
      setTimeout(() => setGlobalRefreshing(false), 600);
    }
  }, [toast]);

  useEffect(() => {
    const initial = generation.current;
    const verifySession = async (s: any) => {
      if (loginInFlight.current || cancelled.current) return;
      const attempt = ++generation.current;
      setAuthLoading(true);
      if (!s?.user) {
        clearAdminActivity();
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        return;
      }

      // 1. Inactivity check: If browser was closed or inactive for >= 30 minutes, force signout immediately
      if (isStoredAdminSessionExpired()) {
        clearAdminActivity();
        await supabase.auth.signOut().catch(() => {});
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        toast("Admin session expired after 30 minutes of inactivity. Please log in again.", "error");
        return;
      }

      // Server-side authoritative admin check via SECURITY DEFINER RPC
      try {
        const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", { lookup_uid: s.user.id });
        if (generation.current !== attempt || loginInFlight.current) return;
        if (rpcError || isAdmin !== true) {
          console.warn("[AdminAuth] Unauthorized account rejected by server-side is_admin check.", rpcError);
          clearAdminActivity();
          await supabase.auth.signOut();
          setSession(null);
          setPendingSession(null);
          setMfaStep(false);
          setAuthLoading(false);
          return;
        }
      } catch {
        if (generation.current !== attempt) return;
        clearAdminActivity();
        await supabase.auth.signOut();
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        return;
      }

      try {
        const mfaStatus = await checkCurrentSession(s);
        if (generation.current !== attempt || loginInFlight.current) return;
        if (mfaStatus.state === "unenrolled") throw Error("Authenticator setup required.");
        if (mfaStatus.state === "challenge" && mfaStatus.factorId) {
          // Zero-Trust security guarantee:
          // If this session check is occurring on page mount/refresh/return and NOT during an active
          // in-flight login on this page, an unverified AAL1 session indicates an abandoned login attempt.
          // Discard it immediately so returning to the Admin Portal always starts fresh from Step 1.
          if (!isLocalLoginActiveRef.current) {
            console.info("[AdminAuth] Discarding incomplete/abandoned AAL1 session. Starting fresh from Step 1.");
            await supabase.auth.signOut().catch(() => {});
            clearAdminActivity();
            setSession(null);
            setPendingSession(null);
            setMfaStep(false);
            setMfaFactorId("");
            setMfaCode("");
            setMfaError("");
            setAuthLoading(false);
            return;
          }

          setPendingSession(s);
          setChoices(mfaStatus.choices ?? []);
          setMfaFactorId(mfaStatus.factorId);
          setMfaStep(true);
          setMfaCode("");
          setMfaError("");
          setSession(null);
          setAuthLoading(false);
          return;
        }
      } catch {
        if (generation.current !== attempt || loginInFlight.current) return;
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        setLoginError("Could not verify MFA. Sign in again to retry.");
        return;
      }

      // Only initialize timestamp if not already set, preserving accumulated idle duration
      if (typeof window !== "undefined" && !localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY)) {
        touchAdminActivity();
      }
      setSession(s);
      setPendingSession(null);
      setMfaStep(false);
      setAuthLoading(false);
    };

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (generation.current === initial) void verifySession(s);
    }).catch(() => {
      if (generation.current === initial) {
        invalidateLogin();
        setLoginError("Could not verify session. Sign in again to retry.");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        invalidateLogin();
        clearAdminActivity();
      } else if (!loginInFlight.current && !cancelled.current) {
        void verifySession(s);
      }
    });

    const handleApiUnauthorized = () => {
      invalidateLogin();
      clearAdminActivity();
      supabase.auth.signOut().catch(() => {});
      setSession(null);
      setPendingSession(null);
      setMfaStep(false);
      navigate(ADMIN_BASE_PATH, { replace: true });
      toast("Session expired, please sign in again", "error");
    };
    window.addEventListener("mpc:admin-session-expired", handleApiUnauthorized);

    return () => {
      generation.current++;
      subscription.unsubscribe();
      window.removeEventListener("mpc:admin-session-expired", handleApiUnauthorized);
    };
  }, [navigate, toast]);

  useEffect(() => {
    document.title = "Admin Portal | MPC Questions";
  }, [pathname]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");

    // 1. Check account lockout state
    const lockout = getAdminLoginLockout();
    if (lockout.isLocked) {
      setLoginError(
        `Security lockout in effect. Too many failed login attempts. Please wait ${lockout.remainingSeconds} seconds before trying again.`
      );
      return;
    }

    if (loginInFlight.current) return;
    cancelled.current = false;
    const attempt = ++generation.current;
    loginInFlight.current = true;
    setLoginBusy(true);

    try {
      const email = loginEmail.trim().toLowerCase();
      if (!challenge) throw Error("Complete verification first.");
      setQr("");
      const { data, error } = await signInAdmin(email,loginPassword,challenge);
      setLoginPassword("");
      if (attempt !== generation.current) return;

      if (error) {
        const fail = recordFailedAdminLogin();
        // Failed sign-ins are counted server-side before an admin session exists.
        if (fail.isNowLocked) {
          setLoginError("Account locked for 15 minutes due to 5 consecutive failed login attempts.");
        } else {
          setLoginError(`${error.message || "Invalid credentials."} (${fail.remainingAttempts} attempts remaining)`);
        }
      } else if (data.session) {
        // Authoritative server-side admin check via RPC
        const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", { lookup_uid: data.session.user.id });
        if (attempt !== generation.current) return;
        if (rpcError || isAdmin !== true) {
          await logAdminAction({
            action: "AUTH_LOGIN_UNAUTHORIZED",
            metadata: { email, reason: "Account not in admin_users or inactive" },
          });
          await supabase.auth.signOut();
          setSession(null);
          setLoginError("Access denied. Only authorized MPC administrators may access this portal.");
          return;
        }

        const requirement = await checkCurrentSession(data.session);
        if (attempt !== generation.current) return;
        let factor=requirement.factorId;
        if(requirement.state==="unenrolled"){
          const setup=await enrollMfaTotp("MPC "+crypto.randomUUID().slice(0,8));
          if(attempt!==generation.current)return;
          if(!setup?.qrCode)throw Error("Could not start authenticator setup.");
          setQr(setup.qrCode);
          factor=setup.factorId;
        }
        if(!factor)throw Error("Authenticator required.");
        isLocalLoginActiveRef.current=true;
        setPendingSession(data.session);
        setChoices(requirement.choices ?? []);
        setMfaFactorId(factor);
        setMfaStep(true);
        setMfaCode("");
        setMfaError("");
        setSession(null);
        window.history.pushState({mfaStep:true},"");
      }
    } catch (err: any) {
      setSession(null);
      setPendingSession(null);
      setLoginError(err.message || "Authentication failed.");
      invalidateLogin();
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    } finally {
      setChallenge(""); setWidget(v=>v+1);
      loginInFlight.current = false;
      setLoginBusy(false);
    }
  };

  const handleVerifyMfaCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || !mfaCode.trim()) return;

    if (loginInFlight.current) return;
    loginInFlight.current = true;
    const attempt = ++generation.current;
    setMfaBusy(true);
    setMfaError("");

    try {
      const res = await verifyMfaChallenge(mfaFactorId, mfaCode);
      if (attempt !== generation.current) {
        // Auth can persist the upgraded token after a cancellation has signed out.
        if (res.success) await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        return;
      }
      if (res.success) {
        const { data: { session: freshSession }, error } = await supabase.auth.getSession();
        if (error || !freshSession || freshSession.user.id !== pendingSession?.user.id) {
          throw new Error("Session changed. Cancel and sign in again.");
        }
        const role = await supabase.rpc("is_admin", { lookup_uid: freshSession.user.id });
        const assurance = await checkCurrentSession(freshSession);
        if (attempt !== generation.current) return;
        if (role.error || role.data !== true || assurance.state !== "verified") {
          throw new Error("MFA verification incomplete. Cancel and sign in again.");
        }
        isLocalLoginActiveRef.current = false;
        resetAdminLoginLock();
        touchAdminActivity();
        setLoginEmail("");
        setLoginPassword("");
        setShowPassword(false);
        setLoginError("");
        setMfaCode("");
        setMfaError("");

        if(!await adminEvent("confirmed",freshSession.access_token))throw Error("Server could not confirm sign-in. Cancel and retry.");
        if(attempt!==generation.current)return;
        setQr("");
        setSession(freshSession);
        setPendingSession(null);
        setMfaStep(false);
        await logAdminAction({
          action: "AUTH_LOGIN_SUCCESS",
          metadata: { mfaEnforced: true },
        });
        toast("Signed in with your authenticator.", "success");
      } else {
        if(pendingSession)void adminEvent("mfa-failed",pendingSession.access_token);
        setMfaError(res.error || "Invalid 6-digit code. Please check your authenticator app.");
      }
    } catch {
      if (attempt !== generation.current) return;
      invalidateLogin();
      setLoginError("MFA verification incomplete. Sign in again to retry.");
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    } finally {
      loginInFlight.current = false;
      setMfaBusy(false);
    }
  };

  const handleCancelMfa = async () => {
    invalidateLogin();
    setMfaBusy(false);
    clearAdminActivity();
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    setPendingSession(null);
    setMfaStep(false);
    setMfaFactorId("");
    setMfaCode("");
    setMfaError("");
    setLoginEmail("");
    setLoginPassword("");
    setShowPassword(false);
    setLoginError("");

    // If browser history had pushed the MFA step state, pop it cleanly
    if (typeof window !== "undefined" && window.history.state?.mfaStep) {
      window.history.back();
    }
  };

  const handleLogout = async () => {
    invalidateLogin();
    try {
      clearAdminActivity();
      if(session)void adminEvent("logout",session.access_token);
      await logAdminAction({ action: "AUTH_LOGOUT" });
      await supabase.auth.signOut();
    } catch {
      // ignore
    } finally {
      clearAdminActivity();
      setSession(null);
      setPendingSession(null);
      setMfaStep(false);
      setMfaFactorId("");
      setMfaCode("");
      setMfaError("");
      setLoginEmail("");
      setLoginPassword("");
      setShowPassword(false);
      setLoginError("");
      toast("Logged out of Admin Portal", "info");
    }
  };

  // 1. Loading screen while checking initial session
  if (authLoading && !session) {
    return (
      <div className="admin-ui min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="text-center p-8 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm max-w-sm w-full">
          <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-[#2563EB]/20 animate-ping" />
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-[#081C2C] ">
            MPC Questions command
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Verifying cryptographic token & RLS role...
          </p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated Split-Screen High-Security Login Console (Stitch Screen 2 Design)
  if (!session) {
    return <AccessCard title={forgotPasswordMode?"Recover access":mfaStep?"Authenticator code":"Welcome back"}>
  {forgotPasswordMode ? (
    /* Forgot Password Recovery Mode */
    <div className="space-y-6">
      {forgotResult ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white border border-emerald-200 text-emerald-600 shadow-2xs">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-[#081C2C]">
              Check your inbox
            </h3>
            <p className="text-xs text-emerald-800 leading-relaxed max-w-sm mx-auto">
              {forgotResult.message} Use the latest email. Check spam and wait a minute before requesting another link.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setForgotPasswordMode(false);
              setForgotResult(null);
              setForgotError("");
            }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all cursor-pointer"
          >
            <span>Back to login</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleForgotPassword} className="space-y-5">
          {forgotError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 leading-relaxed font-semibold flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{forgotError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#081C2C] mb-1.5 ">
              Email
            </label>
            <input
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value.replace(/\s/g, ""))}
              aria-label="Email"
              autoComplete="email"
              className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs"
            />
          </div>

          {/* Turnstile Human Verification Challenge */}
          <div>
            <TurnstileWidget
              key={"forgot"+widget} action="forgot"
              onSuccess={setForgotTurnstileToken}
              onExpire={() => setForgotTurnstileToken("")}
            />
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="submit"
              disabled={forgotBusy || !forgotTurnstileToken}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{forgotBusy ? "Requesting link…" : "Send reset link"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setForgotPasswordMode(false);
                setForgotError("");
              }}
              className="w-full py-2 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer text-center"
            >
              Back to login
            </button>
          </div>
        </form>
      )}
    </div>
  ) : mfaStep ? (
    /* Step 2: MFA TOTP Challenge */
    <form onSubmit={handleVerifyMfaCode} className="space-y-6">
      <AuthenticatorPicker choices={choices} value={mfaFactorId} busy={mfaBusy} change={id=>{setMfaFactorId(id);setMfaCode("");}}/>
      {qr && <div className="text-center"><p>Scan with your authenticator app, then enter the code.</p><img className="mx-auto w-48" src={qr} alt="Set up your authenticator"/></div>}
      <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white border border-blue-200 text-[#2563EB] shadow-2xs">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-semibold text-[#081C2C]">
          Time-based one-time password (TOTP)
        </h3>
        <p className="mt-1 text-xs text-[#64748B] max-w-sm mx-auto">
          Enter the six-digit code from your authenticator app.
        </p>
      </div>

      {mfaError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 font-semibold flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
          <span>{mfaError}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#081C2C] mb-2 text-center ">
          6-digit security token
        </label>
        <input
          type="text"
          maxLength={6}
          autoFocus
          required
          aria-label="Authenticator code" autoComplete="one-time-code" value={mfaCode}
          onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
          placeholder="••••••"
          className="w-full rounded-2xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3.5 text-center text-2xl font-semibold tracking-[0.5em] text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all shadow-inner"
        />
      </div>

      <div className="space-y-3 pt-2">
        <button
          type="submit"
          disabled={mfaBusy || mfaCode.length < 6}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{mfaBusy ? "Verifying token..." : "Verify and sign in"}</span>
        </button>
        <button
          type="button"
          onClick={handleCancelMfa}
          className="flex items-center justify-center gap-1.5 w-full py-2.5 text-xs font-semibold text-[#64748B] hover:text-[#081C2C] hover:bg-[#F8FAFC] rounded-xl border border-transparent hover:border-[#E2E8F0] transition-all cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Cancel & start over</span>
        </button>
      </div>
    </form>
  ) : (
    /* Step 1: Credentials Form */
    <form onSubmit={handleLogin} className="space-y-5">
      {loginError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 leading-relaxed font-semibold flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <span>{loginError}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#081C2C] mb-1.5 ">
          Email
        </label>
        <input
          type="email"
          required
          value={loginEmail}
          onChange={(e) => setLoginEmail(e.target.value.replace(/\s/g, ""))}
          aria-label="Email"
          autoComplete="email"
          className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-semibold text-[#081C2C] ">
            Password
          </label>
          <button
            type="button"
            onClick={() => {
              setForgotPasswordMode(true);
              setForgotEmail(loginEmail);
              setForgotError("");
              setForgotResult(null);
            }}
            className="text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
          >
            Forgot password?
          </button>
        </div>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            required
            aria-label="Password" value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value.replace(/\s/g, ""))}
            placeholder="••••••••••••"
            autoComplete="current-password"
            className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
            title={showPassword ? "Hide password" : "Show password"}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <TurnstileWidget key={"login"+widget} action="login" onSuccess={setChallenge} onExpire={()=>setChallenge("")}/>
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B] flex items-center gap-2">
        <Lock className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
        <span>Protected by progressive rate-limiting & automated lockout after 5 failed attempts.</span>
      </div>

      <div>
        <button
          type="submit"
          disabled={loginBusy || !challenge}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 text-xs font-semibold text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>{loginBusy ? "Authenticating session..." : "Sign in"}</span>
        </button>
      </div>
    </form>
  )}
    </AccessCard>;
  }

  // 3. Authenticated Full-Width Academic Command Center Shell (Stitch Screen 1 Design)
  return (
    <div inert={authLoading} aria-busy={authLoading} style={authLoading ? { display: "none" } : undefined}
      className="admin-ui min-h-screen bg-[#F8FAFC] text-[#081C2C] flex flex-col selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
      <AdminNavigation email={session.user?.email} minutes={remainingMinutes}
        refreshing={globalRefreshing} onRefresh={handleGlobalRefresh} onLogout={handleLogout}>
        <Outlet />
      </AdminNavigation>
    </div>
  );
}

export function AdminHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E2E8F0] pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#081C2C]">{title}</h1>
        {description && <p className="mt-1 text-xs text-[#64748B]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
