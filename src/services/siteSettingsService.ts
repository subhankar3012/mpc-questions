import { supabase } from "@/lib/supabase";

export interface SiteSettings {
  id: string;
  institutionName: string;
  institutionShort: string;
  tagline: string;
  contactEmail: string;
  r2PublicUrl: string;
  autoApproveUploads: boolean;
  maxUploadSizeMb: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceUntil?: string | null;
  maintenanceStart?: string | null;
  updatedAt?: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: "default",
  institutionName: "Maharaja Purna Chandra Autonomous College",
  institutionShort: "MPC Autonomous College",
  tagline: "Official Digital Question Paper Repository",
  contactEmail: "contact@mpcquestions.com",
  r2PublicUrl: "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev",
  autoApproveUploads: false,
  maxUploadSizeMb: 10,
  maintenanceMode: false,
  maintenanceMessage:
    "The repository is currently undergoing scheduled maintenance. Please check back shortly.",
  maintenanceUntil: null,
  maintenanceStart: null,
};

let cachedSettings: SiteSettings | null = null;
let lastFetchedAt = 0;
const CACHE_TTL_MS = 30000; // 30 seconds cache

const listeners = new Set<(settings: SiteSettings) => void>();

function notifyListeners(s: SiteSettings) {
  cachedSettings = s;
  listeners.forEach((fn) => {
    try {
      fn(s);
    } catch {}
  });
}

/**
 * Fetch authoritative site settings from Supabase.
 * Falls back gracefully to DEFAULT_SITE_SETTINGS if network/DB is unavailable.
 */
export async function getSiteSettings(forceFresh = false): Promise<SiteSettings> {
  const now = Date.now();
  if (!forceFresh && cachedSettings && now - lastFetchedAt < CACHE_TTL_MS) {
    return cachedSettings;
  }

  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (!error && data) {
      const parsed: SiteSettings = {
        id: data.id || "default",
        institutionName: data.institution_name || DEFAULT_SITE_SETTINGS.institutionName,
        institutionShort: data.institution_short || DEFAULT_SITE_SETTINGS.institutionShort,
        tagline: data.tagline || DEFAULT_SITE_SETTINGS.tagline,
        contactEmail: data.contact_email || DEFAULT_SITE_SETTINGS.contactEmail,
        r2PublicUrl: DEFAULT_SITE_SETTINGS.r2PublicUrl, // Enforce locked system gateway
        autoApproveUploads: data.auto_approve_uploads ?? DEFAULT_SITE_SETTINGS.autoApproveUploads,
        maxUploadSizeMb: data.max_upload_size_mb || DEFAULT_SITE_SETTINGS.maxUploadSizeMb,
        maintenanceMode: data.maintenance_mode ?? false,
        maintenanceMessage:
          data.maintenance_message || DEFAULT_SITE_SETTINGS.maintenanceMessage,
        maintenanceUntil: data.maintenance_until || null,
        maintenanceStart: data.maintenance_start || null,
        updatedAt: data.updated_at,
      };

      cachedSettings = parsed;
      lastFetchedAt = now;
      notifyListeners(parsed);
      return parsed;
    }
  } catch (err) {
    console.warn("[SiteSettingsService] Failed to load site settings:", err);
  }

  return cachedSettings || DEFAULT_SITE_SETTINGS;
}

/**
 * Subscribe to realtime site settings updates.
 */
export function subscribeToSiteSettings(callback: (settings: SiteSettings) => void): () => void {
  listeners.add(callback);
  if (cachedSettings) {
    callback(cachedSettings);
  } else {
    getSiteSettings().then(callback);
  }

  return () => {
    listeners.delete(callback);
  };
}

/**
 * Update site settings (Admin only).
 */
export async function updateSiteSettings(
  patch: Partial<Omit<SiteSettings, "id" | "r2PublicUrl">>
): Promise<SiteSettings> {
  const current = await getSiteSettings(true);

  const updateObj: Record<string, any> = {
    id: "default",
    updated_at: new Date().toISOString(),
  };

  if (patch.institutionName !== undefined) updateObj.institution_name = patch.institutionName.trim();
  if (patch.institutionShort !== undefined) updateObj.institution_short = patch.institutionShort.trim();
  if (patch.tagline !== undefined) updateObj.tagline = patch.tagline.trim();
  if (patch.contactEmail !== undefined) updateObj.contact_email = patch.contactEmail.trim();
  if (patch.autoApproveUploads !== undefined) updateObj.auto_approve_uploads = patch.autoApproveUploads;
  if (patch.maxUploadSizeMb !== undefined) updateObj.max_upload_size_mb = Number(patch.maxUploadSizeMb) || 10;
  if (patch.maintenanceMode !== undefined) updateObj.maintenance_mode = patch.maintenanceMode;
  if (patch.maintenanceMessage !== undefined) updateObj.maintenance_message = patch.maintenanceMessage.trim();
  if (patch.maintenanceUntil !== undefined) updateObj.maintenance_until = patch.maintenanceUntil;
  if (patch.maintenanceStart !== undefined) updateObj.maintenance_start = patch.maintenanceStart;

  // Always enforce the locked R2 gateway constant
  updateObj.r2_public_url = DEFAULT_SITE_SETTINGS.r2PublicUrl;

  const { data, error } = await supabase
    .from("site_settings")
    .upsert(updateObj)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message || "Failed to update site settings.");
  }

  const updated: SiteSettings = {
    id: "default",
    institutionName: data.institution_name || current.institutionName,
    institutionShort: data.institution_short || current.institutionShort,
    tagline: data.tagline || current.tagline,
    contactEmail: data.contact_email || current.contactEmail,
    r2PublicUrl: DEFAULT_SITE_SETTINGS.r2PublicUrl,
    autoApproveUploads: data.auto_approve_uploads ?? current.autoApproveUploads,
    maxUploadSizeMb: data.max_upload_size_mb || current.maxUploadSizeMb,
    maintenanceMode: data.maintenance_mode ?? current.maintenanceMode,
    maintenanceMessage: data.maintenance_message || current.maintenanceMessage,
    updatedAt: data.updated_at,
  };

  notifyListeners(updated);
  return updated;
}
