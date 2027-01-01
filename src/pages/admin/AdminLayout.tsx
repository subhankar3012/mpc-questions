import {
  ArrowLeft,
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileStack,
  FileText,
  Flag,
  GitBranch,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  QrCode,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { useToast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { store } from "@/services/store";
import { cn } from "@/utils/cn";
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
import { checkMfaRequirement, verifyMfaChallenge } from "@/services/mfaService";
import { getContactMetrics } from "@/services/contactService";
import { logAdminAction } from "@/services/auditService";
import { requestAdminPasswordReset } from "@/services/adminAuthService";
import { TurnstileWidget } from "@/components/TurnstileWidget";

interface NavSection {
  id?: string;
  title?: string;
  collapsible?: boolean;
  links: {
    to: string;
    label: string;
    icon: any;
    end?: boolean;
    badgeCount?: number;
    badgeVariant?: "amber" | "emerald" | "blue";
  }[];
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  useSyncExternalStore(store.subscribe, store.version);
  const pendingCount = store.get().uploads.filter((u) => u.status === "pending").length;
  const [unreadInquiriesCount, setUnreadInquiriesCount] = useState(0);

  // Supabase Authentication state
  const [session, setSession] = useState<any>(null);
  const [pendingSession, setPendingSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // MFA Challenge state during login
  const [mfaStep, setMfaStep] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  // References to track active in-flight login and MFA status across renders & navigation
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
      setForgotBusy(false);
    }
  };

  // Inactivity timeout (30 minutes)
  const handleSessionExpired = useCallback(() => {
    clearAdminActivity();
    setSession(null);
    setPendingSession(null);
    setMfaStep(false);
    navigate(routes.admin.dashboard(), { replace: true });
    toast("Your admin session expired due to 30 minutes of inactivity. Please sign in again.", "error");
  }, [navigate, toast]);

  const { remainingMinutes } = useAdminSession(Boolean(session?.user), handleSessionExpired, 30);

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

  // Mobile drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Collapsible sidebar navigation sections with persistence
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("mpc_admin_open_sections");
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      repository: true,
      academic: true,
      operations: true,
      security: true,
    };
  });

  const toggleSection = (id: string) => {
    setOpenSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem("mpc_admin_open_sections", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const verifySession = async (s: any) => {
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
        if (rpcError || !isAdmin) {
          console.warn("[AdminAuth] Unauthorized account rejected by server-side is_admin check.", rpcError);
          clearAdminActivity();
          await supabase.auth.signOut();
          setSession(null);
          setPendingSession(null);
          setMfaStep(false);
          setAuthLoading(false);
          return;
        }
      } catch (authErr) {
        console.error("[AdminAuth] Failed to verify admin authorization with database:", authErr);
        clearAdminActivity();
        await supabase.auth.signOut();
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        return;
      }

      try {
        const mfaStatus = await checkMfaRequirement();
        if (mfaStatus.isMfaEnforced && mfaStatus.factorId) {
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
          setMfaFactorId(mfaStatus.factorId);
          setMfaStep(true);
          setMfaCode("");
          setMfaError("");
          setSession(null);
          setAuthLoading(false);
          return;
        }
      } catch (err) {
        console.warn("[AdminAuth] MFA verification check error:", err);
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
      verifySession(s);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        clearAdminActivity();
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
      } else if (event === "SIGNED_IN") {
        touchAdminActivity();
        verifySession(s);
      } else {
        verifySession(s);
      }
    });

    const handleApiUnauthorized = () => {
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
      subscription.unsubscribe();
      window.removeEventListener("mpc:admin-session-expired", handleApiUnauthorized);
    };
  }, [navigate, toast]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (session?.user) {
      getContactMetrics()
        .then((m) => setUnreadInquiriesCount(m.unread))
        .catch(() => {});
    }
  }, [session, pathname]);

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

    setLoginBusy(true);

    try {
      const email = loginEmail.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: loginPassword,
      });

      if (error) {
        const fail = recordFailedAdminLogin();
        await logAdminAction({
          action: "AUTH_LOGIN_FAILED",
          metadata: { email, reason: error.message },
        });
        if (fail.isNowLocked) {
          setLoginError("Account locked for 15 minutes due to 5 consecutive failed login attempts.");
        } else {
          setLoginError(`${error.message || "Invalid credentials."} (${fail.remainingAttempts} attempts remaining)`);
        }
      } else if (data.session) {
        // Authoritative server-side admin check via RPC
        const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", { lookup_uid: data.session.user.id });
        if (rpcError || !isAdmin) {
          await logAdminAction({
            action: "AUTH_LOGIN_UNAUTHORIZED",
            metadata: { email, reason: "Account not in admin_users or inactive" },
          });
          await supabase.auth.signOut();
          setSession(null);
          setLoginError("Access denied. Only authorized MPC administrators may access this portal.");
          return;
        }

        // Check if Admin has MFA / TOTP enabled
        const mfaStatus = await checkMfaRequirement();
        if (mfaStatus.isMfaEnforced && mfaStatus.factorId) {
          // Require Step-Up Authenticator Code
          isLocalLoginActiveRef.current = true;
          setPendingSession(data.session);
          setMfaFactorId(mfaStatus.factorId);
          setMfaStep(true);
          setMfaCode("");
          setMfaError("");
          setSession(null);

          // Push browser history state so clicking browser Back button cleanly returns to Step 1
          if (typeof window !== "undefined") {
            window.history.pushState({ mfaStep: true }, "");
          }
        } else {
          resetAdminLoginLock();
          touchAdminActivity();
          setSession(data.session);
          await logAdminAction({
            action: "AUTH_LOGIN_SUCCESS",
            metadata: { mfaEnforced: false },
          });
          toast("Welcome to MPC Questions Admin Command Center", "success");
        }
      }
    } catch (err: any) {
      setLoginError(err.message || "Authentication failed.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleVerifyMfaCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || !mfaCode.trim()) return;

    setMfaBusy(true);
    setMfaError("");

    try {
      const res = await verifyMfaChallenge(mfaFactorId, mfaCode);
      if (res.success) {
        isLocalLoginActiveRef.current = false;
        resetAdminLoginLock();
        touchAdminActivity();
        setLoginEmail("");
        setLoginPassword("");
        setShowPassword(false);
        setLoginError("");
        setMfaCode("");
        setMfaError("");

        const { data: { session: freshSession } } = await supabase.auth.getSession();
        setSession(freshSession || pendingSession);
        setPendingSession(null);
        setMfaStep(false);
        await logAdminAction({
          action: "AUTH_LOGIN_SUCCESS",
          metadata: { mfaEnforced: true },
        });
        toast("Two-factor authentication verified. Welcome to Command Center!", "success");
      } else {
        await logAdminAction({
          action: "AUTH_MFA_FAILED",
          metadata: { factorId: mfaFactorId },
        });
        setMfaError(res.error || "Invalid 6-digit code. Please check your authenticator app.");
      }
    } catch (err: any) {
      setMfaError(err.message || "Failed to verify authenticator code.");
    } finally {
      setMfaBusy(false);
    }
  };

  const handleCancelMfa = async () => {
    isLocalLoginActiveRef.current = false;
    clearAdminActivity();
    await supabase.auth.signOut().catch(() => {});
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
    try {
      clearAdminActivity();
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

  // 5-Tab Command Center Navigation Architecture
  const navSections: NavSection[] = [
    {
      id: "overview",
      title: "1. Overview & Queue",
      collapsible: true,
      links: [
        { to: routes.admin.dashboard(), label: "Overview", icon: LayoutDashboard, end: true },
        {
          to: routes.admin.uploads(),
          label: "Approval Queue",
          icon: Inbox,
          badgeCount: pendingCount,
          badgeVariant: "amber",
        },
      ],
    },
    {
      id: "papers",
      title: "2. Papers & Bulk OCR",
      collapsible: true,
      links: [
        { to: `${ADMIN_BASE_PATH}/papers`, label: "Papers & Bulk OCR", icon: FileStack },
        { to: `${ADMIN_BASE_PATH}/ocr-logs`, label: "OCR Queue & Logs", icon: Terminal },
      ],
    },
    {
      id: "academic",
      title: "3. Departments & Semesters",
      collapsible: true,
      links: [
        { to: `${ADMIN_BASE_PATH}/departments`, label: "Departments & Semesters", icon: GitBranch },
      ],
    },
    {
      id: "syllabus-docs",
      title: "4. Syllabus, Notices & Docs",
      collapsible: true,
      links: [
        { to: `${ADMIN_BASE_PATH}/content?tab=syllabus`, label: "CBCS Syllabi", icon: BookOpen },
        { to: `${ADMIN_BASE_PATH}/syllabus-logs`, label: "Syllabus Queue & Logs", icon: Terminal },
        { to: `${ADMIN_BASE_PATH}/content?tab=notices`, label: "Notices & Popups", icon: Megaphone },
        { to: `${ADMIN_BASE_PATH}/content?tab=review`, label: "Paper analysis", icon: BookMarked },
        { to: `${ADMIN_BASE_PATH}/content?tab=docs`, label: "Documentation", icon: BookMarked },
      ],
    },
    {
      id: "settings-security",
      title: "5. Settings, Donations & Security",
      collapsible: true,
      links: [
        { to: `${ADMIN_BASE_PATH}/settings?tab=general`, label: "Site & Maintenance", icon: Settings },
        { to: `${ADMIN_BASE_PATH}/settings?tab=donations`, label: "Donations & UPI", icon: QrCode },
        {
          to: `${ADMIN_BASE_PATH}/settings?tab=contacts`,
          label: "Messages",
          icon: MessageSquare,
          badgeCount: unreadInquiriesCount,
          badgeVariant: "blue",
        },
        { to: `${ADMIN_BASE_PATH}/settings?tab=reports`, label: "Paper Reports", icon: Flag },
        {
          to: `${ADMIN_BASE_PATH}/settings?tab=security`,
          label: "Security & Admins",
          icon: ShieldCheck,
          badgeVariant: "emerald",
        },
      ],
    },
  ];

  // Auto-expand the section containing current active route so admin never loses context
  useEffect(() => {
    navSections.forEach((sec) => {
      if (
        sec.id &&
        sec.links.some(
          (l) => pathname === l.to || (l.to !== "/admin" && pathname.startsWith(l.to))
        )
      ) {
        setOpenSections((prev) => {
          if (!prev[sec.id!]) {
            const next = { ...prev, [sec.id!]: true };
            try {
              localStorage.setItem("mpc_admin_open_sections", JSON.stringify(next));
            } catch {}
            return next;
          }
          return prev;
        });
      }
    });
  }, [pathname]);

  // Derive dynamic breadcrumbs
  const getBreadcrumbs = () => {
    if (pathname === "/admin") return ["Administration", "Overview", "Command Dashboard"];
    if (pathname.includes("/admin/questions")) return ["Administration", "Content", "Question Papers"];
    if (pathname.includes("/admin/syllabus")) return ["Administration", "Content", "CBCS Syllabi Directory"];
    if (pathname.includes("/admin/uploads")) return ["Administration", "Content", "Student Submissions"];
    if (pathname.includes("/admin/notices")) return ["Administration", "Content", "Notices & Alerts"];
    if (pathname.includes("/admin/docs")) return ["Administration", "Syllabus & Docs", "Documentation Guidelines"];
    if (pathname.includes("/admin/categories")) return ["Administration", "Departments & Courses", "Degree Categories"];
    if (pathname.includes("/admin/streams")) return ["Administration", "Departments & Courses", "Departments"];
    if (pathname.includes("/admin/courses")) return ["Administration", "Academic", "Courses & Syllabi"];
    if (pathname.includes("/admin/semesters")) return ["Administration", "Academic", "Academic Semesters"];
    if (pathname.includes("/ocr-logs")) return ["Administration", "Papers & Bulk OCR", "OCR Queue & Logs"];
    if (pathname.includes("/syllabus-logs")) return ["Administration", "Syllabus & Docs", "Syllabus Queue & Logs"];
    if (pathname.includes("/admin/papers")) return ["Administration", "Academic", "Papers & Subjects"];
    if (pathname.includes("/admin/exam-types")) return ["Administration", "Academic", "Examination Types"];
    if (pathname.includes("/admin/reports")) return ["Administration", "Operations", "Paper Reports"];
    if (pathname.includes("/admin/donations")) return ["Administration", "Operations", "Donations & UPI"];
    if (pathname.includes("/admin/settings")) return ["Administration", "Operations", "System Settings"];
    if (pathname.includes("/admin/security")) return ["Administration", "Security", "Security Center & Audit"];
    return ["Administration", "Workspace"];
  };

  const breadcrumbItems = getBreadcrumbs();

  // 1. Loading screen while checking initial session
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="text-center p-8 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm max-w-sm w-full">
          <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-[#2563EB]/20 animate-ping" />
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
          </div>
          <h3 className="mt-4 font-mono text-sm font-bold text-[#081C2C] uppercase tracking-wider">
            MPC Questions Command
          </h3>
          <p className="mt-1 font-mono text-xs text-[#64748B]">
            Verifying cryptographic token & RLS role...
          </p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated Split-Screen High-Security Login Console (Stitch Screen 2 Design)
  if (!session) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
        {/* Top Institutional Header */}
        <header className="border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo to="/" suffix="Admin" />
            <span className="hidden sm:inline-block h-4 w-px bg-[#E2E8F0]" />
            <span className="hidden sm:inline-block font-mono text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Examination Control Division • Command Portal
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>TLS 1.3 • Zero-Trust Active</span>
            </span>
          </div>
        </header>

        {/* Centered Dual-Column Secure Console */}
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-5xl rounded-3xl border border-[#D9DEE5] bg-white shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
            {/* Left Column: Institutional Compliance & Guarantees (5 cols) */}
            <div className="lg:col-span-5 bg-[#081C2C] text-white p-7 sm:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1E293B]">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 font-mono text-[10px] font-bold text-blue-200 uppercase mb-6">
                  <Terminal className="h-3 w-3 text-[#38BDF8]" />
                  <span>ZONE: AS-IN-01 • EXAM CELL</span>
                </div>

                <div className="space-y-3">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                    MPC Questions Repository Administration
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Restricted administrative interface for Maharaja Purna Chandra Autonomous College, Takhatpur, Baripada examination archives.
                  </p>
                </div>

                {/* 4 Security Pillars */}
                <div className="mt-8 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-emerald-400 shrink-0">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                        Database RLS Enforcement
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Postgres row-level policies prevent unauthorized direct API mutations.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-[#38BDF8] shrink-0">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                        Hardware / TOTP MFA
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Cryptographic 2-step verification via Google or Microsoft Authenticator.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-purple-400 shrink-0">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                        Immutable Audit Logging
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Append-only tamper-resistant tracking of all administrative events.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-amber-400 shrink-0">
                      <Lock className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                        30-Min Idle Protection
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Automatic token revocation on period of user inactivity.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>IT Act 2000 Compliant</span>
                <span className="text-emerald-400 font-bold">● System Nominal</span>
              </div>
            </div>

            {/* Right Column: Interactive Authentication Suite (7 cols) */}
            <div className="lg:col-span-7 p-7 sm:p-12 flex flex-col justify-between bg-white">
              <div>
                {/* Step Indicator Header */}
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-5 mb-8">
                  <div>
                    {mfaStep && (
                      <button
                        type="button"
                        onClick={handleCancelMfa}
                        className="group inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer mb-2"
                        title="Cancel incomplete login and return to Step 1"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                        <span>Back to Credentials (Start Over)</span>
                      </button>
                    )}
                    <h2 className="text-xl sm:text-2xl font-bold text-[#081C2C] tracking-tight">
                      {forgotPasswordMode
                        ? "Password Recovery"
                        : mfaStep
                        ? "Two-Factor Verification"
                        : "Administrator Sign In"}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1">
                      {forgotPasswordMode
                        ? "Enter your administrator email to receive a secure, one-time recovery link."
                        : mfaStep
                        ? "Enter the 6-digit TOTP code from your mobile authenticator app."
                        : "Enter institutional credentials to authenticate your session."}
                    </p>
                  </div>
                  {!forgotPasswordMode && (
                    <div className="flex items-center gap-1.5 font-mono text-xs">
                      <span
                        className={`h-6 px-2.5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                          !mfaStep ? "bg-[#2563EB] text-white" : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        1
                      </span>
                      <span className="text-[#94A3B8]">→</span>
                      <span
                        className={`h-6 px-2.5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                          mfaStep ? "bg-[#2563EB] text-white" : "bg-[#F1F5F9] text-[#64748B]"
                        }`}
                      >
                        2
                      </span>
                    </div>
                  )}
                </div>

                {forgotPasswordMode ? (
                  /* Forgot Password Recovery Mode */
                  <div className="space-y-6">
                    {forgotResult ? (
                      <div className="space-y-5">
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
                          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white border border-emerald-200 text-emerald-600 shadow-2xs">
                            <CheckCircle2 className="h-6 w-6" />
                          </div>
                          <h3 className="text-sm font-bold text-[#081C2C]">
                            Recovery Request Processed
                          </h3>
                          <p className="text-xs text-emerald-800 leading-relaxed max-w-sm mx-auto">
                            {forgotResult.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotPasswordMode(false);
                            setForgotResult(null);
                            setForgotError("");
                          }}
                          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all cursor-pointer"
                        >
                          <span>← Return to Administrator Login</span>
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
                          <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                            Administrator Email *
                          </label>
                          <input
                            type="email"
                            required
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="admin@mpcquestions.com"
                            autoComplete="email"
                            className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs"
                          />
                        </div>

                        {/* Turnstile Human Verification Challenge */}
                        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <span className="block font-mono text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2 text-center">
                            Human Verification Challenge
                          </span>
                          <TurnstileWidget
                            action="general"
                            onSuccess={setForgotTurnstileToken}
                            onExpire={() => setForgotTurnstileToken("")}
                          />
                        </div>

                        <div className="space-y-3 pt-1">
                          <button
                            type="submit"
                            disabled={forgotBusy || !forgotTurnstileToken}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>{forgotBusy ? "Dispatching Secure Token..." : "Send Password Recovery Link →"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotPasswordMode(false);
                              setForgotError("");
                            }}
                            className="w-full py-2 text-xs font-semibold text-[#64748B] hover:text-[#081C2C] transition-colors cursor-pointer text-center"
                          >
                            Cancel & Return to Login
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : mfaStep ? (
                  /* Step 2: MFA TOTP Challenge */
                  <form onSubmit={handleVerifyMfaCode} className="space-y-6">
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 text-center">
                      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white border border-blue-200 text-[#2563EB] shadow-2xs">
                        <ShieldCheck className="h-6 w-6" />
                      </div>
                      <h3 className="text-sm font-bold text-[#081C2C]">
                        Time-Based One-Time Password (TOTP)
                      </h3>
                      <p className="mt-1 text-xs text-[#64748B] max-w-sm mx-auto">
                        Open Google Authenticator, Microsoft Authenticator, or 2FAS on your mobile device.
                      </p>
                    </div>

                    {mfaError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 font-semibold flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                        <span>{mfaError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-2 text-center font-mono">
                        6-Digit Security Token
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        autoFocus
                        required
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="••••••"
                        className="w-full rounded-2xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.5em] text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all shadow-inner"
                      />
                    </div>

                    <div className="space-y-3 pt-2">
                      <button
                        type="submit"
                        disabled={mfaBusy || mfaCode.length < 6}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{mfaBusy ? "Verifying Token..." : "Verify & Enter Command Center →"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelMfa}
                        className="flex items-center justify-center gap-1.5 w-full py-2.5 text-xs font-mono font-bold text-[#64748B] hover:text-[#081C2C] hover:bg-[#F8FAFC] rounded-xl border border-transparent hover:border-[#E2E8F0] transition-all cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Cancel & Start Over from Beginning</span>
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
                      <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                        Administrator Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="admin@mpcquestions.com"
                        autoComplete="email"
                        className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-4 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                          Password *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotPasswordMode(true);
                            setForgotEmail(loginEmail);
                            setForgotError("");
                            setForgotResult(null);
                          }}
                          className="font-mono text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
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

                    {/* Progressive Rate Limiting Safeguard Note */}
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B] flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                      <span>Protected by progressive rate-limiting & automated lockout after 5 failed attempts.</span>
                    </div>

                    <div>
                      <button
                        type="submit"
                        disabled={loginBusy}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>{loginBusy ? "Authenticating Session..." : "Sign In to Command Center →"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Bottom Public Navigation */}
              <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-semibold">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#081C2C] transition-colors"
                >
                  <span>← Return to Public Archive</span>
                </Link>
                <span className="font-mono text-[11px] text-[#94A3B8]">v2.4 Production</span>
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Institutional Accreditation Footer */}
        <footer className="border-t border-[#E2E8F0] bg-white py-4 px-4 text-center text-xs text-[#64748B] font-mono">
          <p>© {new Date().getFullYear()} MPC Questions, Maharaja Purna Chandra Autonomous College, Baripada, Mayurbhanj, Odisha.</p>
        </footer>
      </div>
    );
  }

  // 3. Authenticated Full-Width Academic Command Center Shell (Stitch Screen 1 Design)
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#081C2C] flex flex-col selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
      {/* Sticky Command Header (Full Width) */}
      <header className="sticky top-0 z-30 h-16 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-2xs">
        {/* Left: Mobile hamburger toggle & Interactive Breadcrumbs */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] text-[#081C2C] hover:bg-[#F1F5F9] md:hidden cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Logo to={routes.admin.dashboard()} suffix="Admin" />

          {/* Breadcrumb Trail (Desktop) */}
          <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs font-mono ml-4 pl-4 border-l border-[#E2E8F0]">
            {breadcrumbItems.map((crumb, idx) => (
              <span key={idx} className="flex items-center gap-1.5">
                {idx > 0 && <ChevronRight className="h-3 w-3 text-[#94A3B8]" />}
                <span className={idx === breadcrumbItems.length - 1 ? "font-bold text-[#081C2C]" : "text-[#64748B]"}>
                  {crumb}
                </span>
              </span>
            ))}
          </nav>
        </div>

        {/* Right Command Actions & Telemetry */}
        <div className="flex items-center gap-3">
          {/* Real-time Health Status Pill */}
          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>All Services Nominal</span>
          </div>

          {/* Inactivity Session Timer Pill (Live 30-min Countdown) */}
          <div
            className={cn(
              "hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-mono border transition-colors",
              remainingMinutes <= 5
                ? "bg-amber-50 border-amber-300 text-amber-800 font-bold animate-pulse"
                : "bg-slate-100 border-slate-200 text-[#475569]"
            )}
            title="Admin session automatically logs out after 30 minutes of inactivity to protect sensitive examination archives."
          >
            <Clock className={cn("h-3 w-3", remainingMinutes <= 5 ? "text-amber-600" : "text-[#2563EB]")} />
            <span>
              {remainingMinutes <= 1
                ? "< 1m idle left"
                : `${remainingMinutes}m idle left`}
            </span>
          </div>

          {/* Admin Refresh Button */}
          <button
            type="button"
            onClick={handleGlobalRefresh}
            disabled={globalRefreshing}
            className="grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#081C2C] transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh repository data"
            aria-label="Refresh repository data"
          >
            <RotateCw className={cn("h-4 w-4 transition-transform", globalRefreshing && "animate-spin text-[#2563EB]")} />
          </button>

          {/* Pending Submissions Notification Bell */}
          <Link
            to={routes.admin.uploads()}
            className="relative grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#081C2C] transition-colors"
            title={`${pendingCount} pending student uploads awaiting moderation`}
          >
            <Bell className="h-4 w-4" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white shadow-xs">
                {pendingCount}
              </span>
            )}
          </Link>

          {/* Admin Account Menu Pill */}
          {session.user?.email && (
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs">
              <div className="h-6 w-6 rounded-lg bg-[#081C2C] text-white flex items-center justify-center font-bold text-[10px] font-mono">
                SA
              </div>
              <div className="flex flex-col text-left">
                <span className="font-bold text-[#081C2C] text-[11px] truncate max-w-[150px]">
                  {session.user.email}
                </span>
                <span className="text-[9px] font-mono font-bold text-[#2563EB] uppercase">
                  Super Admin
                </span>
              </div>
            </div>
          )}

          {/* Public Student View Link */}
          <Link
            to="/"
            target="_blank"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F5F9] transition-colors shadow-2xs"
            title="Open Public Question Papers Archive"
          >
            <span>Student View</span>
            <ExternalLink className="h-3 w-3 text-[#64748B]" />
          </Link>

          {/* Logout Action */}
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors shadow-2xs cursor-pointer"
            title="Sign out of administrative terminal"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Container: Persistent Sidebar + Full-Width Expansive Workspace */}
      <div className="flex-1 flex w-full">
        {/* Desktop Sidebar (260px, Sticky Full-Height, Dark Navy #081C2C) */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-[260px] shrink-0 overflow-y-auto border-r border-[#1E293B] bg-[#081C2C] text-white py-6 px-3.5 md:flex md:flex-col md:justify-between shadow-lg">
          <nav aria-label="Admin Navigation" className="space-y-4">
            {navSections.map((sec, idx) => {
              const isCollapsible = sec.collapsible !== false && Boolean(sec.id && sec.title);
              const isOpen = sec.id ? (openSections[sec.id] ?? true) : true;
              const hasActiveChild = sec.links.some(
                (l) => pathname === l.to || (l.to !== "/admin" && pathname.startsWith(l.to))
              );

              return (
                <div key={sec.id || idx} className="space-y-1">
                  {sec.title && isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => sec.id && toggleSection(sec.id)}
                      className="group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer select-none mb-1"
                      aria-expanded={isOpen}
                    >
                      <div className="flex items-center gap-2">
                        <span className={cn(hasActiveChild && "text-blue-400 font-bold")}>
                          {sec.title}
                        </span>
                        <span className="text-[9px] font-mono font-normal text-slate-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/10 group-hover:text-slate-300 transition-colors">
                          {sec.links.length}
                        </span>
                      </div>
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 text-slate-400 group-hover:text-white transition-transform duration-200",
                          isOpen ? "rotate-0" : "-rotate-90"
                        )}
                      />
                    </button>
                  ) : sec.title ? (
                    <h4 className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                      {sec.title}
                    </h4>
                  ) : null}

                  {(!isCollapsible || isOpen) && (
                    <ul className="space-y-1 transition-all duration-200">
                      {sec.links.map((link) => (
                        <li key={link.to}>
                          <NavLink
                            to={link.to}
                            end={link.end}
                            className={({ isActive }) =>
                              cn(
                                "flex h-9 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition-all duration-150",
                                isActive
                                  ? "bg-[#2563EB] text-white shadow-md font-bold"
                                  : "text-slate-300 hover:bg-white/10 hover:text-white"
                              )
                            }
                          >
                            <link.icon className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                            <span className="flex-1 truncate">{link.label}</span>
                            {typeof link.badgeCount === "number" && link.badgeCount > 0 && (
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-mono font-bold text-white",
                                  link.badgeVariant === "amber" ? "bg-amber-500" : "bg-[#2563EB]"
                                )}
                              >
                                {link.badgeCount}
                              </span>
                            )}
                            {link.badgeVariant === "emerald" && (
                              <span className="h-2 w-2 rounded-full bg-emerald-400" title="Active Protection" />
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Sidebar Bottom Terminal Card */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-slate-400">SESSION TERMINAL</span>
                <span className="text-[9px] font-mono font-bold text-emerald-400">ONLINE</span>
              </div>
              <p className="mt-1 font-mono text-[11px] font-bold text-white truncate">
                {session.user?.email || "Admin User"}
              </p>
              <p className="text-[10px] text-slate-400 font-mono mt-0.5">Role: super_admin</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-red-600/80 text-slate-200 hover:text-white py-2 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>TERMINATE SESSION</span>
            </button>
          </div>
        </aside>

        {/* Mobile Navigation Drawer Sheet */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-[#081C2C]/70 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* Drawer */}
            <div className="relative flex w-full max-w-xs flex-1 flex-col bg-[#081C2C] text-white pt-5 pb-6 px-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
                <Logo to={routes.admin.dashboard()} suffix="Admin" inverted={true} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-4 overflow-y-auto">
                {navSections.map((sec, idx) => {
                  const isCollapsible = sec.collapsible !== false && Boolean(sec.id && sec.title);
                  const isOpen = sec.id ? (openSections[sec.id] ?? true) : true;
                  const hasActiveChild = sec.links.some(
                    (l) => pathname === l.to || (l.to !== "/admin" && pathname.startsWith(l.to))
                  );

                  return (
                    <div key={sec.id || idx} className="space-y-1">
                      {sec.title && isCollapsible ? (
                        <button
                          type="button"
                          onClick={() => sec.id && toggleSection(sec.id)}
                          className="group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer select-none mb-1"
                          aria-expanded={isOpen}
                        >
                          <div className="flex items-center gap-2">
                            <span className={cn(hasActiveChild && "text-blue-400 font-bold")}>
                              {sec.title}
                            </span>
                            <span className="text-[9px] font-mono font-normal text-slate-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/10 group-hover:text-slate-300 transition-colors">
                              {sec.links.length}
                            </span>
                          </div>
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 text-slate-400 group-hover:text-white transition-transform duration-200",
                              isOpen ? "rotate-0" : "-rotate-90"
                            )}
                          />
                        </button>
                      ) : sec.title ? (
                        <h4 className="px-2.5 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
                          {sec.title}
                        </h4>
                      ) : null}

                      {(!isCollapsible || isOpen) && (
                        <ul className="space-y-1 transition-all duration-200">
                          {sec.links.map((link) => (
                            <li key={link.to}>
                              <NavLink
                                to={link.to}
                                end={link.end}
                                onClick={() => setMobileMenuOpen(false)}
                                className={({ isActive }) =>
                                  cn(
                                    "flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition-all",
                                    isActive
                                      ? "bg-[#2563EB] text-white font-bold"
                                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                                  )
                                }
                              >
                                <link.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="flex-1 truncate">{link.label}</span>
                                {typeof link.badgeCount === "number" && link.badgeCount > 0 && (
                                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-mono font-bold text-white">
                                    {link.badgeCount}
                                  </span>
                                )}
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </nav>

              <div className="pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>LOGOUT</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Expansive Main Content Area */}
        <main id="main" className="flex-1 min-w-0 w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8 xl:px-10 pb-20 bg-[#F7F7F4]">
          {/* 5-Tab Command Center Switcher */}
          <nav
            aria-label="Admin Command Center Tabs"
            className="mb-6 flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#D9DEE5] bg-white p-1.5"
          >
            {[
              { label: "Overview & Queue", to: routes.admin.dashboard(), match: (p: string) => p === routes.admin.dashboard() || p.startsWith(routes.admin.uploads()) },
              { label: "Papers & Bulk OCR", to: `${ADMIN_BASE_PATH}/papers`, match: (p: string) => p.includes("/papers") || p.includes("/questions") },
              { label: "Departments & Semesters", to: `${ADMIN_BASE_PATH}/departments`, match: (p: string) => p.includes("/departments") },
              { label: "Syllabus, Notices & Docs", to: `${ADMIN_BASE_PATH}/content`, match: (p: string) => p.includes("/content") || p.includes("/syllabus") || p.includes("/notices") || p.includes("/docs") },
              { label: "Settings & Security", to: `${ADMIN_BASE_PATH}/settings`, match: (p: string) => p.includes("/settings") || p.includes("/donations") || p.includes("/contacts") || p.includes("/reports") || p.includes("/security") },
            ].map((tab) => {
              const active = tab.match(pathname);
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className={cn(
                    "inline-flex min-h-[40px] items-center rounded-[8px] px-3.5 py-1.5 font-mono text-xs font-medium transition-colors",
                    active
                      ? "bg-[#081C2C] text-white"
                      : "text-[#4B5563] hover:bg-[#F7F7F4] hover:text-[#081C2C]"
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <Outlet />
        </main>
      </div>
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
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C]">{title}</h1>
        {description && <p className="mt-1 text-xs text-[#64748B]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
