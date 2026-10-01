import { BookOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createCourse,
  deleteCourse,
  getAdminCourses,
  getAdminCourseTypes,
  getAdminSubjectTypes,
  updateCourse,
  type AdminCourse,
} from "@/services/api";
import { AdminHeading } from "./AdminLayout";

export default function ManageCourses() {
  const toast = useToast();
  const coursesQuery = useQuery(getAdminCourses);
  const categoriesQuery = useQuery(getAdminCourseTypes);
  const streamsQuery = useQuery(getAdminSubjectTypes);

  const courses = coursesQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const streams = streamsQuery.data ?? [];

  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<AdminCourse | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminCourse | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [slug, setSlug] = useState("");
  const [courseTypeId, setCourseTypeId] = useState("");
  const [subjectTypeId, setSubjectTypeId] = useState("");
  const [durationSemesters, setDurationSemesters] = useState<number>(6);
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim();
    if (!t) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(t) ||
        c.shortName.toLowerCase().includes(t) ||
        c.slug.toLowerCase().includes(t) ||
        (c.courseTypeName && c.courseTypeName.toLowerCase().includes(t)) ||
        (c.subjectTypeName && c.subjectTypeName.toLowerCase().includes(t))
    );
  }, [courses, q]);

  const openCreate = () => {
    setName("");
    setShortName("");
    setSlug("");
    setCourseTypeId(categories[0]?.id || "");
    setSubjectTypeId(streams[0]?.id || "");
    setDurationSemesters(6);
    setDescription("");
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (c: AdminCourse) => {
    setEditing(c);
    setName(c.name);
    setShortName(c.shortName);
    setSlug(c.slug);
    setCourseTypeId(c.courseTypeId || "");
    setSubjectTypeId(c.subjectTypeId || "");
    setDurationSemesters(c.durationSemesters);
    setDescription(c.description || "");
    setIsActive(c.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter course name", "error");
      return;
    }
    if (!shortName.trim()) {
      toast("Please enter course code (e.g. MCA, BCA)", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateCourse(editing.id, {
          name: name.trim(),
          shortName: shortName.trim(),
          slug: slug.trim() || undefined,
          courseTypeId: courseTypeId || null,
          subjectTypeId: subjectTypeId || null,
          durationSemesters: Number(durationSemesters) || 6,
          description: description.trim(),
          isActive,
        });
        toast("Course updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        await createCourse({
          name: name.trim(),
          shortName: shortName.trim(),
          slug: slug.trim() || undefined,
          courseTypeId: courseTypeId || undefined,
          subjectTypeId: subjectTypeId || undefined,
          durationSemesters: Number(durationSemesters) || 6,
          description: description.trim(),
          isActive,
        });
        toast("Course created successfully", "success");
        setIsCreating(false);
      }
      coursesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save course", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCourse(deleting.id);
      toast(`Course ${deleting.shortName || deleting.name} removed/disabled`, "info");
      setDeleting(null);
      coursesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to remove course", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Courses"
        description="Manage degree programmes and courses available in the MPC archive."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Course</span>
          </button>
        }
      />

      <div className="mb-5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search courses by name or code..."
            className="w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 pr-4 py-2 text-xs text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          />
        </div>
      </div>

      {coursesQuery.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No courses found</h3>
          <p className="mt-1 text-xs text-[#667085]">
            {q ? "No courses match your search query." : "Add a course programme to get started."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {filtered.map((c) => (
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

                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                    {c.courseTypeName && <span>{c.courseTypeName}</span>}
                    {c.subjectTypeName && (
                      <>
                        <span>·</span>
                        <span>{c.subjectTypeName}</span>
                      </>
                    )}
                    <span>·</span>
                    <span className="font-semibold text-[#081C2C]">{c.durationSemesters} Semesters</span>
                    {c.mode && (
                      <>
                        <span>·</span>
                        <span className="text-[#2563EB] font-medium">{c.mode}</span>
                      </>
                    )}
                  </div>

                  {c.description && (
                    <p className="mt-1 text-xs text-[#667085] leading-relaxed">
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
        title={editing ? "Edit Course" : "Add Course"}
        description={editing ? `Update programme details for ${editing.name}` : "Create a new academic degree programme."}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Master of Computer Applications"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course Code / Short Name *
              </label>
              <input
                type="text"
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. MCA"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Category
              </label>
              <select
                value={courseTypeId}
                onChange={(e) => setCourseTypeId(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                <option value="">None / General</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.slug.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Stream / Discipline
              </label>
              <select
                value={subjectTypeId}
                onChange={(e) => setSubjectTypeId(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                <option value="">None / General</option>
                {streams.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Duration (Semesters) *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={durationSemesters}
                onChange={(e) => setDurationSemesters(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Description / Notes <span className="text-[#667085] font-normal lowercase">(optional)</span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Post-graduate 2-year computer applications programme"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="course-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="course-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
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
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Course"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete / Disable Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Confirm Removal / Disable"
        description="Are you sure you want to disable or delete this course?"
        size="sm"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            If question papers exist for <strong>{deleting?.name}</strong>, it will be safely marked as <strong>Inactive</strong> to prevent breaking archived question papers.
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
