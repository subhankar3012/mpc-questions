import { RecordBadge } from "@/components/admin/AdminUI";
import {
  AlertCircle,
  Archive,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileCheck,
  FileEdit,
  FilePlus,
  FileText,
  Filter,
  GraduationCap,
  Loader2,
  Plus,
  Power,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
  Code,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { SelectDropdown } from "@/components/SelectDropdown";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { getAdminColleges, getAdminCourses, type AdminCollege, type AdminCourse } from "@/services/api";
import {
  deleteSyllabusAdmin,
  getAdminSyllabi,
  toggleSyllabusActiveAdmin,
  updateSyllabusAdmin,
  uploadSyllabus,
  type SyllabusRecord,
} from "@/services/syllabusService";
import { parseCurriculumMarkdown } from "@/components/SyllabusCurriculumArticle";
import { renderMathAndChemistry } from "@/lib/katexRenderer";
import { sanitizeQuestionArticleHtml } from "@/utils/sanitizeHtml";
import { cn } from "@/utils/cn";
import { AdminHeading } from "./AdminLayout";

export default function ManageSyllabus() {
  const toast = useToast();
  const collegesQuery = useQuery(getAdminColleges);
  const coursesQuery = useQuery(() => getAdminCourses());

  const colleges: AdminCollege[] = collegesQuery.data ?? [];
  const courses: AdminCourse[] = coursesQuery.data ?? [];

  const [syllabi, setSyllabi] = useState<SyllabusRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCollegeId, setSelectedCollegeId] = useState("all");
  const [selectedCourseId, setSelectedCourseId] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SyllabusRecord | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [editorTab, setEditorTab] = useState<"edit" | "preview">("edit");

  // Form Fields
  const [formCollegeId, setFormCollegeId] = useState("");
  const [formCourseId, setFormCourseId] = useState("");
  const [formRegulationYear, setFormRegulationYear] = useState("2025");
  const [formAcademicSession, setFormAcademicSession] = useState("2025-2029");
  const [formTitle, setFormTitle] = useState("");
  const [formSemester, setFormSemester] = useState<string>("all");
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState<string>("approved");
  const [formIsActive, setFormIsActive] = useState(true);
  const [formFile, setFormFile] = useState<File | null>(null);

  // Delete Action Modal State
  const [deletingItem, setDeletingItem] = useState<SyllabusRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Load All Syllabi
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAdminSyllabi({
        collegeId: selectedCollegeId !== "all" ? selectedCollegeId : undefined,
        courseId: selectedCourseId !== "all" ? selectedCourseId : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
        search: searchQuery.trim() || undefined,
      });
      setSyllabi(data);
    } catch (err: any) {
      toast(err.message || "Failed to load syllabus documents", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCollegeId, selectedCourseId, selectedStatus, searchQuery, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Auto-generate title helper
  const handleAutoTitle = (colId: string, crsId: string, year: string) => {
    const col = colleges.find((c) => c.id === colId);
    const crs = courses.find((c) => c.id === crsId);
    if (crs && col) {
      const code = crs.shortName || crs.name;
      return `${code} CBCS Syllabus ${year} ${col.shortName || col.name}`;
    }
    return "";
  };

  // Generate and insert structured CBCS syllabus template
  const handleInsertSyllabusTemplate = () => {
    const col = colleges.find((c) => c.id === formCollegeId);
    const crs = courses.find((c) => c.id === formCourseId);
    const cName = crs?.name || "Academic Programme";
    const cCode = crs?.shortName || "COURSE";
    const colName = col?.shortName || col?.name || "MPC Autonomous College";
    const sems = crs?.durationSemesters || 6;

    const template = `# ${cName} (${cCode}) Model CBCS Syllabus
**Regulation:** ${formRegulationYear} | **Institution:** ${colName} | **Total Span:** ${sems} Semesters

## Academic Program Overview & Objectives
- Provide students with rigorous conceptual understanding and experimental skills in ${cName}.
- Curriculum framed as per UGC / State Model CBCS Guidelines for Autonomous Colleges.

## Examination & Evaluation Scheme
| Assessment Component | Maximum Marks | Minimum Pass Marks |
| :--- | :--- | :--- |
| End-Semester Theory Examination | 80 Marks | 32 Marks (40%) |
| Mid-Semester Internal Assessment | 20 Marks | 8 Marks (40%) |
| Practical Examination (where applicable) | 50 Marks | 20 Marks (40%) |

## Semester I

### Core Paper I: [Course Paper Title]
**Paper Code:** [e.g. C-1] | **Credits:** 4 Theory + 2 Practical | **Total Marks:** 100

#### Unit - I: [Topic / Module Heading]
- Comprehensive fundamental principles, laws, and analytical derivations.
- Core conceptual foundations and problem solving.

#### Unit - II: [Topic / Module Heading]
- Methodologies, mechanisms, structural properties, and laboratory procedures.

#### Unit - III: [Topic / Module Heading]
- Advanced topics, analytical formulations, and real-world case applications.

#### Unit - IV: [Topic / Module Heading]
- Emerging trends, modern applications, and comprehensive review topics.

#### Prescribed Textbooks & Reference Books
1. Primary Textbook - Author Name (Publisher)
2. Reference Guide - Author Name (Edition)
`;

    setFormDescription(template);
    toast("Inserted structured CBCS curriculum template", "info");
  };

  // Open Create Modal
  const openCreateModal = () => {
    const defaultCol = colleges[0]?.id || "";
    const coursesForCol = courses.filter((c) => !c.collegeId || c.collegeId === defaultCol);
    const defaultCrs = coursesForCol[0]?.id || "";
    const defaultYear = "2025";

    setEditingItem(null);
    setFormCollegeId(defaultCol);
    setFormCourseId(defaultCrs);
    setFormRegulationYear(defaultYear);
    setFormAcademicSession("2025-2029");
    setFormTitle(handleAutoTitle(defaultCol, defaultCrs, defaultYear));
    setFormSemester("all");
    setFormDescription("");
    setFormStatus("approved");
    setFormIsActive(true);
    setFormFile(null);
    setEditorTab("edit");
    setModalError("");
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (item: SyllabusRecord) => {
    setEditingItem(item);
    setFormCollegeId(item.collegeId);
    setFormCourseId(item.courseId);
    setFormRegulationYear(item.regulationYear);
    setFormAcademicSession(item.academicSession || "");
    setFormTitle(item.title);
    setFormSemester(item.semester !== null && item.semester !== undefined ? String(item.semester) : "all");
    setFormDescription(item.description || "");
    setFormStatus(item.status);
    setFormIsActive(item.isActive);
    setFormFile(null);
    setEditorTab("edit");
    setModalError("");
    setIsModalOpen(true);
  };

  // Handle Save (Create or Update)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError("");

    if (!formCollegeId) {
      setModalError("Please select a college.");
      return;
    }
    if (!formCourseId) {
      setModalError("Please select an academic course.");
      return;
    }
    if (!formRegulationYear.trim()) {
      setModalError("Please specify the syllabus regulation year (e.g. 2025).");
      return;
    }
    if (!formTitle.trim()) {
      setModalError("Please enter a title for the syllabus document.");
      return;
    }

    setModalBusy(true);

    try {
      if (editingItem) {
        // Update existing syllabus metadata
        await updateSyllabusAdmin(editingItem.id, {
          collegeId: formCollegeId,
          courseId: formCourseId,
          regulationYear: formRegulationYear.trim(),
          academicSession: formAcademicSession.trim() || null,
          title: formTitle.trim(),
          semester: formSemester !== "all" ? parseInt(formSemester, 10) : null,
          description: formDescription.trim() || null,
          status: formStatus,
          isActive: formIsActive,
        });

        toast("Syllabus details updated successfully", "success");
      } else {
        // Create new syllabus (file required)
        if (!formFile) {
          setModalError("Please select a PDF document file to upload.");
          setModalBusy(false);
          return;
        }

        if (formFile.type !== "application/pdf" && !formFile.name.toLowerCase().endsWith(".pdf")) {
          setModalError("Only PDF files are supported for syllabus documents.");
          setModalBusy(false);
          return;
        }

        await uploadSyllabus({
          collegeId: formCollegeId,
          courseId: formCourseId,
          regulationYear: formRegulationYear.trim(),
          academicSession: formAcademicSession.trim() || undefined,
          title: formTitle.trim(),
          semester: formSemester !== "all" ? parseInt(formSemester, 10) : null,
          description: formDescription.trim() || undefined,
          file: formFile,
          uploadedByName: "Administrator",
        });

        toast("New syllabus uploaded and published successfully", "success");
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      setModalError(err.message || "Failed to save syllabus. Please try again.");
    } finally {
      setModalBusy(false);
    }
  };

  // Toggle Active Visibility
  const handleToggleActive = async (item: SyllabusRecord) => {
    try {
      const nextActive = !item.isActive;
      await toggleSyllabusActiveAdmin(item.id, nextActive, item.title);
      setSyllabi((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: nextActive } : s))
      );
      toast(
        nextActive
          ? `Activated "${item.title}" for public catalog`
          : `Deactivated "${item.title}" from public catalog`,
        "info"
      );
    } catch (err: any) {
      toast(err.message || "Failed to update visibility", "error");
    }
  };

  // Quick Approve
  const handleQuickApprove = async (item: SyllabusRecord) => {
    try {
      await updateSyllabusAdmin(item.id, {
        status: "approved",
        isActive: true,
      });
      setSyllabi((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, status: "approved", isActive: true } : s))
      );
      toast(`Approved and published "${item.title}"`, "success");
    } catch (err: any) {
      toast(err.message || "Failed to approve syllabus", "error");
    }
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleteBusy(true);
    try {
      await deleteSyllabusAdmin(deletingItem.id, deletingItem.title);
      setSyllabi((prev) => prev.filter((s) => s.id !== deletingItem.id));
      toast(`Deleted syllabus "${deletingItem.title}"`, "success");
      setDeletingItem(null);
    } catch (err: any) {
      toast(err.message || "Failed to delete syllabus", "error");
    } finally {
      setDeleteBusy(false);
    }
  };

  // Filtered courses for Create/Edit modal
  const filteredModalCourses = formCollegeId
    ? courses.filter((c) => !c.collegeId || c.collegeId === formCollegeId)
    : courses;

  // Stats calculation
  const totalCount = syllabi.length;
  const approvedCount = syllabi.filter((s) => s.status === "approved" && s.isActive).length;
  const pendingCount = syllabi.filter((s) => s.status === "pending").length;
  const inactiveCount = syllabi.filter((s) => !s.isActive).length;

  return (
    <div className="space-y-6">
      <AdminHeading
        title="Official CBCS syllabi directory"
        description="Upload, moderate, and manage official Choice Based Credit System (CBCS) curriculum documents, semester structures, and regulation years across all participating colleges."
        action={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh syllabus catalog"
            >
              <RotateCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#2563EB]" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#2563EB] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Upload syllabus PDF</span>
            </button>
          </div>
        }
      />

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
            <span>Total syllabi</span>
            <BookOpen className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="text-2xl font-semibold text-[#081C2C]">{totalCount}</div>
          <p className="mt-1 text-[11px] text-[#667085]">Across all courses & colleges</p>
        </div>

        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper">
          <div className="flex items-center justify-between text-xs text-emerald-700 mb-2">
            <span>Active &amp; published</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-semibold text-emerald-700">{approvedCount}</div>
          <p className="mt-1 text-[11px] text-[#667085]">Visible on public syllabus hub</p>
        </div>

        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper">
          <div className="flex items-center justify-between text-xs text-amber-700 mb-2">
            <span>Pending moderation</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-semibold text-amber-700">{pendingCount}</div>
          <p className="mt-1 text-[11px] text-[#667085]">Awaiting admin verification</p>
        </div>

        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
            <span>Inactive / draft</span>
            <Power className="h-4 w-4 text-slate-500" />
          </div>
          <div className="text-2xl font-semibold text-slate-700">{inactiveCount}</div>
          <p className="mt-1 text-[11px] text-[#667085]">Hidden from public search</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 shadow-paper space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search syllabus by title, course, year (e.g. BCA, MCA 2025)..."
              className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white pl-10 pr-4 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 transition-all"
            />
          </div>

          {/* College Filter */}
          <div className="w-full sm:w-56">
            <SelectDropdown
              label="College"
              placeholder="All Colleges (Odisha)"
              value={selectedCollegeId}
              options={[
                { value: "all", label: "All colleges (Odisha)" },
                ...colleges.map((c) => ({
                  value: c.id,
                  label: c.shortName || c.name,
                })),
              ]}
              onChange={(val) => setSelectedCollegeId(val)}
              compact
              searchable
              sortMode="alpha"
            />
          </div>

          {/* Course Filter */}
          <div className="w-full sm:w-56">
            <SelectDropdown
              label="Course"
              placeholder="All Courses"
              value={selectedCourseId}
              options={[
                { value: "all", label: "All courses" },
                ...courses.map((crs) => ({
                  value: crs.id,
                  label: crs.name,
                  sublabel: crs.shortName || undefined,
                })),
              ]}
              onChange={(val) => setSelectedCourseId(val)}
              compact
              searchable
              sortMode="alpha"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full sm:w-40">
            <SelectDropdown
              label="Status"
              placeholder="All Statuses"
              value={selectedStatus}
              options={[
                { value: "all", label: "All statuses" },
                { value: "approved", label: "Approved" },
                { value: "pending", label: "Pending" },
                { value: "archived", label: "Archived" },
              ]}
              onChange={(val) => setSelectedStatus(val)}
              compact
              searchable={false}
            />
          </div>
        </div>
      </div>

      {/* Syllabi Table */}
      <div className="rounded-2xl border border-[#D9DEE5] bg-white shadow-paper overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" />
            <p className="text-xs text-[#667085]">Loading syllabus documents from database...</p>
          </div>
        ) : syllabi.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="mx-auto h-12 w-12 text-[#98A2B3]" />
            <h3 className="text-base font-semibold text-[#081C2C]">No syllabus documents found</h3>
            <p className="text-xs text-[#667085] max-w-md mx-auto">
              {searchQuery || selectedCollegeId !== "all" || selectedStatus !== "all"
                ? "No syllabus documents match your search criteria. Try resetting the filters."
                : "No syllabi have been uploaded yet. Click 'Upload Syllabus PDF' to publish the first curriculum document."}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Upload first syllabus</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4] text-[11px] font-semibold text-[#667085] ">
                  <th className="py-3 px-4">Document title &amp; details</th>
                  <th className="py-3 px-4">College &amp; course</th>
                  <th className="py-3 px-4">Regulation &amp; scope</th>
                  <th className="py-3 px-4">File info</th>
                  <th className="py-3 px-4">Status &amp; visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {syllabi.map((item) => {
                  const isApproved = item.status === "approved";
                  const isPending = item.status === "pending";

                  return (
                    <tr key={item.id} className="hover:bg-[#F9FAFB] transition-colors">
                      {/* Title & Info */}
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="flex items-start gap-2.5">
                          <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2563EB] shrink-0 mt-0.5">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <span className="font-semibold text-sm text-[#081C2C] block leading-snug line-clamp-2">
                              {item.title}
                            </span>
                            {item.description && (
                              <p className="mt-0.5 text-xs text-[#667085] line-clamp-1">{item.description}</p>
                            )}
                            <span className="text-[11px] text-[#98A2B3] mt-1 block">
                              Uploaded: {new Date(item.createdAt).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" })}
                              {item.uploadedByName ? ` by ${item.uploadedByName}` : ""}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* College & Course */}
                      <td className="py-3.5 px-4 ">
                        <span className="inline-block rounded bg-[#F1F3F5] px-2 py-0.5 font-semibold text-[#081C2C] mb-1">
                          {item.college?.shortName || item.college?.name || "College"}
                        </span>
                        <div className="font-semibold text-xs text-[#081C2C]">
                          {item.course?.name || "Course"}
                        </div>
                        {item.course?.shortName && (
                          <span className="text-[11px] text-[#667085]">{item.course.shortName}</span>
                        )}
                      </td>

                      {/* Regulation & Scope */}
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold text-[#2563EB]">
                          Reg. year {item.regulationYear}
                        </div>
                        {item.academicSession && (
                          <div className="text-[11px] text-[#667085]">
                            Session: {item.academicSession}
                          </div>
                        )}
                        <span className="text-[11px] text-[#081C2C] font-semibold mt-0.5 block">
                          {item.semester ? `Semester ${item.semester}` : "All semesters (CBCS)"}
                        </span>
                      </td>

                      {/* File Details */}
                      <td className="py-3.5 px-4 font-mono text-xs">
                        <div className="font-semibold text-[#081C2C]">
                          {item.fileSize || "PDF"}
                        </div>
                        <a
                          href={item.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold mt-1 text-[11px]"
                        >
                          <span>Preview PDF</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>

                      {/* Status & Active Toggle */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5 ">
                          <RecordBadge status={item.status} />

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(item)}
                              className={`h-4 w-7 rounded-full transition-colors relative cursor-pointer ${
                                item.isActive ? "bg-emerald-500" : "bg-gray-300"
                              }`}
                              title={item.isActive ? "Visible on public website (click to hide)" : "Hidden (click to publish)"}
                            >
                              <span
                                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform shadow-xs ${
                                  item.isActive ? "left-3.5" : "left-0.5"
                                }`}
                              />
                            </button>
                            <span className="text-[11px] text-[#667085]">
                              {item.isActive ? "Public" : "Hidden"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => handleQuickApprove(item)}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
                              title="Approve and publish syllabus"
                            >
                              <Check className="h-3 w-3" />
                              <span>Approve</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              openEditModal(item);
                              setEditorTab("edit");
                            }}
                            className="rounded-lg border border-blue-200 bg-blue-50/60 p-1.5 text-[#2563EB] hover:bg-blue-100 transition-colors cursor-pointer"
                            title="Edit curriculum article & extracted units"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-lg border border-[#D9DEE5] bg-white p-1.5 text-[#4B5563] hover:text-[#2563EB] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
                            title="Edit syllabus details"
                          >
                            <FileEdit className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Delete syllabus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / EDIT SYLLABUS MODAL */}
      <Modal
        open={isModalOpen}
        onClose={() => !modalBusy && setIsModalOpen(false)}
        title={editingItem ? "Edit CBCS syllabus record & curriculum" : "Upload & publish CBCS syllabus"}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-semibold flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* College Selector */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                College *
              </label>
              <select
                value={formCollegeId}
                onChange={(e) => {
                  const newColId = e.target.value;
                  setFormCollegeId(newColId);
                  const coursesForNewCol = courses.filter((c) => !c.collegeId || c.collegeId === newColId);
                  const newCrsId = coursesForNewCol[0]?.id || "";
                  setFormCourseId(newCrsId);
                  setFormTitle(handleAutoTitle(newColId, newCrsId, formRegulationYear));
                }}
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              >
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.shortName || "COLLEGE"})
                  </option>
                ))}
              </select>
            </div>

            {/* Course Selector */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Academic course *
              </label>
              <select
                value={formCourseId}
                onChange={(e) => {
                  const newCrsId = e.target.value;
                  setFormCourseId(newCrsId);
                  setFormTitle(handleAutoTitle(formCollegeId, newCrsId, formRegulationYear));
                }}
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              >
                {filteredModalCourses.map((crs) => (
                  <option key={crs.id} value={crs.id}>
                    {crs.name} ({crs.shortName || "CRS"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Regulation Year */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Regulation year *
              </label>
              <input
                type="text"
                required
                value={formRegulationYear}
                onChange={(e) => {
                  const y = e.target.value;
                  setFormRegulationYear(y);
                  setFormTitle(handleAutoTitle(formCollegeId, formCourseId, y));
                }}
                placeholder="e.g. 2025"
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {/* Academic Session */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Academic session
              </label>
              <input
                type="text"
                value={formAcademicSession}
                onChange={(e) => setFormAcademicSession(e.target.value)}
                placeholder="e.g. 2025-2029"
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {/* Semester Scope */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Semester scope
              </label>
              <select
                value={formSemester}
                onChange={(e) => setFormSemester(e.target.value)}
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="all">All semesters (complete)</option>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
                <option value="5">Semester 5</option>
                <option value="6">Semester 6</option>
                <option value="7">Semester 7</option>
                <option value="8">Semester 8</option>
              </select>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
              Syllabus title *
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. MCA CBCS Syllabus 2025 MPC Autonomous College"
              disabled={modalBusy}
              className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 font-sans text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {/* File Upload (Required for Create, Optional for Edit) */}
          {!editingItem ? (
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Syllabus PDF document *
              </label>
              <input
                type="file"
                required
                accept=".pdf,application/pdf"
                onChange={(e) => setFormFile(e.target.files?.[0] || null)}
                disabled={modalBusy}
                className="w-full text-xs text-[#667085] file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:file:font-semibold file:bg-[#081C2C] file:text-white hover:file:bg-[#2563EB] file:cursor-pointer border border-[#D9DEE5] rounded-xl p-2 bg-[#F8FAFC]"
              />
              <p className="mt-1 text-[11px] text-[#667085]">
                Only official PDF files accepted (max 50MB). stored securely on Cloudflare R2 CDN.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Current PDF document
              </label>
              <div className="flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-3 text-xs">
                <span className="text-[#081C2C] truncate max-w-sm">{editingItem.fileUrl}</span>
                <a
                  href={editingItem.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline shrink-0"
                >
                  <span>Open file ↗</span>
                </a>
              </div>
            </div>
          )}

          {/* Digital Curriculum Article & Extracted Syllabus Units */}
          <div className="rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#081C2C] flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Digital curriculum article &amp; extracted units</span>
                </label>
                <p className="text-[11px] text-[#667085] mt-0.5">
                  Full unit-wise topics, marking scheme, and reference books (Markdown &amp; HTML supported). Saves directly to database!
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleInsertSyllabusTemplate}
                  disabled={modalBusy}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100 transition-colors cursor-pointer"
                  title="Generate structured CBCS curriculum outline template"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Insert CBCS template</span>
                </button>

                <div className="inline-flex rounded-lg border border-[#D9DEE5] bg-white p-0.5 text-[11px] shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setEditorTab("edit")}
                    className={cn(
                      "px-2.5 py-1 rounded transition-colors cursor-pointer flex items-center gap-1",
                      editorTab === "edit"
                        ? "bg-[#081C2C] text-white font-semibold"
                        : "text-[#667085] hover:text-[#081C2C]"
                    )}
                  >
                    <Code className="h-3 w-3" />
                    <span>Editor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab("preview")}
                    className={cn(
                      "px-2.5 py-1 rounded transition-colors cursor-pointer flex items-center gap-1",
                      editorTab === "preview"
                        ? "bg-[#081C2C] text-white font-semibold"
                        : "text-[#667085] hover:text-[#081C2C]"
                    )}
                  >
                    <Eye className="h-3 w-3" />
                    <span>Live preview</span>
                  </button>
                </div>
              </div>
            </div>

            {editorTab === "edit" ? (
              <div className="space-y-2">
                <textarea
                  rows={12}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={`# Course Title\n## Semester I\n### Core Paper 1: Title\n#### Unit - I: Heading\n- Detailed topics...\n- Key formulas and theorems...\n\n#### Prescribed Books\n1. Book Title - Author`}
                  disabled={modalBusy}
                  className="w-full rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none leading-relaxed resize-y min-h-[220px]"
                />
                <div className="flex flex-wrap items-center justify-between text-[11px] text-[#667085]">
                  <div className="flex items-center gap-2">
                    <span>Syntax: <code># H1</code> <code>## Semester</code> <code>### Paper</code> <code>#### Unit</code> <code>**bold**</code> <code>$math$</code></span>
                  </div>
                  <span>{formDescription.length} chars ({formDescription.trim() ? formDescription.trim().split(/\s+/).length : 0} words)</span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 max-h-[350px] overflow-y-auto scrollbar-thin">
                {formDescription.trim() ? (
                  <div
                    className="prose max-w-none text-xs text-[#081C2C]"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeQuestionArticleHtml(renderMathAndChemistry(parseCurriculumMarkdown(formDescription)))
                    }}
                  />
                ) : (
                  <div className="text-center py-8 text-xs text-[#94A3B8] ">
                    No curriculum text entered yet. Type in the Editor tab or click &quot;Insert CBCS Template&quot; above.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1 ">
                Moderation status
              </label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                disabled={modalBusy}
                className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="approved">Approved (published)</option>
                <option value="pending">Pending review</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {/* Visibility Switch */}
            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="formIsActiveCheckbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                disabled={modalBusy}
                className="h-4 w-4 rounded border-gray-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <label htmlFor="formIsActiveCheckbox" className="text-xs font-semibold text-[#081C2C] cursor-pointer">
                Publicly active in student catalog
              </label>
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={modalBusy}
              className="rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={modalBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors cursor-pointer disabled:opacity-50"
            >
              {modalBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editingItem ? "Update syllabus" : "Upload & publish"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* DANGEROUS ACTION: DELETE CONFIRMATION MODAL */}
      <DangerousActionModal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
        title="Delete syllabus document"
        description="Are you sure you want to permanently delete this official syllabus record? This will remove the document from student course catalogs."
        itemName={deletingItem?.title || "Syllabus record"}
        confirmationKeyword="DELETE"
        busy={deleteBusy}
      />
    </div>
  );
}
