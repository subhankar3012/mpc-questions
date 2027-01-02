import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import {
  createPaperQuestion,
  deletePaperQuestion,
  getPaperQuestions,
  updatePaperQuestion,
} from "@/services/extractedQuestionService";
import { logAdminAction } from "@/services/auditService";
import type { PaperQuestion, QuestionPaper } from "@/types";

interface ExtractedQuestionsModalProps {
  paper: QuestionPaper | null;
  onClose: () => void;
}

export function ExtractedQuestionsModal({ paper, onClose }: ExtractedQuestionsModalProps) {
  const toast = useToast();
  const [questions, setQuestions] = useState<PaperQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Add question form state
  const [isAdding, setIsAdding] = useState(false);
  const [addBusy, setAddBusy] = useState(false);
  const [newQuestionNumber, setNewQuestionNumber] = useState("");
  const [newSubQuestion, setNewSubQuestion] = useState("");
  const [newPageNumber, setNewPageNumber] = useState(1);
  const [newMarks, setNewMarks] = useState<string>("");
  const [newTopic, setNewTopic] = useState("");
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newOcrVerified, setNewOcrVerified] = useState(true);

  // Edit question state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editDraft, setEditDraft] = useState<{
    questionNumber: string;
    subQuestion: string;
    pageNumber: number;
    marks: string;
    topic: string;
    questionText: string;
    ocrVerified: boolean;
  }>({
    questionNumber: "",
    subQuestion: "",
    pageNumber: 1,
    marks: "",
    topic: "",
    questionText: "",
    ocrVerified: true,
  });

  // Deleting state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteQuestion, setConfirmDeleteQuestion] = useState<PaperQuestion | null>(null);

  useEffect(() => {
    if (!paper) {
      setQuestions([]);
      setIsAdding(false);
      setEditingId(null);
      return;
    }
    loadQuestions();
  }, [paper]);

  const loadQuestions = async () => {
    if (!paper) return;
    setLoading(true);
    try {
      const data = await getPaperQuestions(paper.id);
      setQuestions(data);
    } catch {
      toast("Failed to load questions for this paper", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleStartAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    // Auto-calculate next question number based on existing
    const nextNum = questions.length + 1;
    setNewQuestionNumber(String(nextNum));
    setNewSubQuestion("");
    setNewPageNumber(1);
    setNewMarks("");
    setNewTopic("");
    setNewQuestionText("");
    setNewOcrVerified(true);
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paper) return;
    if (!newQuestionText.trim()) {
      toast("Please enter the question text.", "error");
      return;
    }

    setAddBusy(true);
    try {
      const created = await createPaperQuestion({
        paperId: paper.id,
        questionNumber: newQuestionNumber.trim() || String(questions.length + 1),
        subQuestion: newSubQuestion.trim() || null,
        questionText: newQuestionText.trim(),
        marks: newMarks ? Number(newMarks) : null,
        pageNumber: Number(newPageNumber) || 1,
        topic: newTopic.trim() || null,
        tags: [],
        ocrVerified: newOcrVerified,
      });

      await logAdminAction({
        action: "QUESTION_CREATE",
        targetType: "paper_questions",
        targetId: created.id,
        metadata: {
          paperId: paper.id,
          paperTitle: paper.title || paper.paperName,
          questionNumber: created.questionNumber,
        },
      });

      setQuestions((prev) => [...prev, created]);
      setIsAdding(false);
      toast("Question added successfully", "success");
    } catch (err: any) {
      toast(err.message || "Failed to create question", "error");
    } finally {
      setAddBusy(false);
    }
  };

  const handleStartEdit = (q: PaperQuestion) => {
    setEditingId(q.id);
    setIsAdding(false);
    setEditDraft({
      questionNumber: q.questionNumber || "",
      subQuestion: q.subQuestion || "",
      pageNumber: q.pageNumber || 1,
      marks: q.marks !== null && q.marks !== undefined ? String(q.marks) : "",
      topic: q.topic || "",
      questionText: q.questionText || "",
      ocrVerified: q.ocrVerified ?? true,
    });
  };

  const handleSaveEdit = async (id: string) => {
    if (!paper) return;
    if (!editDraft.questionText.trim()) {
      toast("Question text cannot be empty.", "error");
      return;
    }

    setEditBusy(true);
    try {
      await updatePaperQuestion(id, {
        questionNumber: editDraft.questionNumber.trim() || "1",
        subQuestion: editDraft.subQuestion.trim() || null,
        pageNumber: Number(editDraft.pageNumber) || 1,
        marks: editDraft.marks ? Number(editDraft.marks) : null,
        topic: editDraft.topic.trim() || null,
        questionText: editDraft.questionText.trim(),
        ocrVerified: editDraft.ocrVerified,
      });

      await logAdminAction({
        action: "QUESTION_UPDATE",
        targetType: "paper_questions",
        targetId: id,
        metadata: {
          paperId: paper.id,
          paperTitle: paper.title || paper.paperName,
          questionNumber: editDraft.questionNumber,
        },
      });

      setQuestions((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                questionNumber: editDraft.questionNumber.trim() || "1",
                subQuestion: editDraft.subQuestion.trim() || null,
                pageNumber: Number(editDraft.pageNumber) || 1,
                marks: editDraft.marks ? Number(editDraft.marks) : null,
                topic: editDraft.topic.trim() || null,
                questionText: editDraft.questionText.trim(),
                ocrVerified: editDraft.ocrVerified,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );

      setEditingId(null);
      toast("Question updated successfully", "success");
    } catch (err: any) {
      toast(err.message || "Failed to update question", "error");
    } finally {
      setEditBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!paper) return;
    setDeletingId(id);
    try {
      await deletePaperQuestion(id);
      await logAdminAction({
        action: "QUESTION_DELETE",
        targetType: "paper_questions",
        targetId: id,
        metadata: {
          paperId: paper.id,
          paperTitle: paper.title || paper.paperName,
        },
      });

      setQuestions((prev) => prev.filter((item) => item.id !== id));
      toast("Question removed from paper repository", "info");
    } catch (err: any) {
      toast(err.message || "Failed to delete question", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredQuestions = useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return questions;
    return questions.filter(
      (q) =>
        q.questionText.toLowerCase().includes(s) ||
        (q.topic && q.topic.toLowerCase().includes(s)) ||
        q.questionNumber.toLowerCase().includes(s) ||
        (q.subQuestion && q.subQuestion.toLowerCase().includes(s))
    );
  }, [questions, search]);

  return (
    <Modal
      open={Boolean(paper)}
      onClose={onClose}
      title="Extracted exam questions"
      description={
        paper
          ? `${paper.course} • Semester ${paper.semester || 1} • ${paper.year} (${paper.examType})`
          : ""
      }
      size="lg"
    >
      {paper && (
        <div className="space-y-4 pt-1">
          {/* Metadata banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="bg-blue-50 text-[#2563EB] border border-blue-200 px-2 py-0.5 rounded font-semibold">
                {paper.course}
              </span>
              <span className="font-semibold text-[#081C2C]">
                {paper.paperName || paper.title}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#4B5563] border border-[#D9DEE5] px-2 py-0.5 rounded text-[11px]">
                {questions.length} Questions catalogued
              </span>
            </div>

            <button
              type="button"
              onClick={handleStartAdd}
              disabled={isAdding}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add question</span>
            </button>
          </div>

          {/* Add Question Form Panel */}
          {isAdding && (
            <form
              onSubmit={handleSaveNew}
              className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3 animate-in fade-in duration-150"
            >
              <div className="flex items-center justify-between border-b border-blue-100 pb-2">
                <span className="text-xs font-semibold text-[#081C2C] flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-[#2563EB]" />
                  Catalogue new question
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="text-[#64748B] hover:text-[#081C2C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Question no. *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1 or 2(a)"
                    value={newQuestionNumber}
                    onChange={(e) => setNewQuestionNumber(e.target.value)}
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Sub-question
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. (b) or Optional"
                    value={newSubQuestion}
                    onChange={(e) => setNewSubQuestion(e.target.value)}
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Page no.
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newPageNumber}
                    onChange={(e) => setNewPageNumber(Number(e.target.value) || 1)}
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Marks
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 5, 10"
                    value={newMarks}
                    onChange={(e) => setNewMarks(e.target.value)}
                    className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                  Topic / unit / subject module
                </label>
                <input
                  type="text"
                  placeholder="e.g. Normalization, B-Trees, Concurrency Control"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                  Full question text *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Type the exact question text as printed in the exam paper..."
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none font-sans leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[#4B5563]">
                  <input
                    type="checkbox"
                    checked={newOcrVerified}
                    onChange={(e) => setNewOcrVerified(e.target.checked)}
                    className="rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span>Mark as OCR verified / human confirmed</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#081C2C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {addBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Save question</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Search bar inside questions modal */}
          {questions.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                aria-hidden
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search extracted questions by keyword, topic, or question number..."
                className="w-full rounded-lg border border-[#D9DEE5] bg-white pl-9 pr-3 py-1.5 text-xs text-[#081C2C] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          {/* Questions List */}
          <div className="max-h-[50vh] overflow-y-auto space-y-2.5 pr-1">
            {loading ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2563EB] mb-2" />
                <p>Loading catalogued questions…</p>
              </div>
            ) : filteredQuestions.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B] rounded-xl border border-dashed border-[#D9DEE5] bg-[#F8FAFC]">
                <BookOpen className="mx-auto h-7 w-7 text-[#94A3B8] mb-2" />
                <p className="font-semibold text-[#081C2C]">
                  {search ? "No matching questions found" : "No questions extracted yet"}
                </p>
                <p className="mt-1 max-w-sm mx-auto text-[#64748B]">
                  {search
                    ? "Try adjusting your search terms or clearing the filter."
                    : "You can catalogue individual questions manually using the button above to enable topic-wise analysis for students."}
                </p>
                {!search && !isAdding && (
                  <button
                    type="button"
                    onClick={handleStartAdd}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Catalogue first question</span>
                  </button>
                )}
              </div>
            ) : (
              filteredQuestions.map((q) => {
                const isEditing = editingId === q.id;

                if (isEditing) {
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#2563EB] bg-blue-50/30 p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-blue-100 pb-1.5">
                        <span className="text-xs font-semibold text-[#081C2C]">
                          Editing question #{q.questionNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-[#64748B] hover:text-[#081C2C]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                            Question no. *
                          </label>
                          <input
                            type="text"
                            value={editDraft.questionNumber}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, questionNumber: e.target.value }))
                            }
                            className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                            Sub-question
                          </label>
                          <input
                            type="text"
                            value={editDraft.subQuestion}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, subQuestion: e.target.value }))
                            }
                            className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                            Page no.
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={editDraft.pageNumber}
                            onChange={(e) =>
                              setEditDraft((d) => ({
                                ...d,
                                pageNumber: Number(e.target.value) || 1,
                              }))
                            }
                            className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                            Marks
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={editDraft.marks}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, marks: e.target.value }))
                            }
                            className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                          Topic / subject module
                        </label>
                        <input
                          type="text"
                          value={editDraft.topic}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, topic: e.target.value }))
                          }
                          className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                          Question text *
                        </label>
                        <textarea
                          rows={3}
                          value={editDraft.questionText}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, questionText: e.target.value }))
                          }
                          className="w-full rounded border border-[#D9DEE5] bg-white px-2 py-1 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none font-sans leading-relaxed"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <label className="flex items-center gap-2 cursor-pointer text-xs text-[#4B5563]">
                          <input
                            type="checkbox"
                            checked={editDraft.ocrVerified}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, ocrVerified: e.target.checked }))
                            }
                            className="rounded border-[#D9DEE5] text-[#2563EB] focus:ring-[#2563EB]"
                          />
                          <span>OCR verified</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs font-semibold text-[#64748B] hover:text-[#081C2C]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(q.id)}
                            disabled={editBusy}
                            className="inline-flex items-center gap-1.5 rounded bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                          >
                            {editBusy ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>Saving…</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Save changes</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#D9DEE5] bg-white p-3 hover:border-[#2563EB]/40 transition-colors shadow-2xs space-y-2 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold bg-[#081C2C] text-white px-2 py-0.5 rounded text-[11px]">
                          Q{q.questionNumber}
                          {q.subQuestion ? ` (${q.subQuestion})` : ""}
                        </span>

                        {q.pageNumber && (
                          <span className="bg-[#F1F3F5] text-[#4B5563] border border-[#D9DEE5] px-1.5 py-0.5 rounded text-[11px]">
                            Page {q.pageNumber}
                          </span>
                        )}

                        {q.marks !== null && q.marks !== undefined && (
                          <span className="bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[11px] font-semibold">
                            [{q.marks} Marks]
                          </span>
                        )}

                        {q.topic && (
                          <span className="bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded text-[11px]">
                            {q.topic}
                          </span>
                        )}

                        {q.ocrVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            Verified
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(q)}
                          className="grid h-6 w-6 place-items-center rounded text-[#64748B] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
                          title="Edit question text"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === q.id}
                          onClick={() => setConfirmDeleteQuestion(q)}
                          className="grid h-6 w-6 place-items-center rounded text-[#64748B] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50"
                          title="Delete question"
                        >
                          {deletingId === q.id ? (
                            <Loader2 className="h-3 w-3 animate-spin text-red-600" />
                          ) : (
                            <Trash2 className="h-3 w-3 text-red-600" />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#081C2C] leading-relaxed whitespace-pre-wrap font-sans pl-0.5">
                      {q.questionText}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(confirmDeleteQuestion)}
        onClose={() => {
          if (!deletingId) setConfirmDeleteQuestion(null);
        }}
        title="Delete extracted question"
        description={
          confirmDeleteQuestion
            ? `Are you sure you want to delete Question ${confirmDeleteQuestion.questionNumber}${confirmDeleteQuestion.subQuestion ? ` (${confirmDeleteQuestion.subQuestion})` : ""}?`
            : undefined
        }
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-[#4B5563]">
            This action removes the extracted question from the paper index permanently.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={Boolean(deletingId)}
              onClick={() => setConfirmDeleteQuestion(null)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!confirmDeleteQuestion || Boolean(deletingId)}
              onClick={async () => {
                if (!confirmDeleteQuestion) return;
                await handleDelete(confirmDeleteQuestion.id);
                setConfirmDeleteQuestion(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
            >
              {deletingId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>Delete</span>
            </button>
          </div>
        </div>
      </Modal>
    </Modal>
  );
}
