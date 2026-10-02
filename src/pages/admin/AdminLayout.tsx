import {
  Award,
  BookMarked,
  BookOpen,
  Building2,
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  FileStack,
  FileText,
  Flag,
  GitBranch,
  Inbox,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  QrCode,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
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
import { useAdminSession } from "@/hooks/useAdminSession";
import { logAdminAction } from "@/services/auditService";
import { checkMfaRequirement, getMfaFactors, verifyMfaChallenge } from "@/services/mfaService";

interface NavSection {
  title?: string;
  links: {
    to: string;
    label: string;
    icon: any;
    end?: boolean;
    badgeCount?: number;
  }[];
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const toast = useToast();
  useSyncExternalStore(store.subscribe, store.version);
  const pendingCount = store.get().uploads.filter((u) => u.status === "pending").length;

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

  // Inactivity timeout (30 minutes)
  const handleSessionExpired = useCallback(() => {
    setSession(null);
    setPendingSession(null);
    setMfaStep(false);
    toast("Your admin session expired due to 30 minutes of inactivity.", "error");
  }, [toast]);

  useAdminSession(Boolean(session?.user), handleSessionExpired, 30);

  // Mobile drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const verifySession = async (s: any) => {
      if (!s?.user) {
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
        return;
      }

      // Server-side authoritative admin check via SECURITY DEFINER RPC
      try {
        const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin", { lookup_uid: s.user.id });
        if (rpcError || !isAdmin) {
          console.warn("[AdminAuth] Unauthorized account rejected by server-side is_admin check.", rpcError);
          await supabase.auth.signOut();
          setSession(null);
          setPendingSession(null);
          setMfaStep(false);
          setAuthLoading(false);
          return;
        }
      } catch (authErr) {
        console.error("[AdminAuth] Failed to verify admin authorization with database:", authErr);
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
        setSession(null);
        setPendingSession(null);
        setMfaStep(false);
        setAuthLoading(false);
      } else {
        verifySession(s);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.title = "Admin Portal — MPC Questions";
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
          setPendingSession(data.session);
          setMfaFactorId(mfaStatus.factorId);
          setMfaStep(true);
          setMfaCode("");
          setMfaError("");
          setSession(null);
        } else {
          resetAdminLoginLock();
          setSession(data.session);
          await logAdminAction({
            action: "AUTH_LOGIN_SUCCESS",
            metadata: { mfaEnforced: false },
          });
          toast("Welcome to MPC Questions Admin", "success");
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
        resetAdminLoginLock();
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
        toast("Two-factor authentication verified. Welcome!", "success");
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
    await supabase.auth.signOut();
    setPendingSession(null);
    setMfaStep(false);
    setMfaFactorId("");
    setMfaCode("");
    setMfaError("");
    setLoginEmail("");
    setLoginPassword("");
    setShowPassword(false);
    setLoginError("");
  };

  const handleLogout = async () => {
    try {
      await logAdminAction({ action: "AUTH_LOGOUT" });
      await supabase.auth.signOut();
    } catch {
      // ignore
    } finally {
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

  const navSections: NavSection[] = [
    {
      links: [
        { to: routes.admin.dashboard(), label: "Dashboard", icon: LayoutDashboard, end: true },
      ],
    },
    {
      title: "Content",
      links: [
        { to: routes.admin.questions(), label: "Question Papers", icon: FileStack },
        {
          to: routes.admin.uploads(),
          label: "Pending Uploads",
          icon: Inbox,
          badgeCount: pendingCount,
        },
        { to: routes.admin.notices(), label: "Notices & Popups", icon: Megaphone },
        { to: routes.admin.docs(), label: "Documentation", icon: BookMarked },
      ],
    },
    {
      title: "Academic Data",
      links: [
        { to: routes.admin.colleges(), label: "Colleges", icon: Building2 },
        { to: routes.admin.categories(), label: "Categories", icon: Layers },
        { to: routes.admin.streams(), label: "Streams", icon: GitBranch },
        { to: routes.admin.courses(), label: "Courses", icon: BookOpen },
        { to: routes.admin.semesters(), label: "Semesters", icon: Calendar },
        { to: routes.admin.papers(), label: "Papers / Subjects", icon: FileText },
        { to: routes.admin.examTypes(), label: "Exam Types", icon: Award },
      ],
    },
    {
      title: "Settings & Support",
      links: [
        { to: routes.admin.reports(), label: "Paper Reports", icon: Flag },
        { to: routes.admin.donations(), label: "Donation & UPI", icon: QrCode },
        { to: routes.admin.security(), label: "Security & Logs", icon: ShieldCheck },
      ],
    },
  ];

  // 1. Loading screen while checking initial session
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F7F4] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto" />
          <p className="mt-3 font-mono text-xs text-[#667085]">Checking admin authorization...</p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated Login Gate
  if (!session) {
    return (
      <div className="min-h-screen bg-[#F7F7F4] bg-archive-grid flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <Logo to="/" suffix="Admin" />
          <h2 className="mt-6 text-2xl sm:text-3xl font-extrabold text-[#081C2C] tracking-tight">
            Administrator Sign In
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#667085]">
            Access restricted to authorized maintainers of MPC Autonomous College archive.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            {mfaStep ? (
              <form onSubmit={handleVerifyMfaCode} className="space-y-5">
                <div className="text-center">
                  <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-[#2563EB]">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-[#081C2C]">
                    Two-Factor Authentication
                  </h3>
                  <p className="mt-1 text-xs text-[#667085]">
                    Enter the 6-digit verification code from your Google Authenticator or Authy app.
                  </p>
                </div>

                {mfaError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
                    {mfaError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 text-center">
                    6-Digit Security Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3 text-center font-mono text-xl font-bold tracking-widest text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="submit"
                    disabled={mfaBusy || mfaCode.length < 6}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{mfaBusy ? "Verifying..." : "Verify & Sign In"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelMfa}
                    className="w-full py-2 text-xs font-semibold text-[#667085] hover:text-[#081C2C] transition-colors cursor-pointer"
                  >
                    Cancel & Return to Login
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-5">
                {loginError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 leading-relaxed font-medium">
                    {loginError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                    Admin Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@example.com"
                    autoComplete="off"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] pl-4 pr-11 py-2.5 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>{loginBusy ? "Authenticating..." : "Sign In to Admin Portal"}</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-[#D9DEE5] text-center">
                  <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#667085] hover:text-[#081C2C]"
                  >
                    <span>Return to Public Website</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Authenticated Admin Interface
  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#081C2C]">
      {/* Stable Opaque Admin Header */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#D9DEE5] bg-white shadow-xs">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {/* Mobile hamburger menu button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-[#D9DEE5] text-[#081C2C] hover:bg-[#F1F3F5] md:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Logo to={routes.admin.dashboard()} suffix="Admin" />
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            {session.user?.email && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-1 text-xs font-medium text-[#4B5563]">
                <Shield className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="truncate max-w-[160px]">{session.user.email}</span>
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 text-xs font-semibold text-[#4B5563] hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors shadow-2xs cursor-pointer"
              title="Sign out of admin session"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <Link
              to="/"
              target="_blank"
              className="flex h-8 items-center gap-1.5 rounded-lg bg-[#081C2C] px-3 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
            >
              <span>Student View</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Body with Desktop Sidebar + Main Content */}
      <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Desktop Sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-[#D9DEE5] bg-white py-6 pr-4 md:block">
          <nav aria-label="Admin Navigation" className="space-y-6">
            {navSections.map((sec, idx) => (
              <div key={idx}>
                {sec.title && (
                  <h4 className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#667085] mb-1.5">
                    {sec.title}
                  </h4>
                )}
                <ul className="space-y-1">
                  {sec.links.map((link) => (
                    <li key={link.to}>
                      <NavLink
                        to={link.to}
                        end={link.end}
                        className={({ isActive }) =>
                          cn(
                            "flex h-9 items-center gap-2.5 rounded-lg px-3 text-xs font-semibold transition-all",
                            isActive
                              ? "bg-blue-50 text-[#2563EB] border-l-4 border-[#2563EB] shadow-2xs font-bold"
                              : "text-[#4B5563] hover:bg-[#F1F3F5] hover:text-[#081C2C]"
                          )
                        }
                      >
                        <link.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1 truncate">{link.label}</span>
                        {typeof link.badgeCount === "number" && link.badgeCount > 0 && (
                          <span className="rounded-full bg-[#2563EB] px-2 py-0.2 text-[10px] font-bold text-white">
                            {link.badgeCount}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-60 flex md:hidden">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-[#081C2C]/50 transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* Drawer */}
            <div className="relative flex w-full max-w-xs flex-1 flex-col bg-white pt-5 pb-6 px-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-4 mb-4">
                <Logo to={routes.admin.dashboard()} suffix="Admin" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C]"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-6 overflow-y-auto">
                {navSections.map((sec, idx) => (
                  <div key={idx}>
                    {sec.title && (
                      <h4 className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#667085] mb-1.5">
                        {sec.title}
                      </h4>
                    )}
                    <ul className="space-y-1">
                      {sec.links.map((link) => (
                        <li key={link.to}>
                          <NavLink
                            to={link.to}
                            end={link.end}
                            onClick={() => setMobileMenuOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                "flex h-10 items-center gap-3 rounded-lg px-3 text-xs font-semibold transition-all",
                                isActive
                                  ? "bg-blue-50 text-[#2563EB] border-l-4 border-[#2563EB] font-bold"
                                  : "text-[#4B5563] hover:bg-[#F1F3F5] hover:text-[#081C2C]"
                              )
                            }
                          >
                            <link.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="flex-1 truncate">{link.label}</span>
                            {typeof link.badgeCount === "number" && link.badgeCount > 0 && (
                              <span className="rounded-full bg-[#2563EB] px-2 py-0.2 text-[10px] font-bold text-white">
                                {link.badgeCount}
                              </span>
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>

              <div className="pt-4 border-t border-[#D9DEE5]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content Area with Normal Page Scroll */}
        <main id="main" className="min-w-0 flex-1 py-8 px-0 sm:px-6 lg:px-8 pb-20">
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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#D9DEE5] pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C]">{title}</h1>
        {description && <p className="mt-1 text-xs text-[#667085]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
