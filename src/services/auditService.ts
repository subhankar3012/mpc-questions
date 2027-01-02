import { supabase } from "@/lib/supabase";

export interface AdminAuditLogItem {
  id: string;
  admin_user_id: string | null;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, any>;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
}

export interface LogActionParams {
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, any>;
}

/**
 * Record an append-only administrative audit log.
 * Fails safely without halting the parent administrative operation.
 * Supports both object signature `{ action, ... }` and positional `(action, metadata, targetType, targetId)`.
 */
export async function logAdminAction(
  arg1: string | LogActionParams,
  arg2?: Record<string, any>,
  arg3?: string,
  arg4?: string
): Promise<void> {
  let action: string;
  let targetType: string | null = null;
  let targetId: string | null = null;
  let metadata: Record<string, any> = {};

  if (typeof arg1 === "string") {
    action = arg1;
    metadata = arg2 || {};
    targetType = arg3 || (metadata.targetType as string) || null;
    targetId =
      arg4 ||
      (metadata.targetId as string) ||
      (metadata.categoryId as string) ||
      (metadata.courseId as string) ||
      (metadata.subjectId as string) ||
      (metadata.collegeId as string) ||
      null;
  } else if (arg1 && typeof arg1 === "object") {
    action = arg1.action;
    targetType = arg1.targetType || null;
    targetId = arg1.targetId || null;
    metadata = arg1.metadata || {};
  } else {
    return;
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData?.session;
    const adminEmail = session?.user?.email || "unknown_admin";
    const adminUserId = session?.user?.id || null;
    const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : null;

    // Filter out any accidentally passed sensitive keys in metadata
    const sanitizedMeta=JSON.parse(JSON.stringify(metadata,(key,value)=>
      /password|secret|token|otp|authorization|cookie|email|factorid/i.test(key)?undefined:value));
    delete sanitizedMeta.password;
    delete sanitizedMeta.secret;
    delete sanitizedMeta.token;
    delete sanitizedMeta.otp;
    delete sanitizedMeta.mfa_secret;

    const {error}=await supabase.from("admin_audit_logs").insert([
      {
        admin_user_id: adminUserId,
        admin_email: adminEmail,
        action,
        target_type: targetType || null,
        target_id: targetId || null,
        metadata: sanitizedMeta,
        user_agent: userAgent ? userAgent.substring(0, 255) : null,
      },
    ]);
    if(error)throw Error();
  } catch {
    window.dispatchEvent(new Event("mpc:audit-failed"));
  }
}

/**
 * Fetch recent audit logs for review in the Security & Audit tab.
 */
export async function getAuditLogs(limit = 60): Promise<AdminAuditLogItem[]> {
  try {
    const { data, error } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.warn("[auditService] Error fetching audit logs:", error);
      return [];
    }

    return (data as AdminAuditLogItem[]) || [];
  } catch (err) {
    console.warn("[auditService] Exception fetching audit logs:", err);
    return [];
  }
}
