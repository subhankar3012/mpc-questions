import {
  Award,
  CheckCircle2,
  ExternalLink,
  Flame,
  Plus,
  QrCode,
  Save,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "@/components/Toast";
import { logAdminAction } from "@/services/auditService";
import {
  getDonationSettings,
  getRecentConfirmations,
  updateDonationSettings,
  validateUpiId,
  type DonationConfirmation,
  type DonationSettings,
} from "@/services/donationService";
import { uploadStaticQrToR2 } from "@/services/storageService";

export default function ManageDonations() {
  const toast = useToast();
  const [settings, setSettings] = useState<DonationSettings | null>(null);
  const [confirmations, setConfirmations] = useState<DonationConfirmation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);

  // Form State
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");
  const [headline, setHeadline] = useState("");
  const [tagline, setTagline] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [dialogues, setDialogues] = useState<string[]>([]);
  const [newDialogue, setNewDialogue] = useState("");

  const [upiError, setUpiError] = useState<string | null>(null);

  useEffect(() => {
    getDonationSettings()
      .then((s) => {
        setSettings(s);
        setUpiId(s.upi_id);
        setUpiName(s.upi_name);
        setHeadline(s.headline);
        setTagline(s.tagline);
        setQrImageUrl(s.qr_image_url);
        setDialogues(s.dialogues || []);
      })
      .finally(() => setLoading(false));

    getRecentConfirmations().then((data) => setConfirmations(data));
  }, []);

  const handleUpiChange = (val: string) => {
    setUpiId(val);
    const validation = validateUpiId(val);
    if (!validation.valid && val.length > 0) {
      setUpiError(validation.error || "Invalid UPI ID");
    } else {
      setUpiError(null);
    }
  };

  const handleAddDialogue = () => {
    const trimmed = newDialogue.trim();
    if (!trimmed) return;
    setDialogues([...dialogues, trimmed]);
    setNewDialogue("");
  };

  const handleRemoveDialogue = (index: number) => {
    setDialogues(dialogues.filter((_, i) => i !== index));
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingQr(true);
    try {
      const publicUrl = await uploadStaticQrToR2(file);
      setQrImageUrl(publicUrl);
      toast("QR code image uploaded to Cloudflare R2 successfully!");
    } catch (err: any) {
      toast(err.message || "Failed to upload QR image to Cloudflare R2", "error");
    } finally {
      setUploadingQr(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    const validation = validateUpiId(upiId);
    if (!validation.valid) {
      toast(validation.error || "Please enter a valid UPI ID", "error");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateDonationSettings({
        upi_id: validation.sanitized,
        upi_name: upiName.trim(),
        headline: headline.trim(),
        tagline: tagline.trim(),
        qr_image_url: qrImageUrl,
        dialogues: dialogues.filter((d) => d.trim().length > 0),
      });

      setSettings(updated);
      await logAdminAction("DONATION_SETTINGS_UPDATE", {
        upi_id: validation.sanitized,
        upi_name: upiName.trim(),
        has_qr_image: Boolean(qrImageUrl),
      });
      toast("Donation and UPI settings updated successfully!");
    } catch (err: any) {
      toast(err.message || "Failed to save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center font-mono text-sm text-[#667085]">
        Loading donation settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D9DEE5] pb-5">
        <div>
          <h1 className="text-xl font-extrabold text-[#081C2C]">
            Donation & UPI Settings
          </h1>
          <p className="text-xs text-[#667085] mt-1">
            Configure server-side UPI IDs, static Cloudflare R2 QR code, and student dialogues.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/donate"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs"
          >
            <span>View Live Page</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#2563EB]" />
          </Link>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !!upiError}
            className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 transition-colors shadow-paper cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form Fields */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Core UPI Settings */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper space-y-4">
            <h2 className="text-sm font-bold text-[#081C2C] border-b border-[#D9DEE5] pb-3 flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#2563EB]" />
              <span>UPI Payment Configuration</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  UPI ID *
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => handleUpiChange(e.target.value)}
                  placeholder="e.g. mpcquestions@upi"
                  className={`w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm text-[#081C2C] focus:bg-white focus:outline-none transition-all ${
                    upiError
                      ? "border-red-400 bg-red-50/20 ring-2 ring-red-400/20"
                      : "border-[#D9DEE5] bg-[#F7F7F4] focus:border-[#2563EB]"
                  }`}
                />
                {upiError ? (
                  <p className="mt-1 font-mono text-xs text-red-600">{upiError}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#667085]">
                    Must be in username@bank format.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  UPI Payee Display Name
                </label>
                <input
                  type="text"
                  value={upiName}
                  onChange={(e) => setUpiName(e.target.value)}
                  placeholder="e.g. MPC Questions Archive"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2.5 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Page Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Help Keep MPC Questions Running"
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2.5 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Tagline / Description
              </label>
              <textarea
                rows={3}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Explain how funds cover server and R2 storage costs..."
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* Card 2: Dhasu Student Dialogues */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper space-y-4">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3">
              <h2 className="text-sm font-bold text-[#081C2C] flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-600" />
                <span>Student Punchlines & Dialogues</span>
              </h2>
              <span className="font-mono text-xs text-[#667085]">{dialogues.length} Active</span>
            </div>

            <p className="text-xs text-[#667085]">
              These punchlines rotate automatically on the live support page to encourage student contributions.
            </p>

            <div className="space-y-2.5">
              {dialogues.map((d, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-xs text-[#081C2C]"
                >
                  <span className="font-semibold italic leading-relaxed">"{d}"</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDialogue(idx)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-red-600 hover:bg-red-50 border border-[#D9DEE5] shadow-2xs transition-colors cursor-pointer"
                    title="Remove punchline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Dialogue */}
            <div className="pt-2 flex items-center gap-2">
              <input
                type="text"
                value={newDialogue}
                onChange={(e) => setNewDialogue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddDialogue()}
                placeholder="Enter a new funny/relatable student dialogue..."
                className="flex-1 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={handleAddDialogue}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Persistent Fallback QR Preview & Upload */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper space-y-4 text-center">
            <h2 className="text-sm font-bold text-[#081C2C] border-b border-[#D9DEE5] pb-3 text-left">
              Persistent Fallback QR
            </h2>

            <p className="text-xs text-[#667085] text-left leading-relaxed">
              This static QR code is stored in Cloudflare R2 and serves as the persistent fallback for users.
            </p>

            <div className="my-2 flex justify-center">
              <div className="rounded-2xl border-2 border-[#D9DEE5] bg-white p-3 shadow-2xs">
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt="R2 Hosted QR"
                    width={192}
                    height={192}
                    className="h-48 w-48 object-contain rounded-xl"
                  />
                ) : (
                  <div className="grid h-48 w-48 place-items-center bg-[#F7F7F4] text-[#667085] text-xs font-mono">
                    No QR uploaded
                  </div>
                )}
              </div>
            </div>

            {/* Upload Replacement QR to Cloudflare R2 */}
            <div className="pt-2">
              <label className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 font-mono text-xs font-bold text-[#081C2C] hover:bg-white hover:border-[#2563EB] transition-colors shadow-2xs cursor-pointer">
                <Upload className="h-4 w-4 text-[#2563EB]" />
                <span>{uploadingQr ? "Uploading to R2..." : "Replace QR Image"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleQrUpload}
                  disabled={uploadingQr}
                  className="sr-only"
                />
              </label>
              <p className="text-[10px] text-[#667085] mt-1.5 font-mono">
                PNG, JPG or WEBP (Max 5MB)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section: Recent Patron Confirmations & Certificates Issued */}
      <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper space-y-4">
        <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-[#081C2C]">
              Recent Patron Confirmations & Issued Certificates ({confirmations.length})
            </h2>
          </div>
          <span className="font-mono text-xs text-[#667085]">
            Cross-check UTR numbers with your Bank / UPI statement
          </span>
        </div>

        {confirmations.length === 0 ? (
          <div className="py-8 text-center font-mono text-xs text-[#667085]">
            No patron confirmations submitted yet. Once students pay and claim their certificate, their records and UTR numbers will appear here!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D9DEE5] bg-[#F7F7F4] font-mono text-[11px] uppercase tracking-wider text-[#667085]">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Donor Name</th>
                  <th className="py-2.5 px-3">Course / Sem</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">UTR / Ref No.</th>
                  <th className="py-2.5 px-3">Certificate ID</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9DEE5]">
                {confirmations.map((c) => (
                  <tr key={c.id || c.certificate_id} className="hover:bg-[#F7F7F4]/60 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[#667085]">
                      {c.created_at ? new Date(c.created_at).toLocaleDateString("en-IN") : "Today"}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#081C2C]">
                      {c.donor_name}
                    </td>
                    <td className="py-2.5 px-3 text-[#4B5563]">
                      {c.donor_course || "-"}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                      ₹{c.amount}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#081C2C]">
                      {c.utr_number ? (
                        <span className="bg-[#EAEFE9] px-1.5 py-0.5 rounded text-[11px] font-semibold">
                          {c.utr_number}
                        </span>
                      ) : (
                        <span className="text-[#98A2B3] italic">Not provided</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#2563EB]">
                      {c.certificate_id}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        <span>Submitted</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
