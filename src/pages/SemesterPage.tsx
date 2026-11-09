import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  FileText,
  Home,
  Layers,
  UploadCloud,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicSemesterDetails } from "@/services/api";

export default function SemesterPage() {
  const {
    collegeSlug = "",
    courseSlug = "",
    semesterNumber: rawSem = "",
  } = useParams<{
    collegeSlug: string;
    courseSlug: string;
    semesterNumber: string;
  }>();

  const navigate = useNavigate();
  const semesterNum = Number(rawSem);

  const semesterQuery = useQuery(
    () =>
      getPublicSemesterDetails({
        collegeSlug,
        courseSlug,
        semesterNumber: semesterNum,
      }),
    [collegeSlug, courseSlug, semesterNum]
  );

  const data = semesterQuery.data;
  const college = data?.college;
  const course = data?.course;
  const semester = data?.semester;
  const papers = data?.papers ?? [];

  usePageMeta(
    course && college
      ? `${course.code} Semester ${semesterNum} Papers | ${college.name}`
      : "Semester Papers | MPC Questions",
    course && college
      ? `Browse subjects and previous-year examination papers for ${course.name} (${course.code}) Semester ${semesterNum} at ${college.name}.`
      : "Browse semester question papers.",
    undefined,
    { isLoading: semesterQuery.loading, isNoindex: !semesterQuery.loading && papers.length === 0 }
  );

  if (semesterQuery.loading) {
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

  if (semesterQuery.error || !data || !college || !course || !semester) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Calendar className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Semester Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find Semester {rawSem} for {courseSlug}. Please check the semester number or return to the course page.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.collegeCourse(collegeSlug, courseSlug)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Course</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  const courseTarget = routes.collegeCourse(college.slug || college.id, course.slug || course.id);

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] flex-wrap" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1 sm:gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors">
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </Link>
              <span>/</span>
              <Link to={routes.college(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors uppercase">
                {college.shortName}
              </Link>
              <span>/</span>
              <Link to={courseTarget} className="hover:text-[#2563EB] transition-colors uppercase">
                {course.code}
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">SEMESTER {semesterNum}</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(courseTarget);
                }
              }}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[36px]"
              title="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
                <span className="text-[#2563EB]">●</span>
                <span>{course.code}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">SEMESTER {semesterNum} CURRICULUM</span>
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {course.name} Semester {semesterNum}
              </h1>

              <p className="mt-1 sm:mt-2 text-sm sm:text-lg font-bold text-[#2563EB]">
                {college.name}
              </p>

              <p className="mt-2 sm:mt-3 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                Browse syllabus subjects and authentic previous-year question papers for {course.code} Semester {semesterNum}.
              </p>
            </div>

            {/* Quick Upload CTA */}
            <div className="shrink-0 flex items-center gap-3">
              <Link
                to={`/upload?college=${college.slug || college.id}&course=${course.slug || course.id}&semester=${semesterNum}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-4 sm:py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors min-h-[38px]"
              >
                <UploadCloud className="h-4 w-4 text-emerald-400" />
                <span>Upload Sem {semesterNum} Paper</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Papers / Subjects Section */}
      <Container className="max-w-7xl py-6 sm:py-14">
        <div className="mb-5 sm:mb-8 border-b border-[#D9DEE5] pb-3 sm:pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Subjects & Examination Papers ({papers.length})
          </h2>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
            Select a subject to view available examination years and question papers.
          </p>
        </div>

        {papers.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper space-y-3">
            <BookOpen className="mx-auto h-12 w-12 text-[#98A2B3]" />
            <h3 className="text-base font-bold text-[#081C2C]">
              No question papers catalogued yet for Semester {semesterNum}
            </h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              Have examination papers from this semester? Help other students by uploading your paper scan to the archive.
            </p>
            <div className="pt-2">
              <Link
                to={`/upload?college=${college.slug || college.id}&course=${course.slug || course.id}&semester=${semesterNum}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors"
              >
                Upload a Paper for Sem {semesterNum}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
            {papers.map((paper, idx) => {
              const formattedIndex = String(idx + 1).padStart(2, "0");
              const paperTarget = routes.collegeCourseSemesterPaper(
                college.slug || college.id,
                course.slug || course.id,
                semesterNum,
                paper.slug || paper.id
              );

              return (
                <Link
                  key={paper.id}
                  to={paperTarget}
                  aria-label={`Browse ${paper.name} (${paper.code || `Subject ${idx + 1}`}) question papers`}
                  className="group relative border-b border-[#D9DEE5] py-3.5 sm:py-7 transition-all hover:border-[#2563EB] cursor-pointer hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:rounded-xl px-2 -mx-2 block"
                >
                  <div className="flex items-start justify-between gap-3 sm:gap-4">
                    {/* Index + Subject Details */}
                    <div className="flex items-start gap-2.5 sm:gap-5 min-w-0">
                      {/* Monospace editorial numbering 01, 02... */}
                      <span className="font-mono text-xs sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                        {formattedIndex}
                      </span>

                      <div className="min-w-0">
                        {/* Optional Paper Code Badge */}
                        {paper.code && (
                          <div className="mb-1 sm:mb-1.5 flex items-center gap-2">
                            <span className="font-mono text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {paper.code}
                            </span>
                            {paper.shortTag && paper.shortTag !== paper.code && (
                              <span className="font-mono text-[10px] sm:text-[11px] text-[#667085]">
                                #{paper.shortTag}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Subject Question Paper Name - Primary Title */}
                        <h3 className="text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug">
                          {paper.name}
                        </h3>

                        {/* Metadata line */}
                        <div className="mt-1 sm:mt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                          <span className="font-bold text-[#081C2C]">
                            {paper.questionPaperCount} {paper.questionPaperCount === 1 ? "Paper" : "Papers"}
                          </span>
                          {paper.years.length > 0 && (
                            <>
                              <span>·</span>
                              <span>
                                Years: <strong className="text-[#081C2C]">{paper.years.join(", ")}</strong>
                              </span>
                            </>
                          )}
                          {paper.examTypes.length > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-[#2563EB] font-medium">{paper.examTypes.join(" / ")}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="text-[#667085] font-semibold">
                            {college.shortName || college.name || "Autonomous"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right Arrow Navigation Indicator */}
                    <div
                      className="shrink-0 p-1 sm:p-2 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all"
                      aria-hidden="true"
                    >
                      <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
