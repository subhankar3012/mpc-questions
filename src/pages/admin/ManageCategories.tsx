import { Layers, Pencil, Plus, Trash2, Power } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createCourseType,
  deleteCourseType,
  getAdminCourseTypes,
  updateCourseType,
  toggleCourseTypeActive,
  type AdminCourseCategory,
} from "@/services/api";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

export default function ManageCategories() {
  const toast = useToast();
  const query = useQuery(getAdminCourseTypes);
  const categories = query.data ?? [];

  const [editing, setEditing] = useState<AdminCourseCategory | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminCourseCategory | null>(null);
  const [reassignCategoryId, setReassignCategoryId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const openDelete = (c: AdminCourseCategory) => {
    setDeleting(c);
    const other = categories.find((x) => x.id !== c.id);
    setReassignCategoryId(other ? other.id : "");
  };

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
    setSortOrder(categories.length + 1);
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (c: AdminCourseCategory) => {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setDescription(c.description || "");
    setSortOrder(c.sortOrder);
    setIsActive(c.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter category name", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateCourseType(editing.id, {
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        await logAdminAction({
          action: "CATEGORY_UPDATE",
          targetType: "category",
          targetId: editing.id,
          metadata: {
            name: name.trim(),
            isActive,
          },
        });
        toast("Category updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        const created = await createCourseType({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        await logAdminAction({
          action: "CATEGORY_CREATE",
          targetType: "category",
          targetId: created?.id,
          metadata: {
            name: name.trim(),
          },
        });
        toast("Category created successfully", "success");
        setIsCreating(false);
      }
      query.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save category", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (c: AdminCourseCategory) => {
    try {
      await toggleCourseTypeActive(c.id, !c.isActive);
      await logAdminAction({
        action: "CATEGORY_STATUS_TOGGLE",
        targetType: "category",
        targetId: c.id,
        metadata: {
          name: c.name,
          isActive: !c.isActive,
        },
      });
      toast(`Category "${c.name}" marked as ${!c.isActive ? "Active" : "Inactive"}`, "success");
      query.retry();
    } catch (err: any) {
      toast(err.message || "Failed to update category status", "error");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const hasAssigned = (deleting.coursesCount ?? 0) > 0;
      if (hasAssigned && !reassignCategoryId) {
        toast("Please select a target category to reassign active courses to.", "error");
        setBusy(false);
        return;
      }
      await deleteCourseType(deleting.id, hasAssigned ? reassignCategoryId : undefined);
      await logAdminAction({
        action: "CATEGORY_DELETE",
        targetType: "category",
        targetId: deleting.id,
        metadata: {
          name: deleting.name,
          reassignedTo: hasAssigned ? reassignCategoryId : null,
        },
      });
      toast(`Category "${deleting.name}" permanently deleted`, "success");
      setDeleting(null);
      query.retry();
    } catch (err: any) {
      toast(err.message || "Failed to remove category", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Course Categories"
        description="Manage broad academic levels (UG, PG, Self-Financing, etc.)."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </button>
        }
      />

      {query.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <Layers className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No categories found</h3>
          <p className="mt-1 text-xs text-[#667085]">Add a course category to get started.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {categories.map((c) => {
              const hasAssignedCourses = (c.coursesCount ?? 0) > 0;
              return (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F7F7F4]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        {c.slug.toUpperCase()}
                      </span>
                      <h3 className="text-sm font-bold text-[#081C2C]">{c.name}</h3>

                      {/* Course Dependency Badge */}
                      {hasAssignedCourses ? (
                        <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-700">
                          {c.coursesCount} {c.coursesCount === 1 ? "Course" : "Courses"} Linked
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-semibold text-emerald-700">
                          0 Courses · Deletable
                        </span>
                      )}

                      {/* Active / Inactive Toggle Pill */}
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c)}
                        title={`Click to mark ${c.isActive ? "Inactive" : "Active"}`}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors cursor-pointer ${
                          c.isActive
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                            : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.isActive ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                        />
                        <span>{c.isActive ? "Active" : "Inactive"}</span>
                      </button>

                      <span className="text-[11px] font-mono text-[#667085]">
                        Order: {c.sortOrder}
                      </span>
                    </div>
                    {c.description && (
                      <p className="mt-1.5 text-xs text-[#667085] leading-relaxed">
                        {c.description}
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
                      onClick={() => openDelete(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer shadow-2xs"
                      title="Permanently delete category"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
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
        title={editing ? "Edit Category" : "Add Course Category"}
        description={editing ? `Update category details for ${editing.name}` : "Create a new course category level."}
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Undergraduate (UG)"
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
                placeholder="e.g. ug"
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
              placeholder="e.g. Standard 3-year bachelor degree programmes"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="cat-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="cat-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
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
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Category"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <DangerousActionModal
        open={Boolean(deleting)}
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Course Category"
        itemName={deleting ? `${deleting.name} (${deleting.slug.toUpperCase()})` : ""}
        itemType="Degree Category"
        description={
          deleting && (deleting.coursesCount ?? 0) > 0
            ? `This category has ${deleting.coursesCount} course(s) assigned. Select a target category below to automatically migrate these courses before deleting.`
            : `Are you sure you want to permanently delete "${deleting?.name}"? This action cannot be undone.`
        }
        confirmationKeyword="DELETE"
        confirmButtonText="Delete Category"
        busy={busy}
        loading={busy}
      >
        {deleting && (deleting.coursesCount ?? 0) > 0 && (
          <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
            <label className="block font-bold text-amber-900 uppercase font-mono text-[10px]">
              Reassign {deleting.coursesCount} Dependent Course(s) To: *
            </label>
            <select
              required
              value={reassignCategoryId}
              onChange={(e) => setReassignCategoryId(e.target.value)}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
            >
              {categories
                .filter((x) => x.id !== deleting.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.slug.toUpperCase()})
                  </option>
                ))}
            </select>
            <p className="text-[10px] text-amber-800">
              All courses will be migrated to the selected category automatically.
            </p>
          </div>
        )}
      </DangerousActionModal>
    </div>
  );
}
