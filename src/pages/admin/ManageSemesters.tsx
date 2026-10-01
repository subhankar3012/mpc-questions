import { Calendar, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createSemester,
  deleteSemester,
  getAdminCourses,
  getAdminSemesters,
  updateSemester,
  type AdminSemester,
} from "@/services/api";
import { AdminHeading } from "./AdminLayout";

export default function ManageSemesters() {
  const toast = useToast();
  const [selectedCourse, setSelectedCourse] = useState("");

  const coursesQuery = useQuery(getAdminCourses);
  const semestersQuery = useQuery(
    () => getAdminSemesters(selectedCourse || undefined),
    [selectedCourse]
  );

  const courses = coursesQuery.data ?? [];
  const semesters = semestersQuery.data ?? [];

  const [editing, setEditing] = useState<AdminSemester | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminSemester | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [courseId, setCourseId] = useState("");
  const [semesterNumber, setSemesterNumber] = useState<number>(1);
  const [name, setName] = useState("");
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setCourseId(selectedCourse || courses[0]?.id || "");
    setSemesterNumber(1);
    setName("Semester 1");
    setSortOrder(1);
    setIsActive(true);
    setIsCreating(true);
  };

  const openEdit = (s: AdminSemester) => {
    setEditing(s);
    setCourseId(s.courseId);
    setSemesterNumber(s.semesterNumber);
    setName(s.name);
    setSortOrder(s.sortOrder);
    setIsActive(s.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) {
      toast("Please select an associated course", "error");
      return;
    }
    if (!name.trim()) {
      toast("Please enter semester name", "error");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateSemester(editing.id, {
          courseId,
          semesterNumber: Number(semesterNumber) || 1,
          name: name.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        toast("Semester updated successfully", "success");
        setEditing(null);
      } else if (isCreating) {
        await createSemester({
          courseId,
          semesterNumber: Number(semesterNumber) || 1,
          name: name.trim(),
          sortOrder: Number(sortOrder) || 1,
          isActive,
        });
        toast("Semester created successfully", "success");
        setIsCreating(false);
      }
      semestersQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save semester", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteSemester(deleting.id);
      toast(`Semester removed`, "info");
      setDeleting(null);
      semestersQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to remove semester", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Semesters"
        description="Manage academic terms and semester structures for courses."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Semester</span>
          </button>
        }
      />

      {/* Filter by course */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="text-xs font-bold text-[#081C2C] uppercase tracking-wider">
          Filter by Course:
        </label>
        <select
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          className="rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        >
          <option value="">All Courses ({semesters.length} Semesters)</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.shortName} — {c.name}
            </option>
          ))}
        </select>
      </div>

      {semestersQuery.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : semesters.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No semesters found</h3>
          <p className="mt-1 text-xs text-[#667085]">
            {selectedCourse ? "No semesters found for this course." : "Add a semester to get started."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
          <div className="divide-y divide-[#D9DEE5]">
            {semesters.map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F7F7F4]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      {s.courseShortName || "COURSE"}
                    </span>
                    <h3 className="text-sm font-bold text-[#081C2C]">{s.name}</h3>
                    <span className="font-mono text-[11px] text-[#667085]">
                      (Term {s.semesterNumber})
                    </span>
                    {!s.isActive && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Inactive
                      </span>
                    )}
                  </div>
                  {s.courseName && (
                    <p className="mt-1 text-xs text-[#667085]">
                      Associated Programme: <strong>{s.courseName}</strong>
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
        title={editing ? "Edit Semester" : "Add Semester"}
        description={editing ? `Update semester details` : "Create a new semester term for a course."}
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Associated Course *
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">Select course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Semester Number *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={semesterNumber}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setSemesterNumber(num);
                  if (!name || name.startsWith("Semester")) {
                    setName(`Semester ${num}`);
                  }
                  setSortOrder(num);
                }}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Display Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Semester 1"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="sem-is-active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="sem-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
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
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Semester"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Confirm Semester Deletion"
        description="Are you sure you want to delete this semester?"
        size="sm"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-[#4B5563] leading-relaxed">
            This will remove <strong>{deleting?.name}</strong> from <strong>{deleting?.courseShortName}</strong>.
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
