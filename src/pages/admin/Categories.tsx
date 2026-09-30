import { Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { InputField, SelectField } from "@/components/Field";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  addCollege,
  addCourse,
  addExamType,
  addSubject,
  deleteCollege,
  deleteCourse,
  deleteExamType,
  deleteSubject,
  getColleges,
  getCourses,
  getExamTypes,
  getSubjects,
  updateCourseSemesters,
} from "@/services/api";
import { cn } from "@/utils/cn";
import { AdminHeading } from "./AdminLayout";

const TABS = ["Colleges", "Courses", "Semesters", "Subjects", "Exam Types"] as const;
type Tab = (typeof TABS)[number];

const rowCls = "flex items-center justify-between gap-3 px-4 py-3";
const delBtn = "grid h-8 w-8 shrink-0 place-items-center rounded text-muted hover:bg-danger-soft hover:text-danger transition-colors";

export default function Categories() {
  const [params, setParams] = useSearchParams();
  const initialTab = (params.get("tab") as Tab) ?? "Colleges";
  const [tab, setTab] = useState<Tab>(TABS.includes(initialTab) ? initialTab : "Colleges");

  const handleTabChange = (t: Tab) => {
    setTab(t);
    setParams({ tab: t }, { replace: true });
  };

  return (
    <div>
      <AdminHeading
        title="Manage Categories"
        description="Colleges, courses, semesters, subjects and exam types used across the site."
      />

      <div role="tablist" aria-label="Category type" className="mb-6 flex gap-1 overflow-x-auto rounded border border-line bg-white p-1">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => handleTabChange(t)}
            className={cn(
              "h-8 flex-1 whitespace-nowrap rounded px-3 text-xs font-semibold transition-colors",
              tab === t ? "bg-brand text-white shadow-2xs" : "text-muted hover:text-ink hover:bg-black/5",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "Colleges" && <CollegesTab />}
        {tab === "Courses" && <CoursesTab />}
        {tab === "Semesters" && <SemestersTab />}
        {tab === "Subjects" && <SubjectsTab />}
        {tab === "Exam Types" && <ExamTypesTab />}
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2 rounded-md border border-line bg-white p-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-8" />
      ))}
    </div>
  );
}

