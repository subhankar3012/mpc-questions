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
import { PaperList } from "@/components/PaperRow";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicPaperDetail } from "@/services/api";

export default function SubjectPaperPage() {
  const {
    collegeSlug = "",
    courseSlug = "",
    semesterNumber: rawSem = "",
    paperSlug = "",
  } = useParams<{
    collegeSlug: string;
    courseSlug: string;
    semesterNumber: string;
    paperSlug: string;
  }>();

  const navigate = useNavigate();
  const semesterNum = Number(rawSem);

  const paperQuery = useQuery(
    () =>
      getPublicPaperDetail({
        collegeSlug,
        courseSlug,
        semesterNumber: semesterNum,
        paperSlug,
      }),
    [collegeSlug, courseSlug, semesterNum, paperSlug]
  );

  const data = paperQuery.data;
  const college = data?.college;
  const course = data?.course;
  const semester = data?.semester;
  const paper = data?.paper;
  const questionPapers = data?.questionPapers ?? [];

  usePageMeta(
    paper && course && college
      ? `${paper.name} | ${course.code} Sem ${semesterNum} | ${college.name}`
      : "Subject Question Papers | MPC Questions",
    paper && course && college
      ? `Download authentic ${paper.name} previous-year question papers for ${course.name} (${course.code}) Semester ${semesterNum} at ${college.name}.`
      : "Download examination papers.",
    undefined,
    { isLoading: paperQuery.loading }
  );

  if (paperQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="space-y-3 mt-8">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (paperQuery.error || !data || !college || !course || !paper) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <FileText className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Subject Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this subject in Semester {rawSem} for {courseSlug}. Please check the paper title or link.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.collegeCourseSemester(collegeSlug, courseSlug, semesterNum)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Semester {semesterNum}</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  const semesterTarget = routes.collegeCourseSemester(
    college.slug || college.id,
    course.slug || course.id,
    semesterNum
  );

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors shrink-0">
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </Link>
              <span>/</span>
              <Link to={routes.college(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors uppercase shrink-0">
                {college.shortName}
              </Link>
              <span>/</span>
              <Link to={routes.collegeCourse(college.slug || college.id, course.slug || course.id)} className="hover:text-[#2563EB] transition-colors uppercase shrink-0">
                {course.code}
              </Link>
              <span>/</span>
              <Link to={semesterTarget} className="hover:text-[#2563EB] transition-colors shrink-0">
                SEM {semesterNum}
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold truncate max-w-[140px] sm:max-w-[200px] shrink-0">{paper.shortTag || paper.name}</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(semesterTarget);
                }
              }}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer shrink-0 min-h-[34px] sm:min-h-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-3 sm:mb-4">
                <span className="text-[#2563EB]">●</span>
                <span>{course.code} SEM {semesterNum}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">SUBJECT EXAMINATION ARCHIVE</span>
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
                {paper.name}
              </h1>

              <p className="mt-1.5 sm:mt-2 text-xs sm:text-lg font-bold text-[#2563EB]">
                {course.name} ({course.code}) · Semester {semesterNum} · {college.name}
              </p>

              {/* Metadata Badges */}
              <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5 font-mono text-[11px] sm:text-xs">
                {paper.code && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 sm:px-3 sm:py-1 text-emerald-800 shadow-2xs font-bold">
                    <span>Paper Code: {paper.code}</span>
                  </span>
                )}

                {paper.shortTag && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[#2563EB] shadow-2xs font-bold">
                    <span>Tag: #{paper.shortTag}</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 text-[#081C2C] shadow-2xs">
                  <span>{questionPapers.length} {questionPapers.length === 1 ? "Paper" : "Papers"} Catalogued</span>
                </span>
              </div>
            </div>

            {/* Quick Upload CTA */}
            <div className="shrink-0 flex items-center gap-2.5 sm:gap-3">
              <Link
                to={`/upload?college=${college.slug || college.id}&course=${course.slug || course.id}&semester=${semesterNum}`}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-4 sm:py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors min-h-[38px]"
              >
                <UploadCloud className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" />
                <span>Upload Paper for {paper.name}</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Available Question Papers List */}
      <Container className="max-w-7xl py-6 sm:py-14">
        <div className="mb-5 sm:mb-8 border-b border-[#D9DEE5] pb-3.5 sm:pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Available Question Papers ({questionPapers.length})
          </h2>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
            Click any question paper to open the full multi-page document viewer.
          </p>
        </div>

        {questionPapers.length === 0 ? (
          <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-12 text-center shadow-paper space-y-2.5 sm:space-y-3">
            <BookOpen className="mx-auto h-9 w-9 sm:h-12 sm:w-12 text-[#98A2B3]" />
            <h3 className="text-sm sm:text-base font-bold text-[#081C2C]">
              No examination papers catalogued for this subject yet
            </h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              Help your fellow students prepare by uploading past question paper scans for this subject!
            </p>
            <div className="pt-1 sm:pt-2">
              <Link
                to={`/upload?college=${college.slug || college.id}&course=${course.slug || course.id}&semester=${semesterNum}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-3.5 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors min-h-[36px]"
              >
                Upload {paper.name} Paper
              </Link>
            </div>
          </div>
        ) : (
          <PaperList papers={questionPapers} showCollege={false} />
        )}
      </Container>
    </Page>
  );
}
