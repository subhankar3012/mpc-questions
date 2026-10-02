import {
  Building2,
  CheckCircle2,
  Globe,
  HardDrive,
  Lock,
  RefreshCw,
  Save,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

interface SiteSettingsState {
  institutionName: string;
  institutionShort: string;
  tagline: string;
  contactEmail: string;
  r2PublicUrl: string;
  autoApproveUploads: boolean;
  maxUploadSizeMb: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export default function SystemSettings() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SiteSettingsState>({
    institutionName: "Maharaja Purna Chandra Autonomous College",
    institutionShort: "MPC Autonomous College",
    tagline: "Official Digital Question Paper Repository",
    contactEmail: "contact@mpcquestions.com",
    r2PublicUrl: "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev",
    autoApproveUploads: true,
    maxUploadSizeMb: 10,
    maintenanceMode: false,
    maintenanceMessage:
      "The repository is currently undergoing scheduled maintenance. Please check back shortly.",
  });

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();

      if (!error && data) {
        setForm({
          institutionName: data.institution_name || "Maharaja Purna Chandra Autonomous College",
          institutionShort: data.institution_short || "MPC Autonomous College",
          tagline: data.tagline || "Official Digital Question Paper Repository",
          contactEmail: data.contact_email || "contact@mpcquestions.com",
          r2PublicUrl:
            data.r2_public_url || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev",
          autoApproveUploads: data.auto_approve_uploads ?? true,
          maxUploadSizeMb: data.max_upload_size_mb || 10,
          maintenanceMode: data.maintenance_mode ?? false,
          maintenanceMessage:
            data.maintenance_message ||
            "The repository is currently undergoing scheduled maintenance. Please check back shortly.",
        });
      }
    } catch (err) {
      console.warn("[SystemSettings] Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase.from("site_settings").upsert({
        id: "default",
        institution_name: form.institutionName.trim(),
        institution_short: form.institutionShort.trim(),
        tagline: form.tagline.trim(),
        contact_email: form.contactEmail.trim(),
        r2_public_url: form.r2PublicUrl.trim(),
        auto_approve_uploads: form.autoApproveUploads,
        max_upload_size_mb: Number(form.maxUploadSizeMb) || 10,
        maintenance_mode: form.maintenanceMode,
        maintenance_message: form.maintenanceMessage.trim(),
        updated_at: new Date().toISOString(),
      });

      if (error) throw new Error(error.message);

      await logAdminAction({
        action: "SITE_SETTINGS_UPDATE",
        targetType: "site_settings",
        targetId: "default",
        metadata: {
          institution: form.institutionShort,
          autoApprove: form.autoApproveUploads,
          maintenanceMode: form.maintenanceMode,
        },
      });

      toast("System settings updated successfully", "success");
    } catch (err: any) {
      toast(err.message || "Failed to update system settings", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeading
        title="System Settings & Repository Configuration"
        description="Configure institution profile, storage CDN endpoints, moderation policies, and crawler rules."
        action={
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Reload</span>
          </button>
        }
      />

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Institution & Archive Identity */}
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4 mb-5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2563EB] border border-blue-200">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                Institutional Identity & Metadata
              </h2>
              <p className="text-xs text-[#64748B]">
                Public headings, legal entity, and contact email displayed across the archive.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Full Institution Name *
              </label>
              <input
                type="text"
                required
                value={form.institutionName}
                onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Short Name / Banner Abbreviation
              </label>
              <input
                type="text"
                required
                value={form.institutionShort}
                onChange={(e) => setForm({ ...form, institutionShort: e.target.value })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Official Contact / Support Email
              </label>
              <input
                type="email"
                required
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Archive Tagline / Subtitle
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Storage & Cloudflare R2 Upload Policies */}
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4 mb-5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-purple-50 text-purple-600 border border-purple-200">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                Storage & Upload Policies
              </h2>
              <p className="text-xs text-[#64748B]">
                Cloudflare R2 Object Storage integration and file validation parameters.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Cloudflare R2 Public CDN Gateway Base URL
              </label>
              <input
                type="url"
                required
                value={form.r2PublicUrl}
                onChange={(e) => setForm({ ...form, r2PublicUrl: e.target.value })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Public CDN URL where converted WebP images and documents are hosted.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Max Allowed File Size (MB per page)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.maxUploadSizeMb}
                onChange={(e) => setForm({ ...form, maxUploadSizeMb: Number(e.target.value) })}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-3 pt-6">
              <input
                type="checkbox"
                id="auto-approve"
                checked={form.autoApproveUploads}
                onChange={(e) => setForm({ ...form, autoApproveUploads: e.target.checked })}
                className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <label htmlFor="auto-approve" className="text-xs font-semibold text-[#081C2C] cursor-pointer">
                Auto-approve student uploads (immediately public)
              </label>
            </div>
          </div>
        </div>

        {/* Section 3: Maintenance Mode */}
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4 mb-5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                Repository Maintenance Mode
              </h2>
              <p className="text-xs text-[#64748B]">
                Temporarily broadcast a maintenance announcement banner to public students.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="maint-mode"
                checked={form.maintenanceMode}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                className="h-4 w-4 rounded border-[#D9DEE5] text-amber-600 focus:ring-amber-500"
              />
              <label htmlFor="maint-mode" className="text-xs font-bold text-[#081C2C] cursor-pointer">
                Enable Repository Maintenance Announcement
              </label>
            </div>

            {form.maintenanceMode && (
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Maintenance Announcement Text
                </label>
                <textarea
                  rows={2}
                  value={form.maintenanceMessage}
                  onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
                  className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Action Save Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#1D4ED8] transition-all disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving Settings..." : "Save System Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
