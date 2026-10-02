/**
 * MPC Questions — Contact & Feedback Submissions Service
 * Manages public contact inquiries, copyright takedown requests,
 * blurry paper reports, admin status updates, and auto-replies.
 */

import { supabase } from "@/lib/supabase";
import { logAdminAction } from "./auditService";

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
}

const LOCAL_STORAGE_KEY = "mpc_contact_submissions";

/**
 * Helper to retrieve local fallback submissions
 */
function getLocalSubmissions(): ContactSubmission[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Helper to save local fallback submissions
 */
function saveLocalSubmissions(items: ContactSubmission[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn("[ContactService] Failed to cache submissions locally:", err);
  }
}

/**
 * Public: Submits a new contact/feedback note from the student portal
 */
export async function submitContact(payload: ContactPayload): Promise<{ ok: boolean; id?: string }> {
  const cleanName = (payload.name || "").trim().slice(0, 100);
  const cleanEmail = (payload.email || "").trim().slice(0, 150);
  const cleanReason = (payload.reason || "feedback").trim().slice(0, 50);
  const cleanMessage = (payload.message || "").trim().slice(0, 4000);

  if (!cleanName || !cleanEmail || !cleanMessage) {
    throw new Error("Name, email, and message are required.");
  }

  const submissionObj = {
    name: cleanName,
    email: cleanEmail,
    reason: cleanReason,
    message: cleanMessage,
    status: "unread" as ContactStatus,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // Attempt Supabase insert
  try {
    const { data, error } = await supabase
      .from("contact_submissions")
      .insert(submissionObj)
      .select("id")
      .single();

    if (!error && data?.id) {
      // Also cache locally for immediate administrative resilience
      const current = getLocalSubmissions();
      saveLocalSubmissions([{ id: data.id, ...submissionObj }, ...current]);
      return { ok: true, id: data.id };
    }

    if (error) {
      console.warn("[ContactService] Supabase insert warning (falling back to resilient store):", error.message);
    }
  } catch (err) {
    console.warn("[ContactService] Network error during submission:", err);
  }

  // Resilient fallback storage: store locally with generated ID
  const localId = `local-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const localEntry: ContactSubmission = {
    id: localId,
    ...submissionObj,
  };
  const current = getLocalSubmissions();
  saveLocalSubmissions([localEntry, ...current]);

  return { ok: true, id: localId };
}

/**
 * Admin: Fetches all contact submissions with optional filters
 */
export async function getContactSubmissions(filters?: {
  status?: string;
  reason?: string;
  search?: string;
}): Promise<ContactSubmission[]> {
  let remoteItems: ContactSubmission[] = [];

  try {
    let query = supabase
      .from("contact_submissions")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }
    if (filters?.reason && filters.reason !== "all") {
      query = query.eq("reason", filters.reason);
    }

    const { data, error } = await query;
    if (!error && data) {
      remoteItems = data as ContactSubmission[];
    }
  } catch (err) {
    console.warn("[ContactService] Error reading remote submissions:", err);
  }

  // Merge remote items with any local fallback items not yet in remote
  const localItems = getLocalSubmissions();
  const remoteIds = new Set(remoteItems.map((r) => r.id));
  const merged = [...remoteItems];

  for (const local of localItems) {
    if (!remoteIds.has(local.id)) {
      merged.push(local);
    }
  }

  // Sort newest first
  merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Apply in-memory search and filter if specified
  return merged.filter((item) => {
    if (filters?.status && filters.status !== "all" && item.status !== filters.status) {
      return false;
    }
    if (filters?.reason && filters.reason !== "all" && item.reason !== filters.reason) {
      return false;
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchEmail = item.email.toLowerCase().includes(q);
      const matchMsg = item.message.toLowerCase().includes(q);
      const matchNotes = (item.admin_notes || "").toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchMsg && !matchNotes) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Admin: Updates submission status and optional internal notes
 */
export async function updateContactStatus(
  id: string,
  newStatus: ContactStatus,
  adminNotes?: string
): Promise<void> {
  const now = new Date().toISOString();
  const updatePayload: Record<string, any> = {
    status: newStatus,
    updated_at: now,
  };
  if (adminNotes !== undefined) {
    updatePayload.admin_notes = adminNotes;
  }

  // Update Supabase
  try {
    await supabase.from("contact_submissions").update(updatePayload).eq("id", id);
  } catch (err) {
    console.warn("[ContactService] Failed to update remote submission:", err);
  }

  // Update local cache
  const localItems = getLocalSubmissions();
  const updated = localItems.map((item) =>
    item.id === id ? { ...item, ...updatePayload } : item
  );
  saveLocalSubmissions(updated);

  await logAdminAction({
    action: "CONTACT_STATUS_UPDATED",
    targetId: id,
    metadata: { newStatus, adminNotes: adminNotes ? "updated" : undefined },
  });
}

/**
 * Admin: Records an email reply sent to the submitter
 */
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

  // Update Supabase
  try {
    await supabase.from("contact_submissions").update(updatePayload).eq("id", id);
  } catch (err) {
    console.warn("[ContactService] Failed to record remote reply:", err);
  }

  // Update local cache
  const localItems = getLocalSubmissions();
  const updated = localItems.map((item) =>
    item.id === id ? { ...item, ...updatePayload } : item
  );
  saveLocalSubmissions(updated);

  await logAdminAction({
    action: "CONTACT_REPLY_RECORDED",
    targetId: id,
    metadata: { repliedAt: now },
  });
}

/**
 * Admin: Deletes a contact submission
 */
export async function deleteContactSubmission(id: string): Promise<void> {
  try {
    await supabase.from("contact_submissions").delete().eq("id", id);
  } catch (err) {
    console.warn("[ContactService] Failed to delete remote submission:", err);
  }

  const localItems = getLocalSubmissions();
  const filtered = localItems.filter((item) => item.id !== id);
  saveLocalSubmissions(filtered);

  await logAdminAction({
    action: "CONTACT_SUBMISSION_DELETED",
    targetId: id,
  });
}

/**
 * Admin: Calculates aggregate metrics for badges and dashboard
 */
export async function getContactMetrics(): Promise<{
  total: number;
  unread: number;
  takedowns: number;
  blurry: number;
  resolved: number;
}> {
  const items = await getContactSubmissions();
  return {
    total: items.length,
    unread: items.filter((i) => i.status === "unread").length,
    takedowns: items.filter((i) => i.reason === "takedown" && i.status !== "resolved").length,
    blurry: items.filter((i) => i.reason === "incorrect" && i.status !== "resolved").length,
    resolved: items.filter((i) => i.status === "resolved").length,
  };
}
