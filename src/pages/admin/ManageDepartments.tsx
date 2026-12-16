import { BookOpen, Calendar, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  createCourse,
  deleteCourse,
  getAdminCourses,
  syncDepartmentSemesters,
  updateCourse,
  type AdminCourse,
} from "@/services/adminAcademicService";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

export default function ManageDepartments() {
  const toast = useToast();
  const query = useQuery(() => getAdminCourses(), []);
  const departments = query.data ?? [];

  const [levelFilter, setLevelFilter] = useState<"all" | "UG" | "PG">("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminCourse | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminCourse | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [slug, setSlug] = useState("");
  const [programLevel, setProgramLevel] = useState<"UG" | "PG">("UG");
  const [semCount, setSemCount] = useState(8);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter((d) => {
      if (levelFilter !== "all" && d.programLevel !== levelFilter) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.shortName.toLowerCase().includes(q) &&
        !d.slug.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [departments, levelFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setName("");
    setShortName("");
    setSlug("");
    setProgramLevel("UG");
    setSemCount(8);
    setDisplayOrder(departments.length + 1);
    setIsActive(true);
  };

  const openEdit = (d: AdminCourse) => {
    setCreating(false);
    setEditing(d);
    setName(d.name);
    setShortName(d.shortName);
    setSlug(d.slug);
    setProgramLevel(d.programLevel);
    setSemCount(d.semestersCount || (d.programLevel === "PG" ? 4 : 8));
    setDisplayOrder(d.sortOrder);
    setIsActive(d.isActive);
  };

  const handleSave = async () => {
    if (!name.trim() || !shortName.trim()) {
      toast("Programme name and short name are required", "error");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateCourse(editing.id, {
          name,
          shortName,
          slug,
          programLevel,
          displayOrder,
          isActive,
        });
        await syncDepartmentSemesters(editing.id, semCount);
        await logAdminAction({ action: "update_department", targetType: "department", targetId: editing.id, metadata: { name, programLevel } });
        toast(`Updated ${name}`, "info");
      } else {
        const created = await createCourse({
          name,
          shortName,
          slug: slug || undefined,
          programLevel,
          durationSemesters: semCount,
          displayOrder,
          isActive,
        });
        await logAdminAction({ action: "create_department", targetType: "department", targetId: created.id, metadata: { name, programLevel } });
        toast(`Added ${name}`, "info");
      }
      setEditing(null);
      setCreating(false);
      query.refetch();
    } catch (err: any) {
      toast(err.message || "Failed to save department", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSyncSemesters = async (d: AdminCourse) => {
    setSyncingId(d.id);
    try {
      const target = d.slug === "pgdca-sfc" ? 2 : d.programLevel === "PG" ? 4 : 8;
      await syncDepartmentSemesters(d.id, target);
      toast(`Synced ${target} semesters for ${d.shortName}`, "info");
      query.refetch();
    } catch (err: any) {
      toast(err.message || "Failed to sync semesters", "error");
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCourse(deleting.id);
      await logAdminAction({ action: "delete_department", targetType: "department", targetId: deleting.id, metadata: { name: deleting.name } });
      toast(`Deleted ${deleting.name}`, "info");
      setDeleting(null);
      query.refetch();
    } catch (err: any) {
      toast(err.message || "Failed to delete department", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title="Departments & Semesters"
        description="Manage all MPC Autonomous College UG (8 sem), PG (4 sem), and PGDCA (2 sem) programmes."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Programme</span>
          </button>
        }
      />

      {/* Filter & Search Bar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[#D9DEE5] bg-white p-1">
          {(["all", "UG", "PG"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                levelFilter === lvl
                  ? "bg-[#081C2C] text-white"
                  : "text-[#4B5563] hover:text-[#081C2C]"
              }`}
            >
              {lvl === "all" ? `All (${departments.length})` : `${lvl} (${departments.filter((d) => d.programLevel === lvl).length})`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search programme, short name, slug..."
            className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 pr-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {query.loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#D9DEE5] bg-white shadow-paper">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D9DEE5] bg-[#F7F7F4] font-mono text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                <tr>
                  <th className="px-4 py-3">Programme</th>
                  <th className="px-3 py-3">Level</th>
                  <th className="px-3 py-3">Semesters</th>
                  <th className="px-3 py-3">Papers</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#081C2C]/5 text-[#081C2C]">
                          <BookOpen className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="font-semibold text-[#081C2C]">{d.name}</div>
                          <div className="font-mono text-[11px] text-[#667085]">
                            {d.shortName} · <span className="text-[#94A3B8]">/{d.slug}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                          d.programLevel === "PG"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {d.programLevel}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[#334155]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                        {d.semestersCount} sems
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono font-bold text-[#081C2C]">{d.papersCount}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          d.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {d.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSyncSemesters(d)}
                          disabled={syncingId === d.id}
                          title="Sync Semesters"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9DEE5] px-2.5 font-mono text-[11px] font-semibold text-[#334155] hover:bg-[#F7F7F4] cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${syncingId === d.id ? "animate-spin" : ""}`} />
                          <span>Sync</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(d)}
                          title="Edit Programme"
                          className="grid h-8 w-8 place-items-center rounded-lg border border-[#D9DEE5] text-[#334155] hover:bg-[#F7F7F4] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(d)}
                          title="Delete Programme"
                          className="grid h-8 w-8 place-items-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={creating || Boolean(editing)}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.shortName}` : "Add New Programme"}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
              Programme Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. B.Sc. Physics"
              className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                Short Name
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. B.Sc. Physics"
                className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                Program Level
              </label>
              <select
                value={programLevel}
                onChange={(e) => {
                  const lvl = e.target.value === "PG" ? "PG" : "UG";
                  setProgramLevel(lvl);
                  setSemCount(lvl === "PG" ? 4 : 8);
                }}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 text-sm"
              >
                <option value="UG">UG (8 Semesters)</option>
                <option value="PG">PG (4 / 2 Semesters)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                Semester Count
              </label>
              <input
                type="number"
                min={1}
                max={8}
                value={semCount}
                onChange={(e) => setSemCount(Number(e.target.value) || 1)}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                Display Order
              </label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
              URL Slug
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="auto-generated if blank"
              className="h-10 w-full rounded-xl border border-[#D9DEE5] px-3 font-mono text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[#081C2C]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>Active (visible in public filters & uploaders)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
              className="h-10 rounded-xl border border-[#D9DEE5] px-4 text-xs font-semibold text-[#4B5563] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy}
              className="h-10 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] cursor-pointer disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save Programme"}
            </button>
          </div>
        </div>
      </Modal>

      <DangerousActionModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete Programme?"
        description={`Delete "${deleting?.name}"? Programmes with archived question papers cannot be deleted (deactivate instead).`}
        confirmButtonText="Delete Programme"
      />
    </div>
  );
}
