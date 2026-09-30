import { ExternalLink, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { SelectField } from "@/components/Field";
import { Modal } from "@/components/Modal";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { paperUrl } from "@/lib/format";
import { deletePaper, getColleges, getCourses, getExamTypes, getQuestions, getSubjects, updatePaper } from "@/services/api";
import type { ExamType, QuestionPaper } from "@/types";
import { AdminHeading } from "./AdminLayout";

const PAGE = 25;

export default function ManagePapers() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const papers = useQuery(() => getQuestions({ course: course || undefined }), [course]);
  const colleges = useQuery(getColleges);
  const courses = useQuery(getCourses);
  const allSubjects = useQuery(() => getSubjects());
  const examTypes = useQuery(getExamTypes);

  const [editing, setEditing] = useState<QuestionPaper | null>(null);
  const [draft, setDraft] = useState({ collegeId: "", subjectId: "", year: "", examType: "" });
  const [deleting, setDeleting] = useState<QuestionPaper | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim();
    return (papers.data ?? []).filter(
      (p) =>
        !t ||
        `${p.college} ${p.subject} ${p.subjectShort} ${p.course} ${p.year} ${p.examType}`.toLowerCase().includes(t),
    );
  }, [papers.data, q]);

  const openEdit = (p: QuestionPaper) => {
    setEditing(p);
    setDraft({ collegeId: p.collegeId, subjectId: p.subjectId, year: String(p.year), examType: p.examType });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    await updatePaper(editing.id, {
      collegeId: draft.collegeId,
      subjectId: draft.subjectId,
      year: Number(draft.year),
      examType: draft.examType as ExamType,
    });
    setBusy(false);
    setEditing(null);
    papers.retry();
    toast("Paper updated");
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    await deletePaper(deleting.id);
    setBusy(false);
    papers.retry();
    toast(`Deleted ${deleting.subjectShort} ${deleting.year}`, "info");
    setDeleting(null);
  };

  const Actions = ({ p }: { p: QuestionPaper }) => (
    <div className="flex items-center gap-1">
      <Link
        to={paperUrl(p)}
        className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-black/5 hover:text-ink transition-colors"
        aria-label={`Open ${p.subject} ${p.year}`}
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </Link>
      <button
        onClick={() => openEdit(p)}
        className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-black/5 hover:text-ink transition-colors"
        aria-label={`Edit ${p.subject} ${p.year}`}
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        onClick={() => setDeleting(p)}
        className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-danger-soft hover:text-danger transition-colors"
        aria-label={`Delete ${p.subject} ${p.year}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  return (
    <div>
      <AdminHeading
        title="Manage Papers"
        description={papers.data ? `${papers.data.length} papers in the repository` : "Loading…"}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="admin-search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Search by college, subject, course, year…"
            className="h-9 w-full rounded border border-line bg-white pl-9 pr-3 text-xs focus:border-brand focus:outline-none"
          />
        </div>
        <div className="w-full sm:w-48">
          <select
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setLimit(PAGE);
            }}
            className="h-9 w-full rounded border border-line bg-white px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All Courses</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {papers.error ? (
        <ErrorState error={papers.error} onRetry={papers.retry} />
      ) : papers.loading ? (
        <PaperRowSkeleton count={6} />
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-line bg-white py-10 text-center text-xs text-muted">
          No papers match your search.
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-md border border-line bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-[#fcfbf9] text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">College</th>
                    <th scope="col" className="px-4 py-2.5">Subject</th>
                    <th scope="col" className="px-4 py-2.5">Course</th>
                    <th scope="col" className="px-4 py-2.5">Year</th>
                    <th scope="col" className="px-4 py-2.5">Exam</th>
                    <th scope="col" className="px-4 py-2.5">Pages</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.slice(0, limit).map((p) => (
                    <tr key={p.id} className="hover:bg-[#faf9f6]">
                      <td className="px-4 py-2 font-semibold text-ink">{p.college || "MPC"}</td>
                      <td className="max-w-[240px] truncate px-4 py-2 font-medium text-ink">{p.subject}</td>
                      <td className="px-4 py-2 text-ink-soft">
                        {p.course} · Sem {p.semester}
                      </td>
                      <td className="px-4 py-2 tabular-nums text-ink-soft">{p.year}</td>
                      <td className="px-4 py-2 text-ink-soft">{p.examType}</td>
                      <td className="px-4 py-2 text-muted">{p.pages.length}</td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex justify-end">
                          <Actions p={p} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {filtered.length > limit && (
            <div className="mt-4 text-center">
              <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                Load more ({filtered.length - limit} remaining)
              </Button>
            </div>
          )}
        </>
      )}

      {/* Edit Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit paper details" description={editing?.id}>
        <div className="grid gap-3">
          <SelectField
            label="College"
            value={draft.collegeId}
            options={(colleges.data ?? []).map((col) => ({ value: col.id, label: `${col.name} (${col.code})` }))}
            onChange={(e) => setDraft((d) => ({ ...d, collegeId: e.target.value }))}
          />
          <SelectField
            label="Subject"
            value={draft.subjectId}
            options={(allSubjects.data ?? []).map((s) => ({
              value: s.id,
              label: `${s.courseId.toUpperCase()} • Sem ${s.semester} — ${s.name}`,
            }))}
            onChange={(e) => setDraft((d) => ({ ...d, subjectId: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Year"
              value={draft.year}
              options={Array.from({ length: 12 }, (_, i) => String(2026 - i)).map((y) => ({ value: y, label: y }))}
              onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
            />
            <SelectField
              label="Exam Type"
              value={draft.examType}
              options={(examTypes.data ?? []).map((t) => ({ value: t, label: t }))}
              onChange={(e) => setDraft((d) => ({ ...d, examType: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-3">
          <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={saveEdit} loading={busy}>
            Save changes
          </Button>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete paper"
        description={deleting ? `Delete ${deleting.subject} (${deleting.year} ${deleting.examType})?` : ""}
      >
        <p className="text-xs text-muted mb-4">This question paper will be removed from the question bank.</p>
        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button variant="secondary" size="sm" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={confirmDelete} loading={busy} icon={<Trash2 className="h-3.5 w-3.5" />}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
