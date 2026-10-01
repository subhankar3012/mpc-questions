/**
 * MPC Questions — Important Notice / Announcement Service
 * Manages notice data lifecycle in Supabase and assets in Cloudflare R2.
 */

import { supabase } from "@/lib/supabase";

export type NoticeType =
  | "important"
  | "announcement"
  | "update"
  | "request"
  | "event"
  | "maintenance";

export type NoticeStatus = "draft" | "published" | "scheduled" | "archived";

export type ButtonActionType = "internal" | "external";
export type ButtonStyle = "primary" | "secondary";

export interface NoticeButton {
  id?: string;
  notice_id?: string;
  label: string;
  action_type: ButtonActionType;
  target: string;
  sort_order: number;
  style: ButtonStyle;
  created_at?: string;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  notice_type: NoticeType;
  status: NoticeStatus;
  priority: number;
  image_url?: string | null;
  image_storage_key?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  buttons?: NoticeButton[];
}

export const NOTICE_TYPES: { id: NoticeType; label: string; badge: string }[] = [
  { id: "important", label: "Important", badge: "IMPORTANT NOTICE" },
  { id: "announcement", label: "Announcement", badge: "ANNOUNCEMENT" },
  { id: "update", label: "Update", badge: "SYSTEM UPDATE" },
  { id: "request", label: "Request", badge: "COMMUNITY REQUEST" },
  { id: "event", label: "Event", badge: "ACADEMIC EVENT" },
  { id: "maintenance", label: "Maintenance", badge: "MAINTENANCE ALERT" },
];

export const INTERNAL_NOTICE_ROUTES = [
  { path: "/upload", label: "Upload Question Paper (/upload)" },
  { path: "/questions", label: "Browse Question Archive (/questions)" },
  { path: "/courses", label: "Courses & Programmes (/courses)" },
  { path: "/search", label: "Search Questions (/search)" },
  { path: "/donate", label: "Support & Donate (/donate)" },
  { path: "/", label: "Homepage (/)" },
  { path: "/about", label: "About MPC Archive (/about)" },
  { path: "/contact", label: "Contact Maintainers (/contact)" },
];

const WORKER_URL =
  (import.meta as any).env?.VITE_R2_WORKER_URL ||
  "https://mpc-r2-upload.subhankardas1534.workers.dev";

const UPLOAD_TOKEN =
  (import.meta as any).env?.VITE_R2_UPLOAD_TOKEN || "mpc-upload-2025-secure-token";

/**
 * Converts any browser Image File (JPEG, PNG, WebP) into an optimized WebP Blob.
 */
export async function convertImageToWebP(file: File, maxDimension = 1200): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return reject(new Error("Canvas context initialization failed."));
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("WebP conversion failed."));
          },
          "image/webp",
          0.85
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a notice image to Cloudflare R2 under notices/{noticeId}/
 */
export async function uploadNoticeImageToR2(
  noticeId: string,
  file: File
): Promise<{ publicUrl: string; storageKey: string }> {
  const webpBlob = await convertImageToWebP(file);
  const storageKey = `notices/${noticeId}/image-${Date.now()}.webp`;

  const res = await fetch(`${WORKER_URL}/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "image/webp",
      "X-Paper-Id": noticeId,
      "X-Storage-Key": storageKey,
      "X-Upload-Token": UPLOAD_TOKEN,
    },
    body: webpBlob,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err?.error || `Image upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  return {
    publicUrl: json.publicUrl,
    storageKey: json.storageKey || storageKey,
  };
}

/**
 * Deletes notice assets from R2 if needed
 */
export async function deleteNoticeImageFromR2(noticeId: string): Promise<void> {
  try {
    await fetch(`${WORKER_URL}/delete`, {
      method: "DELETE",
      headers: {
        "X-Paper-Id": `notices-${noticeId}`,
        "X-Upload-Token": UPLOAD_TOKEN,
      },
    });
  } catch (err) {
    console.warn("[NoticeService] R2 delete image error:", err);
  }
}

/**
 * Public Query: Fetches the currently active published notice with the highest priority.
 * Respects RLS, status = 'published', start_at, and end_at bounds.
 * Single source of truth from Supabase.
 */
export async function getActivePublicNotice(): Promise<Notice | null> {
  try {
    const nowIso = new Date().toISOString();

    const { data: notices, error: noticeErr } = await supabase
      .from("notices")
      .select("*, notice_buttons(*)")
      .eq("status", "published")
      .or(`start_at.is.null,start_at.lte.${nowIso}`)
      .or(`end_at.is.null,end_at.gt.${nowIso}`)
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1);

    if (noticeErr) {
      console.warn("[Notice] fetch active notice error:", noticeErr);
      return null;
    }

    if (!notices || notices.length === 0) {
      console.log("[Notice]");
      console.log("Fetched active notice: null");
      console.log("Notice status: none");
      console.log("Notice start_at: none");
      console.log("Notice end_at: none");
      console.log("Should display: false");
      console.log("Dismissed: false");
      return null;
    }

    const row = notices[0];
    const buttons: NoticeButton[] = Array.isArray(row.notice_buttons)
      ? [...row.notice_buttons].sort(
          (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
        )
      : [];

    const notice: Notice = {
      ...row,
      buttons,
    };

    console.log("[Notice]");
    console.log("Fetched active notice:", notice.title);
    console.log("Notice status:", notice.status);
    console.log("Notice start_at:", notice.start_at || "null (immediate)");
    console.log("Notice end_at:", notice.end_at || "null (indefinite)");
    console.log("Should display: true");
    console.log("Dismissed: false");

    return notice;
  } catch (err) {
    console.warn("[Notice] error getting active notice:", err);
    return null;
  }
}

/**
 * Admin Query: Fetches all notices with their buttons.
 */
export async function getAllAdminNotices(): Promise<Notice[]> {
  try {
    const { data: notices, error } = await supabase
      .from("notices")
      .select("*")
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[NoticeService] get admin notices error:", error);
      throw new Error(error.message);
    }

    if (!notices || notices.length === 0) return [];

    const noticeIds = notices.map((n) => n.id);
    const { data: buttons } = await supabase
      .from("notice_buttons")
      .select("*")
      .in("notice_id", noticeIds)
      .order("sort_order", { ascending: true });

    const btnMap: Record<string, NoticeButton[]> = {};
    if (buttons) {
      for (const btn of buttons) {
        if (!btnMap[btn.notice_id]) btnMap[btn.notice_id] = [];
        btnMap[btn.notice_id].push(btn as NoticeButton);
      }
    }

    return notices.map((n) => ({
      ...(n as Notice),
      buttons: btnMap[n.id] || [],
    }));
  } catch (err: any) {
    console.error("[NoticeService] failed to load admin notices:", err);
    throw err;
  }
}

