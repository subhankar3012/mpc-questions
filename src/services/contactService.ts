/**
 * MPC Questions v2 - Contact & Feedback Submissions Service
 * Persists directly to PostgreSQL `contact_submissions` via Supabase with explicit error reporting.
 */

import { supabase } from "@/lib/supabase";
import { WORKER_URL } from "./storageService";
import { logAdminAction } from "./auditService";
import { fetchWithTimeout } from "@/utils/fetchWithTimeout";

export type ContactStatus = "unread" | "in_progress" | "resolved" | "archived";

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  reason: string;
  message: string;
  status: ContactStatus;
  admin_notes?: string | null;
  replied_at?: string | null;
  reply_content?: string | null;
  replied_by?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ContactPayload {
  name: string;
  email: string;
  reason: string;
  message: string;
  turnstileToken?: string;
}

/**
 * Public: Submits a contact/feedback message through the Turnstile + rate-limited Cloudflare Worker.
 */
export async function submitContact(payload: ContactPayload): Promise<{ ok: boolean; id: string }> {
  const cleanName = (payload.name || "").trim().slice(0, 100);
  const cleanEmail = (payload.email || "").trim().slice(0, 150);
  const cleanReason = (payload.reason || "feedback").trim().slice(0, 50);
  const cleanMessage = (payload.message || "").trim().slice(0, 4000);

  if (!cleanName || !cleanEmail || !cleanMessage) {
    throw new Error("Name, email, and message are required.");
  }

  const res = await fetchWithTimeout(`${WORKER_URL}/api/public/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: cleanName,
      email: cleanEmail,
      reason: cleanReason,
      message: cleanMessage,
      turnstileToken: payload.turnstileToken || "",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || data?.message || "Unable to submit your message right now. Please try again.");
  }

  return { ok: true, id: String(data.id || "") };
}

/**
 * Admin: Fetches contact submissions with optional server-side filters.
 */
export async function getContactSubmissions(filters?: {
  focus?: string;
  status?: string;
  reason?: string;
  search?: string;
}): Promise<ContactSubmission[]> {
  let query = supabase
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters?.focus) query = query.eq("id", filters.focus);
  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.reason && filters.reason !== "all") {
    query = query.eq("reason", filters.reason);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "Failed to load contact submissions.");
  }

  const rows = (data || []) as ContactSubmission[];
  if (!filters?.search?.trim()) return rows;

  const q = filters.search.trim().toLowerCase();
  return rows.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.email.toLowerCase().includes(q) ||
      item.message.toLowerCase().includes(q) ||
      (item.admin_notes || "").toLowerCase().includes(q)
  );
}

export async function updateContactStatus(
  id: string,
  newStatus: ContactStatus,
  adminNotes?: string
): Promise<void> {
  const updatePayload: Record<string, any> = {
    status: newStatus,
    updated_at: new Date().toISOString(),
  };
  if (adminNotes !== undefined) {
    updatePayload.admin_notes = adminNotes;
  }

  const { error } = await supabase.from("contact_submissions").update(updatePayload).eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to update contact submission status.");
  }

  await logAdminAction({
    action: "CONTACT_STATUS_UPDATED",
    targetId: id,
    metadata: { newStatus, adminNotes: adminNotes ? "updated" : undefined },
  }).catch(() => {});
}

export async function recordContactReply(
  id: string,
  replyContent: string,
  adminNotes?: string
): Promise<void> {
  const now = new Date().toISOString();
  const updatePayload: Record<string, any> = {
    status: "resolved" as ContactStatus,
    replied_at: now,
    reply_content: replyContent,
    updated_at: now,
  };
  if (adminNotes !== undefined) {
    updatePayload.admin_notes = adminNotes;
  }

  const { error } = await supabase.from("contact_submissions").update(updatePayload).eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to record reply.");
  }

  await logAdminAction({
    action: "CONTACT_REPLY_RECORDED",
    targetId: id,
    metadata: { repliedAt: now },
  }).catch(() => {});
}

export async function deleteContactSubmission(id: string): Promise<void> {
  const { error } = await supabase.from("contact_submissions").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "Failed to delete contact submission.");
  }

  await logAdminAction({
    action: "CONTACT_SUBMISSION_DELETED",
    targetId: id,
  }).catch(() => {});
}

export async function getContactMetrics(): Promise<{
  total: number;
  unread: number;
  takedowns: number;
  blurry: number;
}> {
  const { data, error } = await supabase
    .from("contact_submissions")
    .select("status, reason");

  if (error || !Array.isArray(data)) {
    return { total: 0, unread: 0, takedowns: 0, blurry: 0 };
  }

  let unread = 0;
  let takedowns = 0;
  let blurry = 0;

  for (const row of data) {
    if (row.status === "unread") unread += 1;
    if (row.status === "unread" || row.status === "in_progress") {
      if (row.reason === "takedown") takedowns += 1;
      if (row.reason === "incorrect") blurry += 1;
    }
  }

  return { total: data.length, unread, takedowns, blurry };
}
