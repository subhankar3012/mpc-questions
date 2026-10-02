import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { Calendar, ChevronRight, FileText, Home } from "lucide-react";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getQuestions } from "@/services/api";

export default function YearsDirectory() {
  const { year: paramYear } = useParams();
  const papersQuery = useQuery(() => getQuestions(), []);
  const allPapers = papersQuery.data || [];

  const yearsMap = useMemo(() => {
    const map = new Map<number, typeof allPapers>();
    allPapers.forEach((p) => {
      const list = map.get(p.year) || [];
      list.push(p);
      map.set(p.year, list);
    });
    return map;
  }, [allPapers]);

  const currentYearNum = paramYear ? parseInt(paramYear, 10) : null;
  const currentPapers = currentYearNum ? yearsMap.get(currentYearNum) || [] : [];

  const pageTitle = currentYearNum
    ? `${currentYearNum} Question Papers | MPC Autonomous College, Baripada`
    : "Examination Years Archive | MPC Questions";

  const pageDescription = currentYearNum
    ? `Browse all ${currentYearNum} regular, mid-semester, and back examination question papers for MPC Autonomous College, Baripada.`
    : "Explore catalogued examination question papers by academic year for MPC Autonomous College, Baripada.";

  usePageMeta(pageTitle, pageDescription);

  return (
    <Page className="py-8 sm:py-12">
      <Container>
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085] mb-6" aria-label="Breadcrumb">
          <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
            <Home className="h-3.5 w-3.5" />
            <span>HOME</span>
          </Link>
          <span>/</span>
          <Link to="/years" className="hover:text-[#2563EB] transition-colors">
            YEARS
          </Link>
          {currentYearNum && (
            <>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">{currentYearNum}</span>
            </>
          )}
        </nav>

        {currentYearNum ? (
          /* Specific Year View */
          <div className="space-y-8">
            <header className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-3">
                <Calendar className="h-3.5 w-3.5" />
                <span>Annual Examination Archive</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C]">
                {currentYearNum} Question Papers
              </h1>
              <p className="mt-2 text-base text-[#4B5563]">
                {currentPapers.length} question paper{currentPapers.length > 1 ? "s" : ""} catalogued for the {currentYearNum} academic session at MPC Autonomous College, Baripada.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentPapers.map((p) => (
                <article
                  key={p.id}
                  className="group flex flex-col justify-between rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-paper transition-all hover:border-[#2563EB]"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2 font-mono text-xs">
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-bold text-[#2563EB]">
                        {p.course} Sem {p.semester}
                      </span>
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-800 font-semibold">
                        {p.examType}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      <Link to={`/questions/${p.id}`}>{p.title}</Link>
                    </h2>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                    <span className="text-xs font-mono text-[#667085]">{p.pageCount || 1} Pages</span>
                    <Link
                      to={`/questions/${p.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-3 py-1.5 font-mono text-xs font-bold text-white group-hover:bg-[#2563EB] transition-colors"
                    >
                      <span>VIEW PAPER</span>
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          /* All Years Index */
          <div className="space-y-8">
            <header className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-3">
                <Calendar className="h-3.5 w-3.5" />
                <span>Timeline Archive</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C]">
                Examination Years Directory
              </h1>
              <p className="mt-3 text-base text-[#4B5563] leading-relaxed">
                Browse previous-year examination question papers by examination session for MPC Autonomous College, Baripada.
              </p>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {Array.from(yearsMap.keys())
                .sort((a, b) => b - a)
                .map((year) => {
                  const list = yearsMap.get(year) || [];
                  return (
                    <Link
                      key={year}
                      to={`/years/${year}`}
                      className="group block rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper transition-all duration-300 hover:-translate-y-1 hover:border-[#2563EB] hover:shadow-paper-elevated no-underline"
                    >
                      <span className="font-mono text-3xl font-black text-[#081C2C] group-hover:text-[#2563EB] transition-colors duration-200">
                        {year}
                      </span>
                      <p className="mt-2 text-xs text-[#667085]">
                        {list.length} question paper{list.length > 1 ? "s" : ""} catalogued
                      </p>
                      <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs font-mono font-bold text-[#2563EB]">
                        <span>VIEW {year} PAPERS</span>
                        <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
                      </div>
                    </Link>
                  );
                })}
            </div>
          </div>
        )}
      </Container>
    </Page>
  );
}
