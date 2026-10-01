import { GitBranch, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createSubjectType,
  deleteSubjectType,
  getAdminSubjectTypes,
  updateSubjectType,
  type AdminStream,
} from "@/services/api";
import { AdminHeading } from "./AdminLayout";

export default function ManageStreams() {
  const toast = useToast();
  const query = useQuery(getAdminSubjectTypes);
  const streams = query.data ?? [];

  const [editing, setEditing] = useState<AdminStream | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminStream | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setName("");
    setSlug("");
    setDescription("");
    setSortOrder(streams.length + 1);
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (s: AdminStream) => {
    setEditing(s);
    setName(s.name);
    setSlug(s.slug);
    setDescription(s.description || "");
    setSortOrder(s.sortOrder);
    setIsActive(s.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter stream name", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateSubjectType(editing.id, {
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        toast("Stream updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        await createSubjectType({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        toast("Stream created successfully", "success");
        setIsCreating(false);
      }
      query.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save stream", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteSubjectType(deleting.id);
      toast(`Stream ${deleting.name} removed/disabled`, "info");
      setDeleting(null);
      query.retry();
    } catch (err: any) {
      toast(err.message || "Failed to remove stream", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Streams & Academic Disciplines"
        description="Manage academic disciplines (Arts, Science, Commerce, Computer Application, etc.)."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Stream</span>
          </button>
        }
      />

      {query.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : streams.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <GitBranch className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No streams found</h3>
          <p className="mt-1 text-xs text-[#667085]">Add an academic discipline to get started.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {streams.map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F7F7F4]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      {s.slug}
                    </span>
                    <h3 className="text-sm font-bold text-[#081C2C]">{s.name}</h3>
                    <span className="text-[11px] font-mono text-[#667085]">
                      Order: {s.sortOrder}
                    </span>
                    {!s.isActive && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Inactive
                      </span>
                    )}
                  </div>
                  {s.description && (
                    <p className="mt-1 text-xs text-[#667085] leading-relaxed">
                      {s.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#667085]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(s)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    <span>{s.isActive ? "Disable" : "Delete"}</span>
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
        title={editing ? "Edit Stream" : "Add Academic Stream"}
        description={editing ? `Update stream details for ${editing.name}` : "Create a new stream/discipline category."}
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Stream / Discipline Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Computer Science & Applications"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Slug <span className="text-[#667085] font-normal lowercase">(optional)</span>
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. computer-science"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Sort Order
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Computing, software engineering, and data disciplines"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="stream-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="stream-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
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
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Stream"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete / Disable Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Confirm Removal / Disable"
        description="Are you sure you want to disable or delete this stream?"
        size="sm"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            If courses depend on <strong>{deleting?.name}</strong>, it will be marked as <strong>Inactive</strong> to prevent breaking existing courses and question papers.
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
