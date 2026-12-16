import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { parseUserAgent } from "@/hooks/useAdminSession";
import { supabase } from "@/lib/supabase";
import { getAuditLogs, logAdminAction, type AdminAuditLogItem } from "@/services/auditService";
import {
  enrollMfaTotp,
  getMfaFactors,
  unenrollMfaFactor,
  verifyMfaChallenge,
  type MfaEnrollmentResponse,
  type MfaFactorInfo,
} from "@/services/mfaService";
import {
  changeAdminPassword,
  validatePasswordPolicy,
  type PasswordPolicyCheck,
} from "@/services/adminAuthService";
import { AdminHeading } from "./AdminLayout";

export default function SecuritySettings() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"overview" | "audit" | "mfa" | "session" | "password">("overview");

  // MFA state
  const [factors, setFactors] = useState<MfaFactorInfo[]>([]);
  const [hasMfa, setHasMfa] = useState(false);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [enrollModal, setEnrollModal] = useState(false);
  const [enrollData, setEnrollData] = useState<MfaEnrollmentResponse | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [confirmAction, setConfirmAction] = useState<
    | { type: "disable_mfa"; factorId: string }
    | { type: "sign_out_others" }
    | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditFilter, setAuditFilter] = useState("");

  // Current session info
  const [deviceInfo, setDeviceInfo] = useState<any>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const passwordPolicy = validatePasswordPolicy(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmNewPassword;
  const isDifferentPassword = newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword;

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current administrator password.");
      return;
    }

    if (!passwordPolicy.isValid) {
      setPasswordError(passwordPolicy.errors[0] || "New password does not satisfy administrative policy.");
      return;
    }

    if (!passwordsMatch) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    if (!isDifferentPassword) {
      setPasswordError("New password cannot be identical to your current password.");
      return;
    }

    setPasswordBusy(true);

    try {
      const res = await changeAdminPassword(currentPassword, newPassword, confirmNewPassword);
      if (res.success) {
        setPasswordSuccess(res.message);
        toast(res.message, "success");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
      } else {
        setPasswordError(res.message);
      }
    } catch (err: any) {
      setPasswordError(err.message || "Failed to update password.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const loadMfa = async () => {
    setMfaLoading(true);
    try {
      const res = await getMfaFactors();
      setFactors(res.factors);
      setHasMfa(res.hasVerifiedTotp);
    } catch {
      // ignore
    } finally {
      setMfaLoading(false);
    }
  };

  const loadLogs = async () => {
    setAuditLoading(true);
    try {
      const logs = await getAuditLogs(100);
      setAuditLogs(logs);
    } catch {
      // ignore
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    loadMfa();
    loadLogs();
    if (typeof navigator !== "undefined") {
      setDeviceInfo(parseUserAgent(navigator.userAgent));
    }
  }, []);

  // MFA Handlers
  const handleStartEnroll = async () => {
    setVerifyError("");
    setVerifyCode("");
    setVerifyBusy(true);
    try {
      const res = await enrollMfaTotp();
      setEnrollData(res);
      setEnrollModal(true);
    } catch (err: any) {
      toast(err.message || "Could not start MFA enrollment.", "error");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleVerifyEnroll = async () => {
    if (!enrollData || !verifyCode.trim()) return;
    setVerifyBusy(true);
    setVerifyError("");
    try {
      const res = await verifyMfaChallenge(enrollData.factorId, verifyCode);
      if (res.success) {
        toast("MFA / Two-Factor Authentication enabled successfully!", "success");
        await logAdminAction({
          action: "MFA_ENABLED",
          metadata: { factorId: enrollData.factorId },
        });
        setEnrollModal(false);
        setEnrollData(null);
        setVerifyCode("");
        loadMfa();
      } else {
        setVerifyError(res.error || "Invalid authenticator code. Please try again.");
      }
    } catch (err: any) {
      setVerifyError(err.message || "Failed to verify code.");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleDisableMfa = (factorId: string) => {
    setConfirmAction({ type: "disable_mfa", factorId });
  };

  const handleSignOutAllOther = () => {
    setConfirmAction({ type: "sign_out_others" });
  };

  const handleConfirmSecurityAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.type === "disable_mfa") {
        const res = await unenrollMfaFactor(confirmAction.factorId);
        if (res.success) {
          toast("Two-factor authentication disabled.", "info");
          await logAdminAction({
            action: "MFA_DISABLED",
            metadata: { factorId: confirmAction.factorId },
          });
          loadMfa();
        } else {
          toast(res.error || "Failed to remove authenticator.", "error");
        }
      } else {
        await supabase.auth.signOut({ scope: "others" });
        toast("Signed out of all other sessions.", "success");
        await logAdminAction({ action: "SESSION_REVOKED_OTHERS" });
      }
      setConfirmAction(null);
    } catch {
      toast(
        confirmAction.type === "disable_mfa"
          ? "Error disabling MFA."
          : "Failed to sign out other sessions.",
        "error"
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  const filteredLogs = auditLogs.filter((log) => {
    if (!auditFilter) return true;
    const q = auditFilter.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      (log.target_type && log.target_type.toLowerCase().includes(q)) ||
      (log.admin_email && log.admin_email.toLowerCase().includes(q)) ||
      (log.target_id && log.target_id.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <AdminHeading
        title="Security & Audit Trail"
        description="Two-factor authentication, active session policies, and immutable system audit trail."
      />

      {/* Navigation Pills */}
      <div className="flex border-b border-[#D9DEE5]">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-[2px] ${
            activeTab === "overview"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#667085] hover:text-[#081C2C]"
          }`}
        >
          Security Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`px-4 py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-[2px] ${
            activeTab === "audit"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#667085] hover:text-[#081C2C]"
          }`}
        >
          Audit Trail ({auditLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("mfa")}
          className={`px-4 py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-[2px] flex items-center gap-1.5 ${
            activeTab === "mfa"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#667085] hover:text-[#081C2C]"
          }`}
        >
          <span>Two-Factor Auth (MFA)</span>
          {hasMfa && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("session")}
          className={`px-4 py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-[2px] ${
            activeTab === "session"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#667085] hover:text-[#081C2C]"
          }`}
        >
          Session & Device
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("password")}
          className={`px-4 py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-[2px] flex items-center gap-1.5 ${
            activeTab === "password"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#667085] hover:text-[#081C2C]"
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>Password & Credentials</span>
        </button>
      </div>

      {/* TAB 0: SECURITY OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Status Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Database RLS
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  ACTIVE
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-[#081C2C]">Server-Enforced</p>
              <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                19 tables locked with <code className="font-mono text-[11px] bg-[#F7F7F4] px-1 py-0.5 rounded">is_admin()</code> SECURITY DEFINER check.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Two-Factor Auth
                </span>
                {hasMfa ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    ENFORCED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-700">
                    <ShieldAlert className="h-3 w-3" />
                    OFF
                  </span>
                )}
              </div>
              <p className="mt-3 text-lg font-bold text-[#081C2C]">
                {hasMfa ? "Authenticator App" : "Password Only"}
              </p>
              <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                {hasMfa
                  ? "TOTP 6-digit challenge required on every login attempt."
                  : "Enable TOTP authenticator in MFA tab for 2-step verification."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Session Idle Policy
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-mono font-bold text-[#2563EB]">
                  <Clock className="h-3 w-3" />
                  30 MIN
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-[#081C2C]">Auto-Revoke</p>
              <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                Active idle tracking revokes JWT on 30 minutes of no user interaction.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Audit Trail
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                  <Shield className="h-3 w-3" />
                  APPEND-ONLY
                </span>
              </div>
              <p className="mt-3 text-lg font-bold text-[#081C2C]">{auditLogs.length} Events</p>
              <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                Immutable table. Logs cannot be edited or fabricated by normal admins.
              </p>
            </div>
          </div>

          {/* Security Recommendations & Quick Setup */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
              Security Recommendations
            </h3>
            <div className="space-y-3">
              {!hasMfa ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 leading-relaxed">
                  <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold text-amber-950">Action Recommended: Enable Two-Factor Authentication</p>
                    <p className="mt-0.5 text-amber-800">
                      Your administrator account currently relies on password authentication. Scan a QR code using Google Authenticator or Microsoft Authenticator to protect administrative operations from credential leaks.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("mfa")}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] text-white px-3 py-1.5 font-mono text-[11px] font-bold hover:bg-[#2563EB] transition-colors cursor-pointer"
                    >
                      Configure Authenticator App →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 leading-relaxed">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-emerald-950">High Security Assurance Level Active</p>
                    <p className="mt-0.5 text-emerald-800">
                      TOTP multi-factor verification is enforced. Unauthenticated or single-factor sessions cannot access administrative endpoints.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 text-xs text-[#081C2C] leading-relaxed">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Dangerous Action Confirmation Active</p>
                  <p className="mt-0.5 text-[#667085]">
                    All destructive operations (paper deletion, course deletion, category removal) require explicit manual confirmation by typing "DELETE" in the modal.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 text-xs text-[#081C2C] leading-relaxed">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Strict Security Headers Active</p>
                  <p className="mt-0.5 text-[#667085]">
                    Production headers enforce HSTS (31536000 seconds), X-Frame-Options (SAMEORIGIN), X-Content-Type-Options (nosniff), and strict Content-Security-Policy.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Recent Activity & Device Context */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Audit Events */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4 border-b border-[#E5E7EB] pb-3">
                <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                  Recent Security Events
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("audit")}
                  className="font-mono text-xs text-[#2563EB] hover:underline font-bold"
                >
                  View All ({auditLogs.length}) →
                </button>
              </div>

              <div className="space-y-3">
                {auditLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F7F4] p-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#081C2C]">{log.action}</span>
                      {log.target_type && (
                        <span className="ml-2 rounded bg-white px-1.5 py-0.5 border border-[#D9DEE5] text-[10px] font-mono text-[#667085]">
                          {log.target_type}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-[#667085]">
                      {new Date(log.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
                {auditLogs.length === 0 && (
                  <p className="text-xs text-[#667085] py-4 text-center">No audit records logged yet.</p>
                )}
              </div>
            </div>

            {/* Current Device Context */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4 border-b border-[#E5E7EB] pb-3">
                <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                  Active Session Context
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("session")}
                  className="font-mono text-xs text-[#2563EB] hover:underline font-bold"
                >
                  Manage Sessions →
                </button>
              </div>

              {deviceInfo ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F7F4] border border-[#E5E7EB] text-xs">
                    <span className="text-[#667085]">Browser & Operating System</span>
                    <span className="font-bold text-[#081C2C] font-mono">
                      {deviceInfo.browser} on {deviceInfo.os}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F7F4] border border-[#E5E7EB] text-xs">
                    <span className="text-[#667085]">Form Factor</span>
                    <span className="font-bold text-[#081C2C] font-mono">{deviceInfo.deviceType}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F7F4] border border-[#E5E7EB] text-xs">
                    <span className="text-[#667085]">Status</span>
                    <span className="font-bold text-emerald-600 font-mono">Current Active Session</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#667085] py-4 text-center">Reading session context...</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: AUDIT TRAIL */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9CA3AF]" />
              <input
                type="text"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Filter by action, target or email..."
                className="h-9 w-full rounded-xl border border-[#D9DEE5] bg-white pl-8 pr-3 text-xs text-[#081C2C] placeholder:text-[#9CA3AF] shadow-2xs focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={loadLogs}
              disabled={auditLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${auditLoading ? "animate-spin" : ""}`} />
              <span>Refresh Trail</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[#D9DEE5] bg-white shadow-paper overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4] font-mono text-[11px] font-bold text-[#667085] uppercase">
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Admin Email</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {auditLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#667085]">
                        Loading audit trail...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#667085]">
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const isDanger = log.action.includes("DELETE") || log.action.includes("FAILED");
                      const isCreate = log.action.includes("CREATE") || log.action.includes("ENABLED");
                      const isUpdate = log.action.includes("UPDATE") || log.action.includes("APPROVE");

                      return (
                        <tr key={log.id} className="hover:bg-[#F9FAFB] transition-colors">
                          <td className="py-3 px-4 font-mono font-bold">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider ${
                                isDanger
                                  ? "bg-red-50 text-red-700 border border-red-200"
                                  : isCreate
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : isUpdate
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-gray-100 text-gray-700 border border-gray-200"
                              }`}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-gray-800">
                            {log.target_type ? (
                              <span>
                                {log.target_type}
                                {log.target_id && (
                                  <span className="text-[#9CA3AF] ml-1">#{log.target_id.slice(0, 8)}</span>
                                )}
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-gray-600">{log.admin_email}</td>
                          <td className="py-3 px-4 font-mono text-gray-500 whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString([], {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 px-4 text-gray-500 font-mono text-[11px] max-w-xs truncate">
                            {Object.keys(log.metadata || {}).length > 0
                              ? JSON.stringify(log.metadata)
                              : "-"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TWO-FACTOR AUTH (MFA) */}
      {activeTab === "mfa" && (
        <div className="space-y-6 max-w-2xl">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                    hasMfa ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {hasMfa ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#081C2C]">
                    Authenticator App (TOTP)
                  </h3>
                  <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                    Protect your administrative account with Google Authenticator, Authy, or Microsoft Authenticator. When enabled, signing in requires your password plus a 6-digit verification code generated on your phone.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                        hasMfa
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {hasMfa ? "● ACTIVE & ENFORCED" : "○ NOT CONFIGURED"}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                {hasMfa ? (
                  <button
                    type="button"
                    onClick={() => {
                      const verified = factors.find((f) => f.status === "verified") || factors[0];
                      if (verified?.id) handleDisableMfa(verified.id);
                    }}
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 font-mono text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    Remove 2FA
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartEnroll}
                    disabled={verifyBusy}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer shadow-2xs"
                  >
                    Setup 2FA Now
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SESSION & DEVICE */}
      {activeTab === "session" && (
        <div className="space-y-6 max-w-2xl">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#081C2C]">
              <Laptop className="h-4 w-4 text-[#2563EB]" />
              <span>Current Admin Session & Environment</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                <span className="text-[#667085] block mb-1">OPERATING SYSTEM</span>
                <span className="text-sm font-bold text-[#081C2C]">{deviceInfo?.os || "Windows"}</span>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                <span className="text-[#667085] block mb-1">BROWSER</span>
                <span className="text-sm font-bold text-[#081C2C]">{deviceInfo?.browser || "Web Browser"}</span>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                <span className="text-[#667085] block mb-1">DEVICE CLASSIFICATION</span>
                <span className="text-sm font-bold text-[#081C2C]">{deviceInfo?.deviceType || "Desktop"}</span>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                <span className="text-[#667085] block mb-1">INACTIVITY AUTO-LOCKOUT</span>
                <span className="text-sm font-bold text-emerald-700">30-Minute Idle Timeout Active</span>
              </div>
            </div>

            <div className="border-t border-[#D9DEE5] pt-4 flex justify-end">
              <button
                type="button"
                onClick={handleSignOutAllOther}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 font-mono text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out All Other Sessions</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PASSWORD & CREDENTIALS */}
      {activeTab === "password" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-3 border-b border-[#E5E7EB] pb-4 mb-6">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2563EB] border border-blue-200">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#081C2C]">Change Administrator Password</h3>
                <p className="text-xs text-[#667085]">
                  Update your primary administrative login passphrase with mandatory identity re-authentication.
                </p>
              </div>
            </div>

            {passwordError && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 leading-relaxed font-semibold flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 leading-relaxed font-semibold flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-5 max-w-xl">
              {/* Current Password Field */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                  Current Password *
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
                    title={showCurrentPassword ? "Hide password" : "Show password"}
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Required for identity re-authentication before password mutation.
                </p>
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

              {/* Confirm New Password Field */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5 font-mono">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmNewPassword ? "text" : "password"}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-4 pr-11 py-3 text-sm text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-2xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
                    title={showConfirmNewPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Real-time Checklist */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
                <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Administrative Password Policy Checklist
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {passwordPolicy.hasMinLength ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={passwordPolicy.hasMinLength ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      At least 12 characters ({newPassword.length}/12)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {passwordPolicy.hasUppercase ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={passwordPolicy.hasUppercase ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      Uppercase letter (A-Z)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {passwordPolicy.hasLowercase ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={passwordPolicy.hasLowercase ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      Lowercase letter (a-z)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {passwordPolicy.hasNumber ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={passwordPolicy.hasNumber ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      Number (0-9)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {passwordPolicy.hasSpecialChar ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={passwordPolicy.hasSpecialChar ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      Special character (!@#$...)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDifferentPassword ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#94A3B8] shrink-0" />
                    )}
                    <span className={isDifferentPassword ? "text-emerald-700 font-medium" : "text-[#64748B]"}>
                      Different from current
                    </span>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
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

              {/* Protective Notice */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B] flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                <span>Updating your password automatically revokes active sessions on all other devices.</span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={
                    passwordBusy ||
                    !currentPassword ||
                    !passwordPolicy.isValid ||
                    !passwordsMatch ||
                    !isDifferentPassword
                  }
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-6 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#2563EB] transition-all disabled:opacity-40 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{passwordBusy ? "Updating Credentials..." : "Update Password & Revoke Other Sessions →"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MFA Setup Modal */}
      <Modal
        open={enrollModal}
        onClose={() => setEnrollModal(false)}
        title="Setup Authenticator App (TOTP)"
        size="md"
      >
        <div className="space-y-5">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            1. Open Google Authenticator or Authy on your phone.<br />
            2. Scan the QR code below, or manually enter the secret key.<br />
            3. Enter the 6-digit code shown in your app to activate.
          </p>

          {enrollData?.qrCode && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D9DEE5] bg-[#F9FAFB] p-5">
              <img
                src={enrollData.qrCode}
                alt="Authenticator QR Code"
                width={192}
                height={192}
                className="h-48 w-48 rounded-lg shadow-2xs border border-white"
              />
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 border border-[#D9DEE5] font-mono text-xs text-[#081C2C]">
                <span>Secret: {enrollData.secret}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(enrollData.secret);
                    toast("Secret copied to clipboard", "info");
                  }}
                  className="text-[#2563EB] hover:text-[#1D4ED8]"
                  title="Copy secret"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#4B5563] mb-1.5">
              Enter 6-Digit Verification Code
            </label>
            <input
              type="text"
              maxLength={6}
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 123456"
              className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 text-center font-mono text-lg font-bold tracking-widest text-[#081C2C] shadow-2xs focus:border-[#2563EB] focus:outline-none"
            />
            {verifyError && <p className="mt-1 text-xs text-red-600 font-medium">{verifyError}</p>}
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setEnrollModal(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleVerifyEnroll}
              disabled={verifyBusy || verifyCode.length < 6}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-40 cursor-pointer shadow-2xs"
            >
              {verifyBusy ? "Verifying..." : "Verify & Enable 2FA"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => {
          if (!confirmBusy) setConfirmAction(null);
        }}
        title={
          confirmAction?.type === "disable_mfa"
            ? "Disable Two-Factor Authentication"
            : "Sign Out Other Sessions"
        }
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#4B5563]">
            {confirmAction?.type === "disable_mfa"
              ? "Are you sure you want to disable two-factor authentication for this admin account?"
              : "Sign out of all other active admin sessions across all devices?"}
          </p>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#D9DEE5]">
            <button
              type="button"
              disabled={confirmBusy}
              onClick={() => setConfirmAction(null)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirmBusy}
              onClick={handleConfirmSecurityAction}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-40"
            >
              {confirmBusy ? "Working..." : "Confirm"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
