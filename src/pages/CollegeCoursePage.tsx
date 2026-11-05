import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Download,
  FileText,
  FileUp,
  GraduationCap,
  Home,
  Layers,
  Loader2,
  Plus,
  Search,
  UploadCloud,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { downloadFileFromUrl } from "@/lib/downloadFile";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicCourseDetails } from "@/services/api";
import { getCourseSyllabi } from "@/services/syllabusService";
import { SyllabusUploadModal } from "@/components/SyllabusUploadModal";

export default function CollegeCoursePage() {
  const { collegeSlug = "", courseSlug = "" } = useParams<{
    collegeSlug: string;
    courseSlug: string;
  }>();
  const navigate = useNavigate();

  const detailsQuery = useQuery(
    () => getPublicCourseDetails({ collegeSlug, courseSlug }),
    [collegeSlug, courseSlug]
  );

  const data = detailsQuery.data;
  const college = data?.college;
  const course = data?.course;
  const degree = data?.degree;
  const stream = data?.stream;
  const semesters = data?.semesters ?? [];
  const totalPapers = data?.totalQuestionPapers ?? 0;
  const [isSyllabusModalOpen, setIsSyllabusModalOpen] = useState(false);
  const [downloadingSyllabus, setDownloadingSyllabus] = useState(false);
  const toast = useToast();

  const syllabiQuery = useQuery(
    () => (collegeSlug && courseSlug ? getCourseSyllabi(collegeSlug, courseSlug) : Promise.resolve([])),
    [collegeSlug, courseSlug]
  );
  const syllabi = syllabiQuery.data || [];
  const latestSyllabus = syllabi[0];

  const handleDownloadSyllabus = async () => {
    if (!latestSyllabus) return;
    setDownloadingSyllabus(true);
    toast("Starting syllabus download...", "info");
    try {
      const filename = `${course?.code || ""}_${course?.name || "Course"}_Syllabus_${latestSyllabus.regulationYear}_${college?.shortName || "College"}`.replace(/[^a-zA-Z0-9_-]/g, "_");
      await downloadFileFromUrl(latestSyllabus.fileUrl, filename);
      toast("Syllabus PDF downloaded successfully!", "success");
    } catch (err) {
      console.error("Failed to download syllabus:", err);
      toast("Could not download syllabus directly. Opening in browser...", "error");
    } finally {
      setDownloadingSyllabus(false);
    }
  };

  usePageMeta(
    course && college
      ? `${course.name.length > 28 ? course.code : course.name} Question Papers | ${college.name}`
      : "Course Question Papers | MPC Questions",
    course && college
      ? `Browse authentic ${course.name} (${course.code}) question papers by semester, subject, year, and exam type at ${college.name}.`
      : "Browse degree course papers.",
    undefined,
    { isLoading: detailsQuery.loading }
  );

  if (detailsQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (detailsQuery.error || !data || !college || !course) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Layers className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Course Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this course for {collegeSlug}. It may have been relocated or the link is incorrect.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.collegeCourses(collegeSlug)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Courses</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-10 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors">
                COLLEGES
              </Link>
              <span>/</span>
              <Link to={routes.college(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors uppercase">
                {college.shortName}
              </Link>
              <span>/</span>
              <Link to={routes.collegeCourses(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors">
                COURSES
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold uppercase">{course.code}</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate(routes.collegeCourses(college.slug || college.id))}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Return to Courses Directory"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>ALL COURSES</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-4">
                <span className="text-[#2563EB]">●</span>
                <span>{college.shortName}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">COURSE CURRICULUM</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {course.name}
              </h1>

              <p className="mt-2 text-base sm:text-lg font-bold text-[#2563EB]">
                {course.code} · {college.name}
              </p>

              {course.description && (
                <p className="mt-3 text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  {course.description}
                </p>
              )}

              {/* Academic Hierarchy Metadata Badges */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5 font-mono text-xs">
                {degree && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 text-[#081C2C] shadow-2xs">
                    <span className="text-[#667085]">Degree:</span>
                    <strong className="text-[#2563EB]">{degree.name}</strong>
                  </span>
                )}

                {stream && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 text-[#081C2C] shadow-2xs">
                    <span className="text-[#667085]">Category:</span>
                    <strong>{stream.name}</strong>
                  </span>
                )}

                {course.mode && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 text-[#081C2C] shadow-2xs">
                    <span className="text-[#667085]">Mode:</span>
                    <strong>{course.mode}</strong>
                  </span>
                )}

                <span className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 text-[#081C2C] shadow-2xs">
                  <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>{course.semesters} Semesters</span>
                </span>
              </div>
            </div>

            {/* Quick Upload CTA */}
            <div className="shrink-0 flex items-center gap-3">
              <Link
                to={`/upload?college=${college.slug || college.id}&course=${course.slug || course.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors"
              >
                <UploadCloud className="h-4 w-4 text-emerald-400" />
                <span>Upload {course.code} Paper</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Available Semesters Section */}
      <Container className="max-w-7xl py-10 sm:py-14">
        {/* Official Syllabus Callout Card */}
        {latestSyllabus ? (
          <div className="mb-10 rounded-2xl border border-blue-200 bg-linear-to-r from-blue-50/80 via-white to-blue-50/40 p-6 sm:p-8 shadow-paper">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-md bg-[#2563EB]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[#2563EB]">
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>OFFICIAL CURRICULUM • REGULATION {latestSyllabus.regulationYear}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081C2C]">
                  {course.name} Syllabus &amp; Subject Scheme
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5563] max-w-2xl leading-relaxed">
                  {latestSyllabus.title} · {latestSyllabus.fileSize || "Official Document"}
                </p>
              </div>

              <div className="shrink-0 flex flex-wrap items-center gap-3">
                <Link
                  to={routes.collegeCourseSyllabus(college.slug || college.id, course.slug || course.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>View Full Syllabus</span>
                </Link>
                <button
                  type="button"
                  onClick={handleDownloadSyllabus}
                  disabled={downloadingSyllabus}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer disabled:opacity-60"
                >
                  {downloadingSyllabus ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>{downloadingSyllabus ? "Downloading..." : "Download PDF"}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-10 rounded-2xl border border-dashed border-[#D9DEE5] bg-[#F7F7F4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white border border-[#D9DEE5] text-[#2563EB] shadow-2xs shrink-0">
                <FileUp className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#081C2C]">
                  Missing Syllabus for {course.code}?
                </h3>
                <p className="text-xs text-[#667085]">
                  Contribute the official {course.name} syllabus PDF for {college.shortName} students.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSyllabusModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              <span>Upload {course.code} Syllabus</span>
            </button>
          </div>
        )}

        <div className="mb-8 border-b border-[#D9DEE5] pb-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Available Semesters
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#667085]">
            Select a semester to view syllabus subjects and catalogued question papers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
          {semesters.map((sem, idx) => {
            const formattedIndex = String(idx + 1).padStart(2, "0");
            const semesterTarget = routes.collegeCourseSemester(
              college.slug || college.id,
              course.slug || course.id,
              sem.semesterNumber
            );

            return (
              <Link
                key={sem.semesterNumber}
                to={semesterTarget}
                aria-label={`Browse ${course.code} Semester ${sem.semesterNumber} examination papers`}
                className="group relative border-b border-[#D9DEE5] py-6 sm:py-7 transition-all hover:border-[#2563EB] cursor-pointer hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:rounded-xl px-2 -mx-2 block"
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Index + Semester Details */}
                  <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                    <span className="font-mono text-sm sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                      {formattedIndex}
                    </span>

                    <div className="min-w-0">
                      {/* Semester Title */}
                      <h3 className="font-mono text-lg sm:text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                        Semester {sem.semesterNumber}
                      </h3>

                      {/* Course Name Subtitle */}
                      <p className="text-sm sm:text-base text-[#4B5563] mt-0.5 font-medium leading-snug">
                        {course.name} ({course.code})
                      </p>

                      {/* Paper count and college badge */}
                      <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                        <span className="font-bold text-[#081C2C]">
                          {sem.paperCount > 0 ? `${sem.paperCount} Papers` : "Archive Seeded"}
                        </span>
                        {sem.years.length > 0 && (
                          <>
                            <span>·</span>
                            <span>
                              Years: <strong className="text-[#081C2C]">{sem.years.slice(0, 4).join(", ")}</strong>
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span className="text-[#667085] font-semibold">
                          {college.name || "MPC Autonomous College"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Arrow Navigation Indicator */}
                  <div
                    className="shrink-0 p-2 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </Container>

      {/* Syllabus Upload Modal */}
      <SyllabusUploadModal
        isOpen={isSyllabusModalOpen}
        onClose={() => setIsSyllabusModalOpen(false)}
        onSuccess={() => syllabiQuery.refetch()}
        initialCollegeSlug={college?.slug || collegeSlug}
        initialCourseSlug={course?.slug || courseSlug}
      />
    </Page>
  );
}