/* 1. Colleges Tab */
function CollegesTab() {
  const toast = useToast();
  const collegesQuery = useQuery(getColleges);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    try {
      await addCollege(code, name, location);
      setCode("");
      setName("");
      setLocation("");
      collegesQuery.retry();
      toast(`Added college: ${code.toUpperCase()}`);
    } catch {
      toast("Failed to add college", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (id: string, collegeName: string) => {
    if (!confirm(`Delete ${collegeName}?`)) return;
    await deleteCollege(id);
    collegesQuery.retry();
    toast(`Deleted ${collegeName}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Existing Colleges</h2>
        {collegesQuery.loading ? (
          <ListSkeleton />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-white shadow-2xs">
            {(collegesQuery.data ?? []).map((col) => (
              <li key={col.id} className={rowCls}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-ink">{col.code}</span>
                    {col.location && (
                      <span className="text-[11px] text-muted rounded bg-black/5 px-1.5 py-0.5">
                        {col.location}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft">{col.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(col.id, col.code)}
                  className={delBtn}
                  aria-label={`Delete ${col.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={onAdd} className="rounded-md border border-line bg-white p-4 shadow-2xs space-y-3 h-fit">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">Add College</h2>
        <InputField
          label="College Code *"
          placeholder="e.g. MPC, FM, Ravenshaw"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <InputField
          label="Full College Name *"
          placeholder="e.g. Maharaja Purna Chandra College"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <InputField
          label="Location"
          placeholder="e.g. Baripada, Mayurbhanj"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
        <Button type="submit" size="sm" className="w-full font-semibold" loading={busy} disabled={!code.trim() || !name.trim()}>
          Add College
        </Button>
      </form>
    </div>
  );
}

/* 2. Courses Tab */
function CoursesTab() {
  const toast = useToast();
  const coursesQuery = useQuery(getCourses);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [semesters, setSemesters] = useState("6");
  const [busy, setBusy] = useState(false);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    try {
      await addCourse(code, name, Number(semesters) || 6);
      setCode("");
      setName("");
      coursesQuery.retry();
      toast(`Added course: ${code.toUpperCase()}`);
    } catch {
      toast("Failed to add course", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (id: string, courseCode: string) => {
    if (!confirm(`Delete course ${courseCode}?`)) return;
    await deleteCourse(id);
    coursesQuery.retry();
    toast(`Deleted ${courseCode}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Existing Courses</h2>
        {coursesQuery.loading ? (
          <ListSkeleton />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-white shadow-2xs">
            {(coursesQuery.data ?? []).map((c) => (
              <li key={c.id} className={rowCls}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-ink">{c.code}</span>
                    <span className="text-[11px] text-muted">({c.semesters} Semesters)</span>
                  </div>
                  <p className="text-xs text-ink-soft">{c.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(c.id, c.code)}
                  className={delBtn}
                  aria-label={`Delete ${c.code}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={onAdd} className="rounded-md border border-line bg-white p-4 shadow-2xs space-y-3 h-fit">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">Add Course</h2>
        <InputField label="Course Code *" placeholder="e.g. BCA, MCA, BBA" value={code} onChange={(e) => setCode(e.target.value)} />
        <InputField label="Full Name *" placeholder="e.g. Bachelor of Computer Applications" value={name} onChange={(e) => setName(e.target.value)} />
        <SelectField
          label="Total Semesters *"
          value={semesters}
          options={[2, 4, 6, 8, 10].map((n) => ({ value: String(n), label: `${n} Semesters` }))}
          onChange={(e) => setSemesters(e.target.value)}
        />
        <Button type="submit" size="sm" className="w-full font-semibold" loading={busy} disabled={!code.trim() || !name.trim()}>
          Add Course
        </Button>
      </form>
    </div>
  );
}

/* 3. Semesters Tab */
function SemestersTab() {
  const toast = useToast();
  const coursesQuery = useQuery(getCourses);

  const onChange = async (courseId: string, current: number, delta: number) => {
    const next = Math.max(1, Math.min(12, current + delta));
    if (next === current) return;
    await updateCourseSemesters(courseId, next);
    coursesQuery.retry();
    toast("Semesters updated");
  };

  return (
    <div className="max-w-2xl">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Semesters by Course</h2>
      {coursesQuery.loading ? (
        <ListSkeleton />
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line bg-white shadow-2xs">
          {(coursesQuery.data ?? []).map((c) => (
            <li key={c.id} className={rowCls}>
              <div>
                <span className="font-bold text-sm text-ink">{c.code}</span>
                <p className="text-xs text-ink-soft">{c.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChange(c.id, c.semesters, -1)}
                  disabled={c.semesters <= 1}
                  className="grid h-7 w-7 place-items-center rounded border border-line hover:bg-black/5 disabled:opacity-30"
                  aria-label="Decrease semesters"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-6 text-center text-xs font-semibold tabular-nums">{c.semesters}</span>
                <button
                  type="button"
                  onClick={() => onChange(c.id, c.semesters, 1)}
                  disabled={c.semesters >= 12}
                  className="grid h-7 w-7 place-items-center rounded border border-line hover:bg-black/5 disabled:opacity-30"
                  aria-label="Increase semesters"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* 4. Subjects Tab */
function SubjectsTab() {
  const toast = useToast();
  const coursesQuery = useQuery(getCourses);
  const [selectedCourse, setSelectedCourse] = useState("");
  const subjectsQuery = useQuery(() => getSubjects(selectedCourse || undefined), [selectedCourse]);

  const [formCourse, setFormCourse] = useState("");
  const [sem, setSem] = useState("1");
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [busy, setBusy] = useState(false);

  const courseObj = coursesQuery.data?.find((c) => c.id === (formCourse || selectedCourse));
  const maxSem = courseObj?.semesters ?? 6;

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    const cId = formCourse || selectedCourse;
    if (!cId || !name.trim()) return;
    setBusy(true);
    try {
      await addSubject(cId, Number(sem), name, shortName || name);
      setName("");
      setShortName("");
      subjectsQuery.retry();
      toast(`Added subject: ${shortName || name}`);
    } catch {
      toast("Failed to add subject", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (id: string, subName: string) => {
    if (!confirm(`Delete subject ${subName}?`)) return;
    await deleteSubject(id);
    subjectsQuery.retry();
    toast(`Deleted ${subName}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Subjects {subjectsQuery.data ? `(${subjectsQuery.data.length})` : ""}
          </h2>
          <div className="w-48">
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="h-8 w-full rounded border border-line bg-white px-2 text-xs font-medium text-ink focus:border-brand focus:outline-none"
            >
              <option value="">All Courses</option>
              {(coursesQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        {subjectsQuery.loading ? (
          <ListSkeleton />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-white shadow-2xs max-h-[600px] overflow-y-auto">
            {(subjectsQuery.data ?? []).map((s) => (
              <li key={s.id} className={rowCls}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-ink">{s.shortName}</span>
                    <span className="text-[11px] text-muted">
                      ({s.courseId.toUpperCase()} · Sem {s.semester})
                    </span>
                  </div>
                  <p className="text-xs text-ink-soft">{s.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(s.id, s.shortName)}
                  className={delBtn}
                  aria-label={`Delete ${s.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={onAdd} className="rounded-md border border-line bg-white p-4 shadow-2xs space-y-3 h-fit">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">Add Subject</h2>
        <SelectField
          label="Course *"
          value={formCourse || selectedCourse}
          placeholder="Select Course"
          options={(coursesQuery.data ?? []).map((c) => ({ value: c.id, label: `${c.code} (${c.name})` }))}
          onChange={(e) => setFormCourse(e.target.value)}
        />
        <SelectField
          label="Semester *"
          value={sem}
          options={Array.from({ length: maxSem }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }))}
          onChange={(e) => setSem(e.target.value)}
        />
        <InputField label="Subject Name *" placeholder="e.g. Operating Systems" value={name} onChange={(e) => setName(e.target.value)} />
        <InputField label="Short Name / Acronym" placeholder="e.g. OS" value={shortName} onChange={(e) => setShortName(e.target.value)} />
        <Button type="submit" size="sm" className="w-full font-semibold" loading={busy} disabled={(!formCourse && !selectedCourse) || !name.trim()}>
          Add Subject
        </Button>
      </form>
    </div>
  );
}

/* 5. Exam Types Tab */
function ExamTypesTab() {
  const toast = useToast();
  const examTypesQuery = useQuery(getExamTypes);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await addExamType(name.trim());
      setName("");
      examTypesQuery.retry();
      toast(`Added exam type: ${name}`);
    } catch {
      toast("Failed to add exam type", "error");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (typeName: string) => {
    if (!confirm(`Delete exam type ${typeName}?`)) return;
    await deleteExamType(typeName);
    examTypesQuery.retry();
    toast(`Deleted ${typeName}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Supported Exam Types</h2>
        {examTypesQuery.loading ? (
          <ListSkeleton />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-white shadow-2xs">
            {(examTypesQuery.data ?? []).map((t) => (
              <li key={t} className={rowCls}>
                <span className="text-xs font-medium text-ink">{t}</span>
                <button
                  type="button"
                  onClick={() => onDelete(t)}
                  className={delBtn}
                  aria-label={`Delete ${t}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={onAdd} className="rounded-md border border-line bg-white p-4 shadow-2xs space-y-3 h-fit">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">Add Exam Type</h2>
        <InputField
          label="Exam Type Name *"
          placeholder="e.g. Special Supplementary"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" size="sm" className="w-full font-semibold" loading={busy} disabled={!name.trim()}>
          Add Exam Type
        </Button>
      </form>
    </div>
  );
}
