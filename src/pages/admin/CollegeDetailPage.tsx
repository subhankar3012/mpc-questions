import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderTree,
  GitBranch,
  Globe,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { routes } from "@/config/routes";
import {
  archiveCourse,
  archiveSemester,
  associateDegreeToCollege,
  associateStreamToCollegeDegree,
  createCourse,
  createDegreeType,
  createSemester,
  createStream,
  deleteCourse,
  deleteSemester,
  getAdminCourseTypes,
  getAdminSubjectTypes,
  getCollegeAcademicHierarchy,
  getSemesterTemplates,
  removeDegreeFromCollege,
  removeStreamFromCollegeDegree,
  updateCollege,
  updateCourse,
  type AcademicTreeCourseNode,
  type AcademicTreeDegreeNode,
  type AcademicTreeSemesterNode,
  type AcademicTreeStreamNode,
  type CollegeAcademicTree,
  type SemesterTemplate,
} from "@/services/api";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

export default function CollegeDetailPage() {
  const { collegeId } = useParams<{ collegeId: string }>();
  const toast = useToast();

  const hierarchyQuery = useQuery(
    () => (collegeId ? getCollegeAcademicHierarchy(collegeId) : Promise.reject("No college ID")),
    [collegeId]
  );
  const templatesQuery = useQuery(getSemesterTemplates);
  const allDegreesQuery = useQuery(getAdminCourseTypes);
  const allStreamsQuery = useQuery(getAdminSubjectTypes);

  const tree: CollegeAcademicTree | null = hierarchyQuery.data ?? null;
  const templates: SemesterTemplate[] = templatesQuery.data ?? [];
  const allDegrees = allDegreesQuery.data ?? [];
  const allStreams = allStreamsQuery.data ?? [];

  // Expand / collapse states
  const [expandedDegrees, setExpandedDegrees] = useState<Record<string, boolean>>({});
  const [expandedStreams, setExpandedStreams] = useState<Record<string, boolean>>({});
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});
  const [expandedSemesters, setExpandedSemesters] = useState<Record<string, boolean>>({});

  // Modals state
  const [isEditCollegeOpen, setIsEditCollegeOpen] = useState(false);
  const [isAddDegreeOpen, setIsAddDegreeOpen] = useState(false);
  const [isAddStreamOpen, setIsAddStreamOpen] = useState(false);
  const [isAddCourseOpen, setIsAddCourseOpen] = useState(false);
  const [isAddSemesterOpen, setIsAddSemesterOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AcademicTreeCourseNode | null>(null);

  // Deletion / dissociation modal state
  const [deletingItem, setDeletingItem] = useState<{
    type: "course" | "semester" | "degree" | "stream";
    id: string;
    name: string;
    courseId?: string;
    degreeId?: string;
  } | null>(null);

  const [busy, setBusy] = useState(false);

  // Form states: College Edit
  const [colName, setColName] = useState("");
  const [colShort, setColShort] = useState("");
  const [colCity, setColCity] = useState("");
  const [colDistrict, setColDistrict] = useState("");
  const [colState, setColState] = useState("Odisha");
  const [colWebsite, setColWebsite] = useState("");
  const [colLocation, setColLocation] = useState("");

  // Form states: Degree Create / Associate
  const [degMode, setDegMode] = useState<"existing" | "new">("existing");
  const [selectedExistingDegId, setSelectedExistingDegId] = useState("");
  const [degName, setDegName] = useState("");
  const [degDesc, setDegDesc] = useState("");

  // Form states: Stream Create / Associate
  const [streamMode, setStreamMode] = useState<"existing" | "new">("existing");
  const [selectedExistingStreamId, setSelectedExistingStreamId] = useState("");
  const [streamName, setStreamName] = useState("");
  const [streamCourseTypeId, setStreamCourseTypeId] = useState("");

  // Form states: Course Create / Edit
  const [courseName, setCourseName] = useState("");
  const [courseShort, setCourseShort] = useState("");
  const [courseSlug, setCourseSlug] = useState("");
  const [courseDegreeId, setCourseDegreeId] = useState("");
  const [courseStreamId, setCourseStreamId] = useState("");
  const [courseTemplateCode, setCourseTemplateCode] = useState("ug_standard");
  const [courseDuration, setCourseDuration] = useState(8);
  const [courseMode, setCourseMode] = useState("Regular");
  const [courseDesc, setCourseDesc] = useState("");
  const [courseIsActive, setCourseIsActive] = useState(true);

  // Form states: Semester Create
  const [semCourseId, setSemCourseId] = useState("");
  const [semNumber, setSemNumber] = useState(1);
  const [semName, setSemName] = useState("");

  // Initialize expand states once hierarchy loads
  const toggleDegree = (degId: string) => {
    setExpandedDegrees((prev) => ({ ...prev, [degId]: prev[degId] === undefined ? false : !prev[degId] }));
  };
  const toggleStream = (streamId: string) => {
    setExpandedStreams((prev) => ({ ...prev, [streamId]: prev[streamId] === undefined ? false : !prev[streamId] }));
  };
  const toggleCourse = (courseId: string) => {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }));
  };
  const toggleSemester = (semId: string) => {
    setExpandedSemesters((prev) => ({ ...prev, [semId]: !prev[semId] }));
  };

  // Handlers for College Edit
  const openEditCollege = () => {
    if (!tree) return;
    setColName(tree.college.name);
    setColShort(tree.college.shortName);
    setColCity(tree.college.city || "");
    setColDistrict(tree.college.district || "");
    setColState(tree.college.state || "Odisha");
    setColWebsite(tree.college.website || "");
    setColLocation(tree.college.location || "");
    setIsEditCollegeOpen(true);
  };

  const handleSaveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tree) return;
    setBusy(true);
    try {
      await updateCollege(tree.college.id, {
        name: colName.trim(),
        shortName: colShort.trim(),
        city: colCity.trim() || undefined,
        district: colDistrict.trim() || undefined,
        state: colState.trim() || undefined,
        website: colWebsite.trim() || undefined,
        location: colLocation.trim() || undefined,
      });
      await logAdminAction({
        action: "COLLEGE_UPDATE",
        targetType: "colleges",
        targetId: tree.college.id,
        metadata: { name: colName.trim() },
      });
      toast("College updated successfully", "success");
      setIsEditCollegeOpen(false);
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to update college", "error");
    } finally {
      setBusy(false);
    }
  };

  // Handlers for Degree Create / Associate
  const openAddDegree = () => {
    setDegName("");
    setDegDesc("");
    const existingActiveDegIds = new Set((tree?.degrees || []).map((d) => d.id));
    const available = allDegrees.filter((d) => !existingActiveDegIds.has(d.id));
    if (available.length > 0) {
      setDegMode("existing");
      setSelectedExistingDegId(available[0].id);
    } else {
      setDegMode("new");
      setSelectedExistingDegId("");
    }
    setIsAddDegreeOpen(true);
  };

  const handleSaveDegree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeId) return;
    setBusy(true);
    try {
      if (degMode === "existing") {
        if (!selectedExistingDegId) {
          toast("Please select a degree category", "error");
          return;
        }
        await associateDegreeToCollege(collegeId, selectedExistingDegId);
        const degObj = allDegrees.find((d) => d.id === selectedExistingDegId);
        await logAdminAction({
          action: "DEGREE_TYPE_ASSOCIATE",
          targetType: "course_types",
          metadata: { collegeId, courseTypeId: selectedExistingDegId, name: degObj?.name },
        });
        toast(`Degree category "${degObj?.name || "Degree"}" added to college`, "success");
      } else {
        if (!degName.trim()) {
          toast("Please enter degree category name", "error");
          return;
        }
        const created = await createDegreeType({
          collegeId,
          name: degName.trim(),
          description: degDesc.trim() || undefined,
        });
        await logAdminAction({
          action: "DEGREE_TYPE_CREATE",
          targetType: "course_types",
          metadata: { collegeId, name: degName.trim(), id: created.id },
        });
        toast(`Degree category "${degName}" created and added`, "success");
      }
      setIsAddDegreeOpen(false);
      hierarchyQuery.retry();
      allDegreesQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to add degree category", "error");
    } finally {
      setBusy(false);
    }
  };

  // Handlers for Stream Create / Associate
  const openAddStream = (presetDegreeId?: string) => {
    const targetDegId = presetDegreeId || (tree?.degrees[0]?.id || allDegrees[0]?.id || "");
    setStreamCourseTypeId(targetDegId);
    setStreamName("");

    const targetDegNode = tree?.degrees.find((d) => d.id === targetDegId);
    const existingStreamIds = new Set((targetDegNode?.streams || []).map((s) => s.id));
    const available = allStreams.filter((s) => !existingStreamIds.has(s.id));

    if (available.length > 0) {
      setStreamMode("existing");
      setSelectedExistingStreamId(available[0].id);
    } else {
      setStreamMode("new");
      setSelectedExistingStreamId("");
    }
    setIsAddStreamOpen(true);
  };

  const handleSaveStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeId) return;
    if (!streamCourseTypeId) {
      toast("Please select a parent degree category", "error");
      return;
    }
    setBusy(true);
    try {
      if (streamMode === "existing") {
        if (!selectedExistingStreamId) {
          toast("Please select a stream / group", "error");
          return;
        }
        await associateStreamToCollegeDegree(collegeId, streamCourseTypeId, selectedExistingStreamId);
        const streamObj = allStreams.find((s) => s.id === selectedExistingStreamId);
        await logAdminAction({
          action: "STREAM_ASSOCIATE",
          targetType: "subject_types",
          metadata: { collegeId, courseTypeId: streamCourseTypeId, subjectTypeId: selectedExistingStreamId, name: streamObj?.name },
        });
        toast(`Stream "${streamObj?.name || "Stream"}" added to degree`, "success");
      } else {
        if (!streamName.trim()) {
          toast("Please enter stream name", "error");
          return;
        }
        const created = await createStream({
          collegeId,
          courseTypeId: streamCourseTypeId,
          name: streamName.trim(),
        });
        await logAdminAction({
          action: "STREAM_CREATE",
          targetType: "subject_types",
          metadata: { collegeId, name: streamName.trim(), courseTypeId: streamCourseTypeId, id: created.id },
        });
        toast(`Stream "${streamName}" created and added`, "success");
      }
      setIsAddStreamOpen(false);
      hierarchyQuery.retry();
      allStreamsQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to add stream", "error");
    } finally {
      setBusy(false);
    }
  };

  // Handlers for Course Create
  const openAddCourse = (presetDegreeId?: string, presetStreamId?: string) => {
    setEditingCourse(null);
    setCourseName("");
    setCourseShort("");
    setCourseSlug("");
    const targetDegId = presetDegreeId || (tree?.degrees[0]?.id || allDegrees[0]?.id || "");
    setCourseDegreeId(targetDegId);

    const targetDegNode = tree?.degrees.find((d) => d.id === targetDegId);
    const availableStreams = targetDegNode?.streams || [];
    const targetStreamId = presetStreamId || (availableStreams[0]?.id || allStreams[0]?.id || "");
    setCourseStreamId(targetStreamId);

    setCourseTemplateCode("ug_standard");
    setCourseDuration(8);
    setCourseMode("Regular");
    setCourseDesc("");
    setCourseIsActive(true);
    setIsAddCourseOpen(true);
  };

  const handleCourseDegreeChange = (newDegId: string) => {
    setCourseDegreeId(newDegId);
    const targetDegNode = tree?.degrees.find((d) => d.id === newDegId);
    const availableStreams = targetDegNode?.streams || [];
    if (availableStreams.length > 0) {
      setCourseStreamId(availableStreams[0].id);
    } else if (allStreams.length > 0) {
      setCourseStreamId(allStreams[0].id);
    }
  };

  const openEditCourse = (c: AcademicTreeCourseNode, degreeId: string, streamId: string) => {
    setEditingCourse(c);
    setCourseName(c.name);
    setCourseShort(c.shortName);
    setCourseSlug(c.slug);
    setCourseDegreeId(degreeId);
    setCourseStreamId(streamId);
    setCourseTemplateCode(c.semesterTemplateCode || "ug_standard");
    setCourseDuration(c.durationSemesters);
    setCourseMode(c.mode || "Regular");
    setCourseDesc("");
    setCourseIsActive(c.isActive);
    setIsAddCourseOpen(true);
  };

  const handleTemplateChange = (tmplCode: string) => {
    setCourseTemplateCode(tmplCode);
    const matched = templates.find((t) => t.code === tmplCode);
    if (matched) {
      setCourseDuration(matched.semesterCount);
    }
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeId) return;
    if (!courseName.trim() || !courseShort.trim()) {
      toast("Please provide course title and short code", "error");
      return;
    }

    setBusy(true);
    try {
      if (editingCourse) {
        await updateCourse(editingCourse.id, {
          name: courseName.trim(),
          shortName: courseShort.trim(),
          slug: courseSlug.trim() || undefined,
          courseTypeId: courseDegreeId || undefined,
          subjectTypeId: courseStreamId || undefined,
          mode: courseMode,
          description: courseDesc.trim() || undefined,
          isActive: courseIsActive,
        });
        await logAdminAction({
          action: "COURSE_UPDATE",
          targetType: "courses",
          targetId: editingCourse.id,
          metadata: { name: courseName.trim(), shortName: courseShort.trim(), collegeId },
        });
        toast("Course updated successfully", "success");
      } else {
        await createCourse({
          collegeId,
          courseTypeId: courseDegreeId || undefined,
          subjectTypeId: courseStreamId || undefined,
          name: courseName.trim(),
          shortName: courseShort.trim(),
          slug: courseSlug.trim() || undefined,
          mode: courseMode,
          durationSemesters: Number(courseDuration),
          semesterTemplateCode: courseTemplateCode,
          description: courseDesc.trim() || undefined,
          isActive: courseIsActive,
        });
        await logAdminAction({
          action: "COURSE_CREATE",
          targetType: "courses",
          metadata: { name: courseName.trim(), shortName: courseShort.trim(), collegeId },
        });
        toast("Course and independent semesters created from blueprint", "success");
      }
      setIsAddCourseOpen(false);
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to save course", "error");
    } finally {
      setBusy(false);
    }
  };

  // Handlers for Semester Create
  const openAddSemester = (targetCourseId: string, currentSemCount: number) => {
    setSemCourseId(targetCourseId);
    setSemNumber(currentSemCount + 1);
    setSemName(`Semester ${currentSemCount + 1}`);
    setIsAddSemesterOpen(true);
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semCourseId) return;
    setBusy(true);
    try {
      await createSemester({
        courseId: semCourseId,
        semesterNumber: semNumber,
        name: semName.trim() || `Semester ${semNumber}`,
      });
      await logAdminAction({
        action: "SEMESTER_CREATE",
        targetType: "semesters",
        metadata: { courseId: semCourseId, semesterNumber: semNumber },
      });
      toast(`Semester ${semNumber} added to course`, "success");
      setIsAddSemesterOpen(false);
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to add semester", "error");
    } finally {
      setBusy(false);
    }
  };

  // Handlers for Archival & Deletion
  const handleToggleCourseActive = async (courseId: string, currentActive: boolean) => {
    setBusy(true);
    try {
      await archiveCourse(courseId, currentActive);
      toast(currentActive ? "Course archived" : "Course restored", "info");
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to update course status", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSemesterArchive = async (semesterId: string, currentArchived: boolean) => {
    setBusy(true);
    try {
      await archiveSemester(semesterId, !currentArchived);
      toast(currentArchived ? "Semester unarchived" : "Semester archived", "info");
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Failed to update semester archival status", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem || !collegeId) return;
    setBusy(true);
    try {
      if (deletingItem.type === "course") {
        await deleteCourse(deletingItem.id);
        toast(`Course ${deletingItem.name} removed`, "info");
      } else if (deletingItem.type === "semester") {
        await deleteSemester(deletingItem.id);
        toast(`Semester ${deletingItem.name} removed`, "info");
      } else if (deletingItem.type === "degree") {
        await removeDegreeFromCollege(collegeId, deletingItem.id);
        toast(`Degree category "${deletingItem.name}" removed from college`, "info");
      } else if (deletingItem.type === "stream") {
        await removeStreamFromCollegeDegree(collegeId, deletingItem.degreeId!, deletingItem.id);
        toast(`Stream "${deletingItem.name}" removed from degree`, "info");
      }
      setDeletingItem(null);
      hierarchyQuery.retry();
    } catch (err: any) {
      toast(err.message || "Cannot delete item with dependent records", "error");
    } finally {
      setBusy(false);
    }
  };

  if (hierarchyQuery.loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (hierarchyQuery.error || !tree) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/50 p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
        <h3 className="mt-2 text-sm font-bold text-red-900">Failed to load academic structure</h3>
        <p className="mt-1 text-xs text-red-700">
          {(hierarchyQuery.error as any)?.message || "College could not be found."}
        </p>
        <Link
          to={routes.admin.colleges()}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] border border-[#D9DEE5] hover:bg-[#F1F3F5] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Colleges</span>
        </Link>
      </div>
    );
  }

  const college = tree.college;

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-[#667085]">
        <Link to={routes.admin.colleges()} className="hover:text-[#2563EB] transition-colors flex items-center gap-1">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Colleges</span>
        </Link>
        <ChevronRight className="h-3 w-3 text-[#98A2B3]" />
        <span className="font-semibold text-[#081C2C] truncate">{college.name}</span>
      </div>

      {/* College Header Banner */}
      <div className="rounded-xl border border-[#D9DEE5] bg-white p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
              {college.shortName}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#081C2C]">{college.name}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                college.isActive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {college.isActive ? "Active Institution" : "Disabled / Inactive"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#667085]">
            {(college.city || college.district || college.location) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#98A2B3]" />
                <span>{[college.city, college.district, college.state].filter(Boolean).join(", ") || college.location}</span>
              </span>
            )}
            {college.website && (
              <a
                href={college.website.startsWith("http") ? college.website : `https://${college.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{college.website.replace(/^https?:\/\//, "")}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <span className="font-mono text-[11px] text-[#98A2B3]">
              slug: /{college.slug}
            </span>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAddCourse()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors shadow-2xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Course</span>
          </button>
          <button
            type="button"
            onClick={openEditCollege}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
          >
            <Pencil className="h-3.5 w-3.5 text-[#667085]" />
            <span>Edit College</span>
          </button>
          <button
            type="button"
            onClick={() => hierarchyQuery.retry()}
            title="Reload structure"
            className="inline-flex items-center justify-center rounded-lg border border-[#D9DEE5] bg-white p-2 text-xs font-semibold text-[#667085] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Academic Structure Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Degree Types</span>
            <Layers className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{tree.summary.totalDegrees}</div>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">Configured degrees</p>
        </div>

        <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Streams</span>
            <GitBranch className="h-4 w-4 text-[#7C3AED]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{tree.summary.totalStreams}</div>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">Active groups</p>
        </div>

        <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Courses</span>
            <BookOpen className="h-4 w-4 text-[#0284C7]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{tree.summary.totalCourses}</div>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">Programmes offered</p>
        </div>

        <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Semesters</span>
            <Calendar className="h-4 w-4 text-[#EA580C]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{tree.summary.totalSemesters}</div>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">Active semesters</p>
        </div>

        <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Question Papers</span>
            <FileText className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#081C2C]">{tree.summary.totalQuestionPapers}</div>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">Archived papers</p>
        </div>
      </div>

      {/* Main Hierarchy Tree Section */}
      <div className="rounded-xl border border-[#D9DEE5] bg-white shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#D9DEE5] bg-[#F8FAFC]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#081C2C] flex items-center gap-2">
              <FolderTree className="h-4 w-4 text-[#2563EB]" />
              <span>Academic Structure Tree</span>
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Degree &rarr; Stream / Category &rarr; Course &rarr; Semester &rarr; Question Papers
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openAddDegree}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Degree</span>
            </button>
            <button
              type="button"
              onClick={() => openAddStream()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Stream</span>
            </button>
          </div>
        </div>

        {/* Tree Content */}
        <div className="divide-y divide-[#E2E8F0]">
          {tree.degrees.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              No degrees or courses configured for this college yet. Click &quot;Add Course&quot; to begin.
            </div>
          ) : (
            tree.degrees.map((degree) => {
              const isDegExpanded = expandedDegrees[degree.id] !== false; // default open
              const degreeCourseCount = degree.streams.reduce((acc, s) => acc + s.courses.length, 0);
              const degreeQpCount = degree.streams.reduce(
                (acc, s) => acc + s.courses.reduce((cAcc, c) => cAcc + c.questionPapersCount, 0),
                0
              );

              return (
                <div key={degree.id} className="bg-white">
                  {/* LEVEL 1: Degree Category Header */}
                  <div className="flex items-center justify-between p-4 sm:px-5 hover:bg-[#F8FAFC] transition-colors border-l-4 border-l-[#2563EB]">
                    <div
                      className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0"
                      onClick={() => toggleDegree(degree.id)}
                    >
                      <button type="button" className="text-[#64748B] hover:text-[#081C2C]">
                        {isDegExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                      <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-[#2563EB]" />
                        <span className="font-bold text-sm text-[#081C2C]">{degree.name}</span>
                        <span className="text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded">
                          {degreeCourseCount} Courses
                        </span>
                        {degreeQpCount > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                            {degreeQpCount} Papers
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddStream(degree.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-purple-50 border border-purple-200 px-2.5 py-1 text-[11px] font-semibold text-[#7C3AED] hover:bg-purple-100 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add Stream</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddCourse(degree.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add Course</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingItem({
                            type: "degree",
                            id: degree.id,
                            name: degree.name,
                          });
                        }}
                        title="Remove degree category from college"
                        className="p-1 rounded text-[#98A2B3] hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* LEVEL 2: Streams under this Degree */}
                  {isDegExpanded && (
                    <div className="pl-6 sm:pl-10 pr-4 sm:pr-5 pb-3 space-y-3 bg-[#FBFBFB]">
                      {degree.streams.length === 0 ? (
                        <div className="py-3 text-xs text-[#98A2B3] italic pl-2">
                          No streams or courses active in {degree.name}.
                        </div>
                      ) : (
                        degree.streams.map((stream) => {
                          const streamKey = `${degree.id}-${stream.id}`;
                          const isStreamExpanded = expandedStreams[streamKey] !== false; // default open
                          const streamQpCount = stream.courses.reduce(
                            (acc, c) => acc + c.questionPapersCount,
                            0
                          );

                          return (
                            <div
                              key={streamKey}
                              className="rounded-lg border border-[#E2E8F0] bg-white shadow-2xs overflow-hidden"
                            >
                              {/* Stream Header */}
                              <div
                                className="flex items-center justify-between p-3 sm:px-4 bg-[#F8FAFC] border-b border-[#E2E8F0] cursor-pointer select-none hover:bg-[#F1F5F9] transition-colors"
                                onClick={() => toggleStream(streamKey)}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button type="button" className="text-[#64748B]">
                                    {isStreamExpanded ? (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <GitBranch className="h-3.5 w-3.5 text-[#7C3AED]" />
                                  <span className="text-xs font-bold text-[#081C2C] truncate">
                                    {stream.name}
                                  </span>
                                  <span className="text-[10px] font-semibold text-[#64748B] bg-white border border-[#CBD5E1] px-1.5 py-0.5 rounded">
                                    {stream.courses.length} Courses
                                  </span>
                                  {streamQpCount > 0 && (
                                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                      {streamQpCount} Papers
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openAddCourse(degree.id, stream.id);
                                    }}
                                    className="inline-flex items-center gap-1 rounded bg-white border border-[#CBD5E1] px-2 py-0.5 text-[10px] font-semibold text-[#081C2C] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                                  >
                                    <Plus className="h-2.5 w-2.5 text-[#2563EB]" />
                                    <span>Add Course</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeletingItem({
                                        type: "stream",
                                        id: stream.id,
                                        name: stream.name,
                                        degreeId: degree.id,
                                      });
                                    }}
                                    title="Remove stream from degree"
                                    className="p-1 rounded text-[#98A2B3] hover:text-red-600 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              {/* LEVEL 3: Courses under this Stream */}
                              {isStreamExpanded && (
                                <div className="divide-y divide-[#F1F5F9] p-1">
                                  {stream.courses.length === 0 ? (
                                    <div className="p-3 text-xs text-[#98A2B3] italic">
                                      No courses under this stream yet.
                                    </div>
                                  ) : (
                                    stream.courses.map((course) => {
                                      const isCourseExpanded = Boolean(expandedCourses[course.id]);

                                      return (
                                        <div key={course.id} className="p-2.5 sm:px-3 hover:bg-[#F8FAFC]/80 transition-colors rounded">
                                          {/* Course Summary Row */}
                                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <div
                                              className="flex items-center gap-2.5 min-w-0 cursor-pointer select-none"
                                              onClick={() => toggleCourse(course.id)}
                                            >
                                              <button type="button" className="text-[#64748B] hover:text-[#081C2C]">
                                                {isCourseExpanded ? (
                                                  <ChevronDown className="h-3.5 w-3.5 text-[#2563EB]" />
                                                ) : (
                                                  <ChevronRight className="h-3.5 w-3.5" />
                                                )}
                                              </button>
                                              <span className="font-mono text-xs font-bold text-[#081C2C] bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 rounded">
                                                {course.shortName}
                                              </span>
                                              <span className="text-xs font-semibold text-[#081C2C] truncate">
                                                {course.name}
                                              </span>
                                              <span className="text-[10px] text-[#64748B] bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                                                {course.mode || "Regular"}
                                              </span>
                                              <span className="text-[10px] text-[#64748B] bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                                                {course.semesters.length} Sems
                                              </span>
                                              {course.questionPapersCount > 0 ? (
                                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                                  {course.questionPapersCount} Papers
                                                </span>
                                              ) : (
                                                <span className="text-[10px] text-[#98A2B3]">
                                                  0 Papers
                                                </span>
                                              )}
                                              {!course.isActive && (
                                                <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                                  Archived
                                                </span>
                                              )}
                                            </div>

                                            {/* Course Context Actions */}
                                            <div className="flex items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() => openAddSemester(course.id, course.semesters.length)}
                                                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold text-[#081C2C] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                                              >
                                                <Plus className="h-3 w-3 text-[#2563EB]" />
                                                <span>Add Sem</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => openEditCourse(course, degree.id, stream.id)}
                                                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold text-[#081C2C] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                                              >
                                                <Pencil className="h-3 w-3 text-[#64748B]" />
                                                <span>Edit</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleToggleCourseActive(course.id, course.isActive)}
                                                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                                              >
                                                <Archive className="h-3 w-3" />
                                                <span>{course.isActive ? "Archive" : "Restore"}</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setDeletingItem({
                                                    type: "course",
                                                    id: course.id,
                                                    name: course.name,
                                                  })
                                                }
                                                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50/50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                                              >
                                                <Trash2 className="h-3 w-3 text-red-600" />
                                              </button>
                                            </div>
                                          </div>

                                          {/* LEVEL 4: Semesters under this Course */}
                                          {isCourseExpanded && (
                                            <div className="mt-3 pl-6 sm:pl-8 pr-2 space-y-2 border-t border-[#F1F5F9] pt-2">
                                              <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                                                Independent Semesters ({course.semesters.length})
                                              </div>
                                              {course.semesters.length === 0 ? (
                                                <p className="text-xs text-[#98A2B3] italic">
                                                  No semesters found. Click &quot;Add Sem&quot; to create one.
                                                </p>
                                              ) : (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                  {course.semesters.map((sem) => {
                                                    const isSemExpanded = Boolean(expandedSemesters[sem.id]);

                                                    return (
                                                      <div
                                                        key={sem.id}
                                                        className={`rounded-lg border p-2.5 transition-colors ${
                                                          sem.isArchived
                                                            ? "bg-amber-50/30 border-amber-200"
                                                            : "bg-white border-[#E2E8F0]"
                                                        }`}
                                                      >
                                                        <div className="flex items-center justify-between gap-2">
                                                          <div
                                                            className="flex items-center gap-2 cursor-pointer select-none min-w-0"
                                                            onClick={() => toggleSemester(sem.id)}
                                                          >
                                                            <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                                            <span className="text-xs font-bold text-[#081C2C]">
                                                              {sem.name}
                                                            </span>
                                                            {sem.questionPapersCount > 0 ? (
                                                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                                                {sem.questionPapersCount} QPs
                                                              </span>
                                                            ) : (
                                                              <span className="text-[10px] text-[#98A2B3]">
                                                                0 QPs
                                                              </span>
                                                            )}
                                                            {sem.isArchived && (
                                                              <span className="text-[9px] font-semibold text-amber-800 bg-amber-100 px-1 py-0.2 rounded">
                                                                Archived
                                                              </span>
                                                            )}
                                                          </div>

                                                          <div className="flex items-center gap-1 shrink-0">
                                                            {sem.questionPapersCount > 0 && (
                                                              <button
                                                                type="button"
                                                                onClick={() => toggleSemester(sem.id)}
                                                                className="text-[10px] text-[#2563EB] hover:underline px-1"
                                                              >
                                                                {isSemExpanded ? "Hide" : "View"}
                                                              </button>
                                                            )}
                                                            <button
                                                              type="button"
                                                              onClick={() => handleToggleSemesterArchive(sem.id, sem.isArchived)}
                                                              title={sem.isArchived ? "Unarchive semester" : "Archive semester"}
                                                              className="text-[#64748B] hover:text-[#081C2C] p-1 rounded"
                                                            >
                                                              <Archive className="h-3 w-3" />
                                                            </button>
                                                            <button
                                                              type="button"
                                                              onClick={() =>
                                                                setDeletingItem({
                                                                  type: "semester",
                                                                  id: sem.id,
                                                                  name: sem.name,
                                                                  courseId: course.id,
                                                                })
                                                              }
                                                              title="Delete semester"
                                                              className="text-red-600 hover:text-red-700 p-1 rounded"
                                                            >
                                                              <Trash2 className="h-3 w-3" />
                                                            </button>
                                                          </div>
                                                        </div>

                                                        {/* LEVEL 5: Question Papers in this Semester */}
                                                        {isSemExpanded && sem.questionPapers.length > 0 && (
                                                          <div className="mt-2 pt-2 border-t border-[#F1F5F9] space-y-1.5">
                                                            {sem.questionPapers.map((qp) => (
                                                              <div
                                                                key={qp.id}
                                                                className="flex items-center justify-between gap-2 p-1.5 rounded bg-[#F8FAFC] text-[11px]"
                                                              >
                                                                <div className="min-w-0">
                                                                  <span className="font-semibold text-[#081C2C] truncate block">
                                                                    {qp.title || qp.paperName}
                                                                  </span>
                                                                  <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
                                                                    <span>Year {qp.year}</span>
                                                                    <span>&bull;</span>
                                                                    <span>{qp.examType}</span>
                                                                    {qp.paperCode && (
                                                                      <>
                                                                        <span>&bull;</span>
                                                                        <span className="font-mono">{qp.paperCode}</span>
                                                                      </>
                                                                    )}
                                                                  </div>
                                                                </div>
                                                                <Link
                                                                  to={routes.question(qp.id)}
                                                                  target="_blank"
                                                                  className="text-[#2563EB] hover:underline shrink-0 text-[10px] inline-flex items-center gap-0.5"
                                                                >
                                                                  <span>View</span>
                                                                  <ExternalLink className="h-2.5 w-2.5" />
                                                                </Link>
                                                              </div>
                                                            ))}
                                                          </div>
                                                        )}
                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Edit College Modal */}
      <Modal
        open={isEditCollegeOpen}
        onClose={() => setIsEditCollegeOpen(false)}
        title={`Edit College: ${college.name}`}
        description="Update institutional information, website, and campus location."
      >
        <form onSubmit={handleSaveCollege} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                College Name *
              </label>
              <input
                type="text"
                required
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Short Code *
              </label>
              <input
                type="text"
                required
                value={colShort}
                onChange={(e) => setColShort(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                City
              </label>
              <input
                type="text"
                value={colCity}
                onChange={(e) => setColCity(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                District
              </label>
              <input
                type="text"
                value={colDistrict}
                onChange={(e) => setColDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                State
              </label>
              <input
                type="text"
                value={colState}
                onChange={(e) => setColState(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Official Website
            </label>
            <input
              type="text"
              value={colWebsite}
              onChange={(e) => setColWebsite(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Campus Address / Location
            </label>
            <input
              type="text"
              value={colLocation}
              onChange={(e) => setColLocation(e.target.value)}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsEditCollegeOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Degree Modal */}
      <Modal
        open={isAddDegreeOpen}
        onClose={() => setIsAddDegreeOpen(false)}
        title="Add Degree Category"
        description={`Enable or create an academic degree category (e.g. UG, PG, Diploma) for ${college.name}.`}
      >
        <form onSubmit={handleSaveDegree} className="space-y-4 pt-2">
          {/* Mode Switcher */}
          <div className="flex rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setDegMode("existing")}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                degMode === "existing"
                  ? "bg-white text-[#081C2C] shadow-2xs"
                  : "text-[#64748B] hover:text-[#081C2C]"
              }`}
            >
              Select Existing Degree
            </button>
            <button
              type="button"
              onClick={() => setDegMode("new")}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                degMode === "new"
                  ? "bg-white text-[#081C2C] shadow-2xs"
                  : "text-[#64748B] hover:text-[#081C2C]"
              }`}
            >
              Create New Degree
            </button>
          </div>

          {degMode === "existing" ? (
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Select Canonical Degree Category *
              </label>
              <select
                value={selectedExistingDegId}
                onChange={(e) => setSelectedExistingDegId(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              >
                {allDegrees.map((d) => {
                  const alreadyActive = tree?.degrees.some((td) => td.id === d.id);
                  return (
                    <option key={d.id} value={d.id}>
                      {d.name} {alreadyActive ? "(Already Enabled)" : ""}
                    </option>
                  );
                })}
              </select>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Associates an existing standard category with this college without creating duplicate records.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Degree Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={degName}
                  onChange={(e) => setDegName(e.target.value)}
                  placeholder="e.g. Master of Philosophy (M.Phil)"
                  className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={degDesc}
                  onChange={(e) => setDegDesc(e.target.value)}
                  placeholder="Brief description..."
                  className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsAddDegreeOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving..." : degMode === "existing" ? "Enable Degree" : "Create Degree"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Stream Modal */}
      <Modal
        open={isAddStreamOpen}
        onClose={() => setIsAddStreamOpen(false)}
        title="Add Academic Stream / Group"
        description={`Define or enable an academic stream (e.g. Science, Arts, Commerce) within ${college.name}.`}
      >
        <form onSubmit={handleSaveStream} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Parent Degree Category *
            </label>
            <select
              required
              value={streamCourseTypeId}
              onChange={(e) => {
                const newDegId = e.target.value;
                setStreamCourseTypeId(newDegId);
                const targetDegNode = tree?.degrees.find((d) => d.id === newDegId);
                const existingStreamIds = new Set((targetDegNode?.streams || []).map((s) => s.id));
                const available = allStreams.filter((s) => !existingStreamIds.has(s.id));
                if (available.length > 0) {
                  setSelectedExistingStreamId(available[0].id);
                }
              }}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
            >
              {(tree?.degrees || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Switcher */}
          <div className="flex rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setStreamMode("existing")}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                streamMode === "existing"
                  ? "bg-white text-[#081C2C] shadow-2xs"
                  : "text-[#64748B] hover:text-[#081C2C]"
              }`}
            >
              Select Existing Stream
            </button>
            <button
              type="button"
              onClick={() => setStreamMode("new")}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                streamMode === "new"
                  ? "bg-white text-[#081C2C] shadow-2xs"
                  : "text-[#64748B] hover:text-[#081C2C]"
              }`}
            >
              Create New Stream
            </button>
          </div>

          {streamMode === "existing" ? (
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Select Canonical Academic Stream *
              </label>
              <select
                value={selectedExistingStreamId}
                onChange={(e) => setSelectedExistingStreamId(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              >
                {allStreams.map((s) => {
                  const targetDegNode = tree?.degrees.find((d) => d.id === streamCourseTypeId);
                  const alreadyInDeg = targetDegNode?.streams.some((ts) => ts.id === s.id);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} {alreadyInDeg ? "(Already Associated)" : ""}
                    </option>
                  );
                })}
              </select>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Enables this canonical academic stream under the selected degree for this college.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Stream / Group Name *
              </label>
              <input
                type="text"
                required
                value={streamName}
                onChange={(e) => setStreamName(e.target.value)}
                placeholder="e.g. Life Sciences, Vocational"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsAddStreamOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving..." : streamMode === "existing" ? "Enable Stream" : "Create Stream"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Course Modal */}
      <Modal
        open={isAddCourseOpen}
        onClose={() => setIsAddCourseOpen(false)}
        title={editingCourse ? `Edit Course: ${editingCourse.name}` : `Add Course to ${college.shortName}`}
        description={
          editingCourse
            ? "Update course metadata and classification."
            : "Creating a course will generate independent semester rows based on the chosen blueprint."
        }
      >
        <form onSubmit={handleSaveCourse} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course / Programme Name *
              </label>
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="e.g. Master of Computer Applications"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Short Code *
              </label>
              <input
                type="text"
                required
                value={courseShort}
                onChange={(e) => setCourseShort(e.target.value.toUpperCase())}
                placeholder="e.g. MCA"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Degree Category *
              </label>
              <select
                required
                value={courseDegreeId}
                onChange={(e) => handleCourseDegreeChange(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              >
                {(tree?.degrees.length ? tree.degrees : allDegrees).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Academic Stream / Group *
              </label>
              <select
                required
                value={courseStreamId}
                onChange={(e) => setCourseStreamId(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              >
                {(() => {
                  const targetDeg = tree?.degrees.find((d) => d.id === courseDegreeId);
                  const streams = targetDeg?.streams || [];
                  if (streams.length > 0) {
                    return streams.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ));
                  }
                  return allStreams.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ));
                })()}
              </select>
            </div>
          </div>

          {!editingCourse && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
              <div className="text-xs font-bold text-[#081C2C] flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Semester Template Blueprint</span>
              </div>
              <p className="text-[11px] text-[#64748B] leading-relaxed">
                Blueprints automatically create independent semester rows for this course. Editing a blueprint later will never modify this course.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {templates.map((t) => (
                  <label
                    key={t.code}
                    className={`flex items-start gap-2 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                      courseTemplateCode === t.code
                        ? "bg-white border-[#2563EB] ring-1 ring-[#2563EB]"
                        : "bg-white/60 border-[#D9DEE5] hover:bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="semester-template"
                      value={t.code}
                      checked={courseTemplateCode === t.code}
                      onChange={() => handleTemplateChange(t.code)}
                      className="mt-0.5 text-[#2563EB]"
                    />
                    <div>
                      <div className="font-bold text-[#081C2C]">{t.name}</div>
                      <div className="text-[11px] text-[#64748B]">{t.semesterCount} Semesters</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Offering Mode
              </label>
              <select
                value={courseMode}
                onChange={(e) => setCourseMode(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
              >
                <option value="Regular">Regular</option>
                <option value="Self-Financing / PPP Mode">Self-Financing / PPP Mode</option>
                <option value="Distance">Distance</option>
                <option value="Honours">Honours</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Duration (Semesters)
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={courseDuration}
                disabled={!editingCourse && Boolean(courseTemplateCode)}
                onChange={(e) => setCourseDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] disabled:bg-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="course-is-active"
              checked={courseIsActive}
              onChange={(e) => setCourseIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#D9DEE5] text-[#2563EB]"
            />
            <label htmlFor="course-is-active" className="text-xs font-medium text-[#081C2C] cursor-pointer">
              Active in course catalogue
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsAddCourseOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {busy ? "Saving..." : editingCourse ? "Save Course" : "Create Course"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Semester Modal */}
      <Modal
        open={isAddSemesterOpen}
        onClose={() => setIsAddSemesterOpen(false)}
        title="Add Semester to Course"
        description="Append a new independent semester to this course."
      >
        <form onSubmit={handleSaveSemester} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Semester Number *
            </label>
            <input
              type="number"
              min="1"
              max="20"
              required
              value={semNumber}
              onChange={(e) => {
                const val = Number(e.target.value);
                setSemNumber(val);
                setSemName(`Semester ${val}`);
              }}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Semester Title *
            </label>
            <input
              type="text"
              required
              value={semName}
              onChange={(e) => setSemName(e.target.value)}
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsAddSemesterOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {busy ? "Adding..." : "Add Semester"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deletion / Archival / Removal Confirmation Modal */}
      <DangerousActionModal
        open={Boolean(deletingItem)}
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
        title={
          deletingItem?.type === "degree"
            ? "Remove Degree Category"
            : deletingItem?.type === "stream"
            ? "Remove Stream / Group"
            : `Delete ${deletingItem?.type === "course" ? "Course" : "Semester"}`
        }
        itemName={deletingItem?.name || ""}
        itemType={
          deletingItem?.type === "degree"
            ? "Degree Category"
            : deletingItem?.type === "stream"
            ? "Academic Stream"
            : deletingItem?.type === "course"
            ? "Course Programme"
            : "Semester Term"
        }
        description={
          deletingItem?.type === "degree" || deletingItem?.type === "stream"
            ? "If courses are assigned under this category, removal will be prevented. You must archive or reassign courses first."
            : "If semesters or question papers exist for this record, permanent deletion will be prevented to protect academic history. You can archive this item safely instead."
        }
        confirmationKeyword="DELETE"
        confirmButtonText="Permanently Remove"
        busy={busy}
      />
    </div>
  );
}
