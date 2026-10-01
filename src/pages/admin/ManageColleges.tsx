import { AlertCircle, Building2, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createCollege,
  deleteCollege,
  getAdminColleges,
  updateCollege,
  type AdminCollege,
} from "@/services/api";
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
  const [location, setLocation] = useState("");
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setName("");
    setShortName("");
    setLocation("");
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (c: AdminCollege) => {
    setEditing(c);
    setName(c.name);
    setShortName(c.shortName);
    setLocation(c.location || "");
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
          location: location.trim(),
          isActive,
        });
        toast("College updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        await createCollege({
          name: name.trim(),
          shortName: shortName.trim(),
          location: location.trim(),
          isActive,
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

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCollege(deleting.id);
      toast(`College ${deleting.name} removed/disabled`, "info");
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
        title="Colleges"
        description="Manage institutions and colleges configured in the repository."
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
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : colleges.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <Building2 className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No colleges found</h3>
          <p className="mt-1 text-xs text-[#667085]">Add a college institution to get started.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {colleges.map((c) => (
              <div
                key={c.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F7F7F4]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      {c.shortName}
                    </span>
                    <h3 className="text-sm font-bold text-[#081C2C]">{c.name}</h3>
                    {!c.isActive && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Inactive
                      </span>
                    )}
                  </div>
                  {c.location && (
                    <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                      {c.location}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#667085]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    <span>{c.isActive ? "Disable" : "Delete"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit / Create Modal */}
      <Modal
        open={isCreating || Boolean(editing)}
        onClose={() => {
          setIsCreating(false);
          setEditing(null);
        }}
        title={editing ? "Edit College" : "Add College"}
        description={editing ? `Update details for ${editing.name}` : "Create a new institutional college record."}
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              College Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. MPC Autonomous College"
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
              onChange={(e) => setShortName(e.target.value)}
              placeholder="e.g. MPC"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Location / Description
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Takhatpur, Baripada, Mayurbhanj, Odisha"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="college-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="college-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
              Active in repository catalog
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
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Confirm Removal / Disable"
        description="Are you sure you want to disable or delete this college?"
        size="sm"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            If courses or question papers exist for <strong>{deleting?.name}</strong>, it will be safely marked as <strong>Inactive</strong> to preserve existing academic archives and prevent broken records.
          </p>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              {busy ? "Processing..." : "Confirm"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
