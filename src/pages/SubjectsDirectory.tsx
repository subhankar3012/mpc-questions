import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, ChevronRight, Home, Tag } from "lucide-react";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getQuestions } from "@/services/api";
import { getQuestionHistory } from "@/services/extractedQuestionService";

export default function SubjectsDirectory() {
  const { slug } = useParams();
  const papersQuery = useQuery(() => getQuestions(), []);
  const allPapers = papersQuery.data || [];

  // Group papers by subject slug
  const subjectsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        slug: string;
        name: string;
        shortTag?: string;
        course: string;
        semester: number;
        years: number[];
        papers: typeof allPapers;
      }
    >();

    allPapers.forEach((p) => {
      const name = p.paperName || p.subject;
      const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const existing = map.get(s) || {
        slug: s,
        name,
        shortTag: p.shortTag,
        course: p.course,
        semester: p.semester || 1,
        years: [],
        papers: [],
      };

      if (!existing.years.includes(p.year)) {
        existing.years.push(p.year);
      }
      existing.papers.push(p);
      map.set(s, existing);
    });

    return map;
  }, [allPapers]);

  const currentSubject = slug ? subjectsMap.get(slug.toLowerCase()) : null;

  // Fetch topic history if viewing specific subject
  const historyQuery = useQuery(
    () => (currentSubject ? getQuestionHistory(currentSubject.shortTag || currentSubject.name) : Promise.resolve([])),
    [currentSubject?.name]
  );

  const pageTitle = currentSubject
    ? `${currentSubject.name} Question Papers | MPC Questions`
    : "Academic Subjects & Courses Archive | MPC Questions";

  const pageDescription = currentSubject
    ? `Explore previous-year question papers for ${currentSubject.name} (${currentSubject.course} Semester ${currentSubject.semester}) at MPC Autonomous College, Baripada across all examination years.`
    : "Browse previous year question papers by academic subject for MPC Autonomous College, Baripada.";

  usePageMeta(pageTitle, pageDescription);

  return (
    <Page className="py-5 sm:py-12">
      <Container>
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] mb-4 sm:mb-6 overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
            <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>HOME</span>
          </Link>
          <span>/</span>
          <Link to="/subjects" className="hover:text-[#2563EB] transition-colors shrink-0">
            SUBJECTS
          </Link>
          {currentSubject && (
            <>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">{currentSubject.name.toUpperCase()}</span>
            </>
          )}
        </nav>

        {currentSubject ? (
          /* Specific Subject Detail View */
          <div className="space-y-5 sm:space-y-8">
            <header className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-2 sm:mb-3">
                <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>Subject Question Archive</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
                {currentSubject.name} Question Papers
              </h1>
              <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono">
                <span className="rounded-md border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[#081C2C] font-bold">
                  {currentSubject.course} Semester {currentSubject.semester}
                </span>
                <span className="rounded-md border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[#2563EB] font-bold">
                  {currentSubject.papers.length} Papers Catalogued
                </span>
                <span className="rounded-md border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[#667085]">
                  Years: {currentSubject.years.sort((a, b) => b - a).join(", ")}
                </span>
              </div>
            </header>

            {/* Topics Overview */}
            {historyQuery.data && historyQuery.data.length > 0 && (
              <section className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-6 shadow-paper">
                <h2 className="text-sm sm:text-base font-bold text-[#081C2C] mb-2.5 sm:mb-3 flex items-center gap-2">
                  <Tag className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#2563EB]" />
                  <span>Examined Topics & Concepts</span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {historyQuery.data.map((item) => (
                    <span
                      key={item.topic}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F7F4] px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[#1F2937]"
                    >
                      <span className="font-semibold">{item.topic}</span>
                      <span className="font-mono text-[10px] sm:text-[11px] text-[#2563EB]">
                        ({item.appearancesCount} questions)
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Papers List for Subject */}
            <section>
              <h2 className="text-base sm:text-lg font-bold text-[#081C2C] mb-3 sm:mb-4">
                Available Examination Papers
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {currentSubject.papers.map((p) => (
                  <article
                    key={p.id}
                    className="group flex flex-col justify-between rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper transition-all hover:border-[#2563EB]"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                        <span className="font-mono text-[11px] sm:text-xs font-bold text-[#081C2C]">
                          {p.year}
                        </span>
                        <span className="font-mono text-[10px] sm:text-[11px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded border border-emerald-100 font-semibold">
                          {p.examType}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug">
                        <Link to={`/questions/${p.id}`}>{p.title}</Link>
                      </h3>
                    </div>
                    <div className="mt-3.5 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-mono text-[#667085]">{p.pageCount || 1} Pages</span>
                      <Link
                        to={`/questions/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-white group-hover:bg-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
                      >
                        <span>VIEW PAPER</span>
                        <ChevronRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : (
          /* All Subjects Catalog Index */
          <div className="space-y-5 sm:space-y-8">
            <header className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-2 sm:mb-3">
                <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>Academic Catalog</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
                Subjects & Courses Archive
              </h1>
              <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                Browse catalogued previous-year examination papers by academic subject for MPC Autonomous College, Baripada.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {Array.from(subjectsMap.values()).map((sub) => (
                <Link
                  key={sub.slug}
                  to={`/subjects/${sub.slug}`}
                  className="group block rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper transition-all duration-300 hover:-translate-y-1 hover:border-[#2563EB] hover:shadow-paper-elevated no-underline"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-2 font-mono text-[10px] sm:text-[11px] text-[#2563EB] font-bold">
                    <span>{sub.course} SEMESTER {sub.semester}</span>
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors duration-200 leading-snug">
                    {sub.name}
                  </h2>
                  <p className="mt-1 text-[11px] sm:text-xs text-[#667085]">
                    {sub.papers.length} question paper{sub.papers.length > 1 ? "s" : ""} catalogued across {sub.years.length} year{sub.years.length > 1 ? "s" : ""}.
                  </p>
                  <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] sm:text-xs font-mono font-bold text-[#2563EB]">
                    <span className="text-[#667085] font-normal">
                      {sub.years.sort((a, b) => b - a).join(", ")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span>EXPLORE</span>
                      <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Container>
    </Page>
  );
}