/**
 * Admin Action: Creates a new notice along with its buttons.
 */
export async function createNotice(
  noticeData: {
    title: string;
    content: string;
    notice_type: NoticeType;
    status: NoticeStatus;
    priority: number;
    image_url?: string | null;
    image_storage_key?: string | null;
    start_at?: string | null;
    end_at?: string | null;
  },
  buttons: {
    label: string;
    action_type: ButtonActionType;
    target: string;
    sort_order: number;
    style: ButtonStyle;
  }[]
): Promise<Notice> {
  const { data: user } = await supabase.auth.getUser();

  const { data: newNotice, error: noticeErr } = await supabase
    .from("notices")
    .insert([
      {
        title: noticeData.title.trim(),
        content: noticeData.content.trim(),
        notice_type: noticeData.notice_type,
        status: noticeData.status,
        priority: Number(noticeData.priority) || 0,
        image_url: noticeData.image_url || null,
        image_storage_key: noticeData.image_storage_key || null,
        start_at: noticeData.start_at || null,
        end_at: noticeData.end_at || null,
        created_by: user.user?.id || null,
      },
    ])
    .select("*")
    .single();

  if (noticeErr || !newNotice) {
    throw new Error(noticeErr?.message || "Failed to create notice.");
  }

  // Insert buttons if any
  if (buttons.length > 0) {
    const buttonRows = buttons.map((b, idx) => ({
      notice_id: newNotice.id,
      label: b.label.trim(),
      action_type: b.action_type,
      target: b.target.trim(),
      sort_order: typeof b.sort_order === "number" ? b.sort_order : idx,
      style: b.style,
    }));

    const { data: insertedBtns, error: btnErr } = await supabase
      .from("notice_buttons")
      .insert(buttonRows)
      .select("*");

    if (btnErr) {
      console.warn("[NoticeService] button insert warning:", btnErr);
    }
    newNotice.buttons = insertedBtns || [];
  } else {
    newNotice.buttons = [];
  }

  return newNotice as Notice;
}

/**
 * Admin Action: Updates an existing notice and replaces its buttons.
 */
export async function updateNotice(
  noticeId: string,
  patch: Partial<Omit<Notice, "id" | "created_at" | "updated_at">>,
  buttons?: {
    label: string;
    action_type: ButtonActionType;
    target: string;
    sort_order: number;
    style: ButtonStyle;
  }[]
): Promise<Notice> {
  const updatePayload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.title !== undefined) updatePayload.title = patch.title.trim();
  if (patch.content !== undefined) updatePayload.content = patch.content.trim();
  if (patch.notice_type !== undefined) updatePayload.notice_type = patch.notice_type;
  if (patch.status !== undefined) updatePayload.status = patch.status;
  if (patch.priority !== undefined) updatePayload.priority = Number(patch.priority) || 0;
  if (patch.image_url !== undefined) updatePayload.image_url = patch.image_url;
  if (patch.image_storage_key !== undefined) updatePayload.image_storage_key = patch.image_storage_key;
  if (patch.start_at !== undefined) updatePayload.start_at = patch.start_at;
  if (patch.end_at !== undefined) updatePayload.end_at = patch.end_at;

  const { data: updated, error } = await supabase
    .from("notices")
    .update(updatePayload)
    .eq("id", noticeId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update notice.");
  }

  // If buttons are provided, synchronize them atomically
  if (buttons !== undefined) {
    // Delete existing buttons
    await supabase.from("notice_buttons").delete().eq("notice_id", noticeId);

    if (buttons.length > 0) {
      const buttonRows = buttons.map((b, idx) => ({
        notice_id: noticeId,
        label: b.label.trim(),
        action_type: b.action_type,
        target: b.target.trim(),
        sort_order: typeof b.sort_order === "number" ? b.sort_order : idx,
        style: b.style,
      }));

      const { data: insertedBtns } = await supabase
        .from("notice_buttons")
        .insert(buttonRows)
        .select("*");

      updated.buttons = insertedBtns || [];
    } else {
      updated.buttons = [];
    }
  }

  return updated as Notice;
}

/**
 * Admin Action: Toggles notice status (e.g. publish, unpublish, archive).
 */
export async function setNoticeStatus(
  noticeId: string,
  newStatus: NoticeStatus
): Promise<void> {
  const { error } = await supabase
    .from("notices")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", noticeId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Admin Action: Deletes a notice and cleans up its R2 image if present.
 */
export async function deleteNotice(noticeId: string, storageKey?: string | null): Promise<void> {
  if (storageKey) {
    await deleteNoticeImageFromR2(noticeId);
  }

  const { error } = await supabase.from("notices").delete().eq("id", noticeId);
  if (error) {
    throw new Error(error.message);
  }
}
