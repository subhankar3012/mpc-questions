import {
  Building2,
  FolderTree,
  Globe,
  MapPin,
  Pencil,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { routes } from "@/config/routes";
import {
  createCollege,
  deleteCollege,
  getAdminColleges,
  updateCollege,
  type AdminCollege,
} from "@/services/api";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

export default function ManageColleges() {
  const toast = useToast();
  const collegesQuery = useQuery(getAdminColleges);
  const colleges = collegesQuery.data ?? [];

  // Edit / Create state
  const [editing, setEditing] = useState<AdminCollege | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminCollege | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("Odisha");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setName("");
    setShortName("");
    setSlug("");
    setCity("");
    setDistrict("");
    setStateName("Odisha");
    setLocation("");
    setWebsite("");
    setLogoUrl("");
    setBannerUrl("");
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (c: AdminCollege) => {
    setEditing(c);
    setName(c.name);
    setShortName(c.shortName);
    setSlug(c.slug);
    setCity(c.city || "");
    setDistrict(c.district || "");
    setStateName(c.state || "Odisha");
    setLocation(c.location || "");
    setWebsite(c.website || "");
    setLogoUrl(c.logoUrl || "");
    setBannerUrl(c.bannerUrl || "");
    setIsActive(c.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter the college name", "error");
      return;
    }
    if (!shortName.trim()) {
      toast("Please enter the college short code", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateCollege(editing.id, {
          name: name.trim(),
          shortName: shortName.trim(),
          slug: slug.trim() || undefined,
          city: city.trim() || undefined,
          district: district.trim() || undefined,
          state: stateName.trim() || undefined,
          location: location.trim() || undefined,
          website: website.trim() || undefined,
          logoUrl: logoUrl.trim() || undefined,
          bannerUrl: bannerUrl.trim() || undefined,
          isActive,
        });
        await logAdminAction({
          action: "COLLEGE_UPDATE",
          targetType: "colleges",
          targetId: editing.id,
          metadata: {
            name: name.trim(),
            shortName: shortName.trim(),
            isActive,
          },
        });
        toast("College updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        const created = await createCollege({
          name: name.trim(),
          shortName: shortName.trim(),
          slug: slug.trim() || undefined,
          city: city.trim() || undefined,
          district: district.trim() || undefined,
          state: stateName.trim() || undefined,
          location: location.trim() || undefined,
          website: website.trim() || undefined,
          logoUrl: logoUrl.trim() || undefined,
          bannerUrl: bannerUrl.trim() || undefined,
          isActive,
        });
        await logAdminAction({
          action: "COLLEGE_CREATE",
          targetType: "colleges",
          targetId: created.id,
          metadata: {
            name: name.trim(),
            shortName: shortName.trim(),
          },
        });
        toast("College created successfully", "success");
        setIsCreating(false);
      }
      collegesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save college", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (c: AdminCollege) => {
    setBusy(true);
    try {
      await updateCollege(c.id, { isActive: !c.isActive });
      await logAdminAction({
        action: c.isActive ? "COLLEGE_DISABLE" : "COLLEGE_ENABLE",
        targetType: "colleges",
        targetId: c.id,
        metadata: { name: c.name, newStatus: !c.isActive },
      });
      toast(`College ${c.name} ${c.isActive ? "disabled" : "activated"}`, "info");
      collegesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to update college status", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCollege(deleting.id);
      await logAdminAction({
        action: "COLLEGE_DELETE",
        targetType: "colleges",
        targetId: deleting.id,
        metadata: {
          name: deleting.name,
          shortName: deleting.shortName,
        },
      });
      toast(`College ${deleting.name} removed`, "info");
      setDeleting(null);
      collegesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to remove college", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Colleges & Institutions"
        description="Manage multi-institution academic portals. Open a college to configure its degrees, streams, courses, and semesters."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add College</span>
          </button>
        }
      />

      {collegesQuery.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : colleges.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-[#667085]" />
          <h3 className="mt-3 text-base font-bold text-[#081C2C]">No colleges found</h3>
          <p className="mt-1 text-xs text-[#667085]">Add an institution to begin managing its academic hierarchy.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {colleges.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[#D9DEE5] bg-white p-5 shadow-xs hover:border-[#2563EB]/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              {/* College Info & Metrics */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
                    {c.shortName}
                  </span>
                  <h3 className="text-base font-bold text-[#081C2C] truncate">{c.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {c.isActive ? "Active" : "Disabled / Archived"}
                  </span>
                </div>

                {/* Location & Metadata */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#667085]">
                  {(c.city || c.district || c.location) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#98A2B3]" />
                      <span>{[c.city, c.district, c.state].filter(Boolean).join(", ") || c.location}</span>
                    </span>
                  )}
                  {c.website && (
                    <a
                      href={c.website.startsWith("http") ? c.website : `https://${c.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>{c.website.replace(/^https?:\/\//, "")}</span>
                    </a>
                  )}
                  <span className="font-mono text-[11px] text-[#98A2B3]">
                    slug: /{c.slug}
                  </span>
                </div>

                {/* Academic Metrics Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#081C2C]">
                    <span className="text-[#2563EB] font-bold">{c.degreeTypesCount ?? 0}</span>
                    <span className="text-[#64748B]">Degree Types</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#081C2C]">
                    <span className="text-[#2563EB] font-bold">{c.coursesCount ?? 0}</span>
                    <span className="text-[#64748B]">Courses</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#081C2C]">
                    <span className="text-emerald-600 font-bold">{c.questionPapersCount ?? 0}</span>
                    <span className="text-[#64748B]">Question Papers</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#F1F3F5]">
                <Link
                  to={routes.admin.collegeDetail(c.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E2C44] transition-colors shadow-2xs cursor-pointer"
                >
                  <FolderTree className="h-3.5 w-3.5 text-blue-400" />
                  <span>Open Structure</span>
                </Link>
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#667085]" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(c)}
                  title={c.isActive ? "Disable college" : "Activate college"}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer shadow-2xs ${
                    c.isActive
                      ? "border-amber-200 bg-amber-50/50 text-amber-800 hover:bg-amber-100"
                      : "border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-100"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{c.isActive ? "Disable" : "Enable"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(c)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/40 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer shadow-2xs"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit / Create College Modal */}
      <Modal
        open={isCreating || Boolean(editing)}
        onClose={() => {
          setIsCreating(false);
          setEditing(null);
        }}
        title={editing ? `Edit College: ${editing.name}` : "Add College Institution"}
        description={
          editing
            ? "Update institutional metadata, location, and status."
            : "Register a new college institution to manage its academic courses and papers."
        }
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                College Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (isCreating && !slug) {
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                  }
                }}
                placeholder="e.g. Maharaja Purna Chandra Autonomous College"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Short Code *
              </label>
              <input
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                placeholder="e.g. MPC"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              URL Slug *
            </label>
            <div className="flex items-center">
              <span className="rounded-l-lg border border-r-0 border-[#D9DEE5] bg-[#F8FAFC] px-3 py-2 text-xs font-mono text-[#64748B]">
                /
              </span>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ""))}
                placeholder="mpc-autonomous-college"
                className="w-full rounded-r-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">Must be unique across all colleges.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                City / Town
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Baripada"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                District
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g. Mayurbhanj"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                State
              </label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g. Odisha"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Full Address / Campus Details
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Takhatpur, Baripada, Mayurbhanj, Odisha 757003"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Official Website
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://mpcautocollege.org.in"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Logo Image URL
              </label>
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://.../logo.png"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="college-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="college-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
              Active in repository catalog (Students can browse question papers for this college)
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setEditing(null);
              }}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              {busy ? "Saving..." : editing ? "Save Changes" : "Create College"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete / Disable Confirmation Modal */}
      <DangerousActionModal
        open={Boolean(deleting)}
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete College Institution"
        itemName={deleting?.name || ""}
        itemType="College Institution"
        description="Institutions with existing courses or question papers cannot be deleted. If this college contains academic records, please use the Disable toggle to archive it safely instead."
        confirmationKeyword="DELETE"
        confirmButtonText="Permanently Delete"
        busy={busy}
      />
    </div>
  );
}
