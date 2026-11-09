import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  ChevronDown,
  FileText,
  GraduationCap,
  Home,
  Layers,
  MapPin,
  Search,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicCollegeOverview } from "@/services/api";

export default function CollegeLandingPage() {
  const { collegeSlug = "" } = useParams<{ collegeSlug: string }>();
  const navigate = useNavigate();
  const [searchInCollege, setSearchInCollege] = useState("");

  const overviewQuery = useQuery(
    () => getPublicCollegeOverview(collegeSlug),
    [collegeSlug]
  );
  const data = overviewQuery.data;
  const college = data?.college;

  const isNCAC = college?.slug === "nc-autonomous-college";
  const estdYear = isNCAC ? "1946" : "1948";
  const affiliationName = isNCAC ? "Utkal University, Bhubaneswar" : "MSCB University (North Orissa University)";
  const accreditationText = isNCAC ? "NAAC B+ Grade" : "NAAC A Grade";
  const pinCode = isNCAC ? "755001" : "757003";
  const fullAddress = isNCAC
    ? "Jajpur Town, Jajpur District, Odisha - 755001"
    : "Takhatpur, Baripada, Mayurbhanj District, Odisha - 757003";

  const enrichedDescription = isNCAC
    ? "Narasingha Choudhury (Autonomous) College, Jajpur Town, Jajpur, Odisha - 755001. Established in 1946, premier autonomous college affiliated with Utkal University offering undergraduate (BA, BSc, BCom, BCA, BBA) and postgraduate (MA, MSc, MSW) examination papers, CBCS syllabus, and semester archives."
    : "Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003. Established in 1948 by Maharaja Purna Chandra Bhanja Deo, premier NAAC 'A' Grade autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo (MSCBD) University offering undergraduate (BCA, BSc, BCom, BA) and postgraduate (MCA, MSc, MA, MCom) examination papers, CBCS syllabus, model questions, and semester archives.";

  const docsArticleSlug = isNCAC ? "nc-autonomous-college" : "mpc-autonomous-college";

  const faqs = isNCAC
    ? [
        {
          q: "Where can I download NC Autonomous College previous year question papers?",
          a: "You can download authentic previous year question papers for NC Autonomous College (NCAC), Jajpur Town for free on MPC Questions across Undergraduate (BA, BSc, BCom, BCA) and Postgraduate (MA, MSc) programmes.",
        },
        {
          q: "Which courses and degree programmes are offered at NC Autonomous College Jajpur?",
          a: "NC Autonomous College offers Undergraduate (UG) and Postgraduate (PG) degree programmes across Science, Arts, Commerce, and Self-Financing streams including Bachelor of Arts (B.A.), Bachelor of Science (B.Sc.), Bachelor of Commerce (B.Com.), Bachelor of Computer Applications (BCA), and Master's degrees in various disciplines.",
        },
        {
          q: "Which university is NC Autonomous College affiliated with?",
          a: "NC Autonomous College, established in 1946 in Jajpur Town, is an autonomous institution recognized under UGC and affiliated with Utkal University, Bhubaneswar, Odisha.",
        },
        {
          q: "What is the examination pattern at NC Autonomous College?",
          a: "NC Autonomous College follows the Choice Based Credit System (CBCS) semester examination pattern administered by its Autonomous Examination Cell, conducting Mid-Term internal assessments and End-Term semester exams from Semester 1 through Semester 6.",
        },
        {
          q: "How to contribute or upload question papers for NCAC Jajpur?",
          a: "Students, alumni, and faculty can upload question papers directly to the archive via the MPC Questions upload portal at https://mpcquestions.com/upload by selecting NC Autonomous College and the relevant course and year.",
        },
      ]
    : [
        {
          q: "Where can I download MPC Autonomous College previous year question papers?",
          a: "MPC Questions provides a comprehensive, searchable archive of authentic previous year question papers for MPC Autonomous College, Baripada covering BCA, MCA, B.Sc, B.Com, and B.A. programmes across all semesters.",
        },
        {
          q: "Which degrees are available at MPC Autonomous College?",
          a: "MPC Autonomous College offers Undergraduate (UG), Postgraduate (PG), and Pre-Ph.D. programmes across Science, Commerce, Arts, Computer Science, and Management streams.",
        },
        {
          q: "What is the official address and affiliation of MPC Autonomous College?",
          a: "MPC Autonomous College is located in Takhatpur, Baripada, Mayurbhanj, Odisha (PIN: 757003). It is an autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo University (MSCB University / North Orissa University) and accredited with NAAC A Grade.",
        },
        {
          q: "What syllabus guidelines does MPC Autonomous College follow?",
          a: "MPC Autonomous College follows the Choice Based Credit System (CBCS) and New Education Policy (NEP) curriculum structures with Core Courses (CC), Generic Electives (GE), Discipline Specific Electives (DSE), and Skill Enhancement Courses (SEC). Official course syllabi are available in our Syllabus Directory.",
        },
      ];

  usePageMeta(
    college ? `${college.name} Question Papers & Syllabi` : "College Question Papers | MPC Questions",
    college
      ? `Download authentic previous-year question papers, CBCS syllabi, and semester examination archives for ${college.name} (${college.shortName || "COLLEGE"}), ${college.city || "Odisha"}.`
      : "Explore college previous-year question papers.",
    undefined,
    { isLoading: overviewQuery.loading }
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!college) return;
    const query = searchInCollege.trim();
    if (query) {
      navigate(`/search?college=${college.slug || college.id}&q=${encodeURIComponent(query)}`);
    } else {
      navigate(`/search?college=${college.slug || college.id}`);
    }
  };

  if (overviewQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="h-5 w-64 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (overviewQuery.error || !data || !college) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">College Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this college. It may have been removed or the link may be incorrect.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.colleges()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>View All Colleges</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  const locationStr = [college.city, college.district, college.state].filter(Boolean).join(", ") || "Baripada, Mayurbhanj, Odisha";

  return (
    <Page>
      {/* College Structured Data JSON-LD for Search Engines */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollegeOrUniversity",
            name: college.name,
            alternateName: college.shortName,
            url: `https://mpcquestions.com/colleges/${college.slug}`,
            description: enrichedDescription,
            address: {
              "@type": "PostalAddress",
              streetAddress: isNCAC ? "Jajpur Town" : "Takhatpur",
              addressLocality: college.city || (isNCAC ? "Jajpur Town" : "Baripada"),
              addressRegion: "Odisha",
              postalCode: pinCode,
              addressCountry: "IN",
            },
            foundingDate: estdYear,
            parentOrganization: {
              "@type": "EducationalOrganization",
              name: affiliationName,
            },
          }),
        }}
      />

      {/* College Hero Header */}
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
              <span className="text-[#081C2C] font-bold uppercase">{college.shortName}</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(routes.colleges());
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
              <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
                <span className="text-[#2563EB]">●</span>
                <span>{college.shortName} ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] sm:text-[11px]">{accreditationText}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {college.name}
              </h1>

              <p className="mt-1.5 sm:mt-2 flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>{fullAddress}</span>
              </p>

              <p className="mt-2.5 sm:mt-3.5 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                {enrichedDescription}
              </p>

              {/* Institutional Facts Strip */}
              <div className="mt-3.5 sm:mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <div className="bg-white rounded-xl border border-[#D9DEE5] p-2.5 sm:p-3 text-xs shadow-2xs">
                  <span className="font-mono text-[9px] sm:text-[10px] text-[#667085] uppercase block">Established</span>
                  <span className="font-bold text-[#081C2C] mt-0.5 block">{estdYear}</span>
                </div>
                <div className="bg-white rounded-xl border border-[#D9DEE5] p-2.5 sm:p-3 text-xs shadow-2xs">
                  <span className="font-mono text-[9px] sm:text-[10px] text-[#667085] uppercase block">Affiliation</span>
                  <span className="font-bold text-[#081C2C] mt-0.5 block truncate" title={affiliationName}>
                    {affiliationName.split(",")[0]}
                  </span>
                </div>
                <div className="bg-white rounded-xl border border-[#D9DEE5] p-2.5 sm:p-3 text-xs shadow-2xs">
                  <span className="font-mono text-[9px] sm:text-[10px] text-[#667085] uppercase block">Accreditation</span>
                  <span className="font-bold text-[#081C2C] mt-0.5 block">{accreditationText}</span>
                </div>
                <div className="bg-white rounded-xl border border-[#D9DEE5] p-2.5 sm:p-3 text-xs shadow-2xs">
                  <span className="font-mono text-[9px] sm:text-[10px] text-[#667085] uppercase block">Official Site</span>
                  {college.website ? (
                    <a
                      href={college.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#2563EB] hover:underline mt-0.5 block truncate"
                    >
                      Visit Portal ↗
                    </a>
                  ) : (
                    <span className="font-bold text-[#081C2C] mt-0.5 block">State UGC</span>
                  )}
                </div>
              </div>

              {/* Direct Archive Quick Links */}
              <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs">
                <Link
                  to={routes.syllabus({ college: college.slug || college.id })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 sm:px-3 py-1 sm:py-1.5 font-bold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors min-h-[34px]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Official CBCS Syllabi Directory</span>
                </Link>

                <Link
                  to={`/docs/colleges/${docsArticleSlug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors min-h-[34px]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Read Detailed College History in Docs</span>
                </Link>

                <Link
                  to={`/upload?college=${college.slug || college.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors min-h-[34px]"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Upload Paper for {college.shortName}</span>
                </Link>
              </div>

              {/* Scoped Search Box */}
              <form onSubmit={handleSearchSubmit} className="relative mt-4 sm:mt-5 max-w-xl">
                <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 h-3.5 sm:h-4 w-3.5 sm:w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="text"
                  value={searchInCollege}
                  onChange={(e) => setSearchInCollege(e.target.value)}
                  placeholder={`Search papers in ${college.shortName} (e.g. BCA, DBMS, Math)...`}
                  className="h-10 sm:h-11 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 sm:pl-10 pr-20 sm:pr-24 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
                />
                <button
                  type="submit"
                  className="absolute right-1 sm:right-1.5 top-1 sm:top-1.5 bottom-1 sm:bottom-1.5 rounded-lg bg-[#081C2C] px-3 sm:px-3.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  Search
                </button>
              </form>
            </div>

            {/* Metrics Pill Box */}
            <div className="flex flex-wrap lg:flex-col gap-2.5 sm:gap-3 font-mono text-xs">
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 shadow-2xs">
                <span className="text-[9px] sm:text-[10px] text-[#667085] uppercase block">Total Courses</span>
                <span className="text-base sm:text-lg font-bold text-[#081C2C]">{data.totalCourses} Programmes</span>
              </div>
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 shadow-2xs">
                <span className="text-[10px] text-[#667085] uppercase block">Question Papers</span>
                <span className="text-lg font-bold text-[#2563EB]">{data.totalQuestionPapers} Catalogued</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Degree Types Section */}
      <Container className="max-w-7xl py-10 sm:py-14">
        <div className="mb-8 border-b border-[#D9DEE5] pb-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Academic Degree Types
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#667085]">
            Select a degree category to browse academic streams and associated courses.
          </p>
        </div>

        {data.degrees.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 text-center text-sm text-[#667085]">
            <p>No degree categories currently configured for this college.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.degrees.map((deg) => {
              const degreeTarget = routes.collegeDegree(college.slug || college.id, deg.slug || deg.id);
              return (
                <Link
                  key={deg.id}
                  to={degreeTarget}
                  className="group rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper hover:border-[#2563EB] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 font-mono text-xs font-bold text-[#2563EB]">
                        {deg.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#081C2C]">
                        {deg.courseCount} {deg.courseCount === 1 ? "Course" : "Courses"}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      {deg.name === "UG"
                        ? "Undergraduate (UG)"
                        : deg.name === "PG"
                        ? "Postgraduate (PG)"
                        : deg.name}
                    </h3>

                    <p className="mt-2 text-xs text-[#667085] leading-relaxed">
                      {deg.description || `Degree coursework and semester archives under ${deg.name}.`}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono font-bold text-[#2563EB]">
                    <span>EXPLORE {deg.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Popular / Available Courses Preview Section */}
        <div className="mt-14 border-t border-[#D9DEE5] pt-10">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
                Available Courses Preview
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#667085]">
                Frequently accessed programmes and syllabi at {college.name}.
              </p>
            </div>

            <Link
              to={routes.collegeCourses(college.slug || college.id)}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
            >
              <span>View all {data.totalCourses} courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.popularCourses.length === 0 ? (
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 sm:p-10 text-center shadow-paper space-y-4">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-[#2563EB]">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-2">
                  ACADEMIC REPOSITORY INITIALIZING
                </span>
                <h3 className="text-lg font-bold text-[#081C2C]">
                  Curriculum tracks for {college.name} are currently expanding
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-[#667085] max-w-xl mx-auto leading-relaxed">
                  Degree categories (Undergraduate and Postgraduate) and streams (Science, Arts, Commerce, Self-Financing) are registered. Have question papers for {college.shortName || college.name}? Help your fellow students by uploading them today.
                </p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
                >
                  <Upload className="h-4 w-4" />
                  <span>UPLOAD QUESTION PAPER</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
              {data.popularCourses.map((c, index) => {
                const formattedIndex = String(index + 1).padStart(2, "0");
                const courseTarget = routes.collegeCourse(college.slug || college.id, c.slug || c.id);
                return (
                  <Link
                    key={c.id}
                    to={courseTarget}
                    aria-label={`Browse ${c.code} (${c.name}) question papers`}
                    className="group relative border-b border-[#D9DEE5] py-3.5 sm:py-7 transition-all hover:border-[#2563EB] cursor-pointer hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:rounded-xl px-2 -mx-2 block"
                  >
                    <div className="flex items-start justify-between gap-3 sm:gap-4">
                      {/* Index + Course Details */}
                      <div className="flex items-start gap-2.5 sm:gap-5 min-w-0">
                        <span className="font-mono text-xs sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                          {formattedIndex}
                        </span>

                        <div className="min-w-0">
                          {/* Course Code */}
                          <h3 className="font-mono text-base sm:text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                            {c.code}
                          </h3>

                          {/* Full Course Name */}
                          <p className="text-xs sm:text-base text-[#4B5563] mt-0.5 font-medium leading-snug">
                            {c.name}
                          </p>

                          {/* Metadata */}
                          <div className="mt-1 sm:mt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                            <span className="font-bold text-[#081C2C]">
                              {c.semesters} Semesters
                            </span>
                            {c.mode && (
                              <>
                                <span>·</span>
                                <span className="text-[#2563EB] font-medium">{c.mode}</span>
                              </>
                            )}
                            <span>·</span>
                            <span className="text-[#667085] font-semibold">
                              {college.name || "Autonomous"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right Arrow Navigation Indicator */}
                      <div
                        className="shrink-0 p-1 sm:p-2 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all"
                        aria-hidden="true"
                      >
                        <ArrowRight className="h-5 w-5" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* What's Available in this College Archive Section */}
        <div className="mt-14 border-t border-[#D9DEE5] pt-10">
          <div className="mb-6">
            <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-2">
              VERIFIED ACADEMIC REPOSITORY
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
              What&apos;s Available for {college.name} Students
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Everything you need for semester examination preparation, syllabus tracking, and paper pattern discovery.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2563EB]">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-[#081C2C]">
                Previous Year Question Papers
              </h3>
              <p className="text-xs text-[#4B5563] leading-relaxed">
                Mid-Semester internal tests, End-Semester autonomous exams, and Regular &amp; Back examination papers archived across academic years.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-[#081C2C]">
                Official CBCS &amp; NEP Syllabi
              </h3>
              <p className="text-xs text-[#4B5563] leading-relaxed">
                Semester-by-semester curriculum guidelines, prescribed core courses (CC), generic electives (GE), and regulation year archives.
              </p>
              <Link
                to={routes.syllabus({ college: college.slug || college.id })}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#2563EB] hover:underline"
              >
                <span>View Syllabi</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-[#081C2C]">
                UG &amp; PG Degree Hierarchy
              </h3>
              <p className="text-xs text-[#4B5563] leading-relaxed">
                Structured into Undergraduate 8-Semester honours and Postgraduate 4-Semester master&apos;s degrees spanning Science, Arts, Commerce, and Self-Financing.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Upload className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm text-[#081C2C]">
                Student Contributor Channel
              </h3>
              <p className="text-xs text-[#4B5563] leading-relaxed">
                Missing a specific year or subject? Contribute question papers directly with automatic WebP optimization to help fellow classmates.
              </p>
              <Link
                to={`/upload?college=${college.slug || college.id}`}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#2563EB] hover:underline"
              >
                <span>Upload Paper</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Detailed Institutional History & Academic Profile */}
        <div className="mt-14 border-t border-[#D9DEE5] pt-10">
          <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#2563EB]" />
              <h3 className="text-lg sm:text-xl font-extrabold text-[#081C2C]">
                About {college.name} ({college.shortName})
              </h3>
            </div>

            <div className="text-xs sm:text-sm text-[#4B5563] space-y-3 leading-relaxed">
              {isNCAC ? (
                <>
                  <p>
                    <strong>Narasingha Choudhury (Autonomous) College</strong>, established in <strong>1946</strong> in the ancient temple city of Jajpur Town, Odisha, is one of the oldest and most prestigious autonomous educational institutions in eastern Odisha. Named after the philanthropic visionary Babu Narasingha Choudhury, the college has been a beacon of higher learning for over seven decades.
                  </p>
                  <p>
                    Conferred with <strong>Autonomous Status by the University Grants Commission (UGC) in 1999</strong> and affiliated with <strong>Utkal University, Bhubaneswar</strong>, the college exercises full academic autonomy to design rigorous, modern Choice Based Credit System (CBCS) curricula, conduct independent mid-semester internal assessments, and administer end-semester autonomous term examinations.
                  </p>
                  <p>
                    The institution offers comprehensive academic programs across Undergraduate (B.A., B.Sc., B.Com., BCA, BBA) and Postgraduate (M.A. in Odia, English, Political Science, Economics, History, Sanskrit; M.Sc. in Physics, Chemistry, Botany, Zoology, Mathematics; MSW and M.Com.) disciplines. All previous-year question papers, model question sets, and official syllabi for NCAC are indexed on MPC Questions for open, fee-free student revision.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>Maharaja Purna Chandra (Autonomous) College</strong>, established in <strong>1948</strong> by the enlightened ruler Maharaja Purna Chandra Bhanja Deo of the princely state of Mayurbhanj, stands as the premier citadel of higher learning in northern Odisha. Situated on a sprawling lush campus in Takhatpur, Baripada, the college carries an illustrious royal heritage of academic excellence.
                  </p>
                  <p>
                    Accredited with <strong>NAAC &apos;A&apos; Grade</strong> and affiliated with <strong>Maharaja Sriram Chandra Bhanja Deo (MSCBD) University</strong> (formerly North Orissa University), MPC Autonomous College was among the earliest colleges in the state to receive UGC autonomy. Its autonomous examination cell administers independent semester assessments adhering strictly to CBCS and NEP guidelines.
                  </p>
                  <p>
                    MPC Autonomous College offers extensive undergraduate programs (BCA, B.Sc. in Physics, Chemistry, Mathematics, Botany, Zoology, Geology, Computer Science; B.Com.; and 16 B.A. Honours disciplines) alongside postgraduate programs (MCA, M.Sc., M.A., M.Com.). MPC Questions was originally created by students here, providing authentic semester-by-semester question papers and official syllabi for all MPCians.
                  </p>
                </>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to={`/docs/colleges/${docsArticleSlug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Read Full {college.shortName} History in Docs</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <Link
                to={routes.collegeCourses(college.slug || college.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs"
              >
                <span>Explore All {data.totalCourses} Courses</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Frequently Asked Questions Section (AI Search & SEO Guidance) */}
        <section className="mt-16 border-t border-[#D9DEE5] pt-12" aria-label="Frequently Asked Questions">
          <div className="mb-6">
            <span className="inline-block rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-[#667085] mb-2">
              AI SEARCH & ARCHIVE GUIDANCE
            </span>
            <h2 className="text-2xl font-extrabold text-[#081C2C] tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              Everything you need to know about examination papers and academic tracks for {college.name}.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <details
                key={idx}
                className="group bg-white rounded-xl border border-[#D9DEE5] p-4 shadow-2xs open:border-[#2563EB] transition-colors"
              >
                <summary className="font-bold text-sm text-[#081C2C] cursor-pointer list-none flex items-center justify-between select-none">
                  <span>{faq.q}</span>
                  <ChevronDown className="h-4 w-4 text-[#667085] group-open:rotate-180 transition-transform" />
                </summary>
                <p className="mt-3 text-xs sm:text-sm text-[#4B5563] leading-relaxed border-t border-[#F1F3F5] pt-3">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </Container>
    </Page>
  );
}
