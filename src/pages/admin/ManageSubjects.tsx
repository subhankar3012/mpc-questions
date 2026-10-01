import { FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createPaperTag,
  deletePaperTag,
  getAdminPapersOverview,
  getCourses,
  updatePaperMetadata,
  type AdminPaperItem,
} from "@/services/api";
import { AdminHeading } from "./AdminLayout";

export default function ManageSubjects() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");

  const coursesQuery = useQuery(getCourses);
  const papersQuery = useQuery(
    () => getAdminPapersOverview(selectedCourse || undefined, q),
    [selectedCourse, q]
  );

  const courses = coursesQuery.data ?? [];
  const papers = papersQuery.data ?? [];

  const [editing, setEditing] = useState<AdminPaperItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminPaperItem | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [shortTag, setShortTag] = useState("");
  const [slug, setSlug] = useState("");
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setName("");
    setCode("");
    setShortTag("");
    setSlug("");
    setSelectedCourseIds(selectedCourse ? [selectedCourse] : []);
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (p: AdminPaperItem) => {
    setEditing(p);
    setName(p.name);
    setCode(p.code || "");
    setShortTag(p.shortTag || "");
    setSlug(p.slug || "");
    setSelectedCourseIds(p.courseIds || []);
    setIsActive(p.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter paper / subject name", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updatePaperMetadata(editing.id, {
          name: name.trim(),
          code: code.trim() || undefined,
          slug: slug.trim() || undefined,
          shortTag: shortTag.trim() || undefined,
          courseIds: selectedCourseIds,
          isActive,
        });
        toast("Paper / Subject updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        const created = await createPaperTag({
          name: name.trim(),
          code: code.trim() || undefined,
          shortTag: shortTag.trim() || undefined,
          courseId: selectedCourseIds[0],
        });
        if (selectedCourseIds.length > 1) {
          await updatePaperMetadata(created.id, {
            name: created.name,
            courseIds: selectedCourseIds,
          });
        }
        toast("Paper / Subject created successfully", "success");
        setIsCreating(false);
      }
      papersQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save paper", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deletePaperTag(deleting.id);
      toast(`Paper ${deleting.name} deleted`, "info");
      setDeleting(null);
      papersQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to delete paper", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Papers / Subjects"
        description="Manage academic subjects, paper codes, search aliases, and syllabus curricula."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Paper / Subject</span>
          </button>
        }
      />

      {/* Filter and search */}
      <div className="mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search subjects by name, code, or alias..."
            className="w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 pr-4 py-2 text-xs text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          />
        </div>

        <select
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          className="rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        >
          <option value="">All Programmes ({papers.length} Subjects)</option>
          {courses.map((c) => (
            <option key={c.id} value={c.slug || c.id}>
              {c.code || c.name} — {c.name}
            </option>
          ))}
        </select>
      </div>

      {papersQuery.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : papers.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No papers or subjects found</h3>
          <p className="mt-1 text-xs text-[#667085]">
            {q ? "No papers match your search." : "Add a paper or subject to get started."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {papers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F7F7F4]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#081C2C]">{p.name}</h3>
                    {p.code && (
                      <span className="font-mono text-xs font-semibold text-[#081C2C] bg-[#F1F3F5] border border-[#D9DEE5] px-2 py-0.5 rounded">
                        {p.code}
                      </span>
                    )}
                    {p.shortTag && (
                      <span className="font-mono text-xs text-[#2563EB] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                        #{p.shortTag}
                      </span>
                    )}
                    {!p.isActive && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Inactive
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                    {p.courses && p.courses.length > 0 ? (
                      <span className="flex items-center gap-1">
                        <span>Courses:</span>
                        <strong className="text-[#081C2C]">{p.courses.join(", ")}</strong>
                      </span>
                    ) : (
                      <span>General / Cross-discipline</span>
                    )}
                    <span>·</span>
                    <span className="font-mono font-bold text-[#081C2C]">
                      {p.questionCount} {p.questionCount === 1 ? "Paper" : "Papers"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#667085]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    <span>Delete</span>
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
        title={editing ? "Edit Paper / Subject" : "Add Paper / Subject"}
        description={editing ? `Update subject details for ${editing.name}` : "Create an academic subject record."}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Paper / Subject Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Operating System"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Paper Code <span className="text-[#667085] font-normal lowercase">(optional)</span>
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CA-1.5"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Search Alias / Short Tag <span className="text-[#667085] font-normal lowercase">(optional)</span>
              </label>
              <input
                type="text"
                value={shortTag}
                onChange={(e) => setShortTag(e.target.value)}
                placeholder="e.g. OS"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
              <p className="mt-1 text-[11px] text-[#667085]">Used for search indexing (e.g. #OS).</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Associated Courses
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 border border-[#D9DEE5] rounded-lg bg-[#F7F7F4]/50">
              {courses.map((c) => {
                const checked = selectedCourseIds.includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 text-xs text-[#081C2C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCourseIds([...selectedCourseIds, c.id]);
                        } else {
                          setSelectedCourseIds(selectedCourseIds.filter((id) => id !== c.id));
                        }
                      }}
                      className="rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span className="truncate">{c.code || c.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="sub-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="sub-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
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
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Paper"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Confirm Paper Deletion"
        description="Are you sure you want to delete this subject / paper?"
        size="sm"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            This will permanently remove <strong>{deleting?.name}</strong> from the academic catalog and clear course associations.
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
              {busy ? "Processing..." : "Delete"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
