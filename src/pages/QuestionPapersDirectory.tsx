import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, ChevronRight, FileText, Home, Search } from "lucide-react";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getQuestions } from "@/services/api";

export default function QuestionPapersDirectory() {
  const { year: paramYear, subject: paramSubject } = useParams();
  const [searchTerm, setSearchTerm] = useState("");
  const papersQuery = useQuery(() => getQuestions(), []);
  const papers = papersQuery.data || [];

  const pageTitle = paramSubject
    ? `${paramYear ? `${paramYear} ` : ""}${paramSubject.toUpperCase()} Question Papers | MPC Questions`
    : paramYear
    ? `${paramYear} Question Papers | MPC Autonomous College, Baripada`
    : "Previous Year Question Papers Catalog | MPC Questions";

  const pageDescription = paramSubject
    ? `Explore previous-year question papers for ${paramSubject} at MPC Autonomous College, Baripada across all catalogued years with extracted question text.`
    : `Browse authentic previous year question papers for MPC Autonomous College, Baripada. Categorized by course, semester, year, and subject.`;

  usePageMeta(pageTitle, pageDescription);

  const filtered = useMemo(() => {
    return papers.filter((p) => {
      if (paramYear && String(p.year) !== paramYear) return false;
      if (paramSubject) {
        const subSlug = (p.paperName || p.subject).toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const match = subSlug.includes(paramSubject.toLowerCase()) || (p.shortTag || "").toLowerCase().includes(paramSubject.toLowerCase());
        if (!match) return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hit =
          p.title.toLowerCase().includes(q) ||
          p.subject.toLowerCase().includes(q) ||
          p.course.toLowerCase().includes(q) ||
          String(p.year).includes(q) ||
          (p.shortTag || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [papers, paramYear, paramSubject, searchTerm]);

  // Extract distinct years and subjects for quick filter pills
  const distinctYears = useMemo(() => {
    const set = new Set(papers.map((p) => p.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [papers]);

  const distinctSubjects = useMemo(() => {
    const map = new Map<string, { name: string; slug: string; count: number }>();
    papers.forEach((p) => {
      const name = p.paperName || p.subject;
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const current = map.get(slug) || { name, slug, count: 0 };
      current.count += 1;
      map.set(slug, current);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [papers]);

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
          <Link to="/question-papers" className="hover:text-[#2563EB] transition-colors shrink-0">
            QUESTION PAPERS
          </Link>
          {paramYear && (
            <>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">{paramYear}</span>
            </>
          )}
          {paramSubject && (
            <>
              <span>/</span>
              <span className="text-[#081C2C] font-bold uppercase shrink-0">{paramSubject}</span>
            </>
          )}
        </nav>

        {/* Header */}
        <header className="max-w-3xl mb-5 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-2 sm:mb-3">
            <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Public Archival Index</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
            {paramSubject ? `${paramSubject.toUpperCase()} Question Papers` : paramYear ? `${paramYear} Examination Papers` : "Question Papers Archive"}
          </h1>
          <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-[#4B5563] leading-relaxed">
            {pageDescription}
          </p>
        </header>

        {/* Quick Filter Navigation Bar */}
        <div className="mb-5 sm:mb-8 rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by subject, course, semester, or paper code..."
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-2.5 text-xs sm:text-sm text-[#081C2C] placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            {/* Direct Year Filters */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-[11px] sm:text-xs font-mono font-semibold text-[#667085]">YEAR:</span>
              <Link
                to="/question-papers"
                className={`rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono font-bold transition-colors min-h-[30px] sm:min-h-0 inline-flex items-center ${
                  !paramYear ? "bg-[#081C2C] text-white" : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C]"
                }`}
              >
                All
              </Link>
              {distinctYears.map((yr) => (
                <Link
                  key={yr}
                  to={`/question-papers/${yr}`}
                  className={`rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-mono font-bold transition-colors min-h-[30px] sm:min-h-0 inline-flex items-center ${
                    paramYear === String(yr) ? "bg-[#2563EB] text-white" : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#2563EB]"
                  }`}
                >
                  {yr}
                </Link>
              ))}
            </div>
          </div>

          {/* Subjects Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5E7EB]">
            <span className="text-[11px] sm:text-xs font-mono font-semibold text-[#667085] mr-1">SUBJECTS:</span>
            {distinctSubjects.slice(0, 8).map((sub) => (
              <Link
                key={sub.slug}
                to={`/subjects/${sub.slug}`}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F7F4] px-1.5 py-0.5 sm:px-2 sm:py-0.5 text-[11px] sm:text-xs text-[#374151] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                <span>{sub.name}</span>
                <span className="font-mono text-[9px] sm:text-[10px] text-[#9CA3AF]">({sub.count})</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Papers List */}
        <section aria-labelledby="papers-catalog-heading">
          <div className="flex items-center justify-between mb-3.5 sm:mb-4">
            <h2 id="papers-catalog-heading" className="text-base sm:text-lg font-bold text-[#081C2C]">
              Catalogued Papers ({filtered.length})
            </h2>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-12 text-center shadow-paper">
              <FileText className="mx-auto h-7 w-7 sm:h-8 sm:w-8 text-[#9CA3AF] mb-2 sm:mb-3" />
              <h3 className="text-sm sm:text-base font-bold text-[#081C2C]">No question papers found</h3>
              <p className="mt-1 text-xs text-[#667085]">
                Try adjusting your search query or view all available question papers.
              </p>
              <Link
                to="/question-papers"
                className="mt-3 sm:mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3.5 py-1.5 sm:px-4 sm:py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors min-h-[36px]"
              >
                Reset Filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filtered.map((p) => {
                const subSlug = (p.paperName || p.subject).toLowerCase().replace(/[^a-z0-9]+/g, "-");
                return (
                  <article
                    key={p.id}
                    className="group flex flex-col justify-between rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper transition-all hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-subtle"
                  >
                    <div>
                      {/* Badge Tags */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                        <span className="rounded-md bg-blue-50 border border-blue-100 px-1.5 py-0.5 sm:px-2 sm:py-0.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#2563EB]">
                          {p.course} Sem {p.semester}
                        </span>
                        <span className="rounded-md bg-[#F7F7F4] border border-[#E5E7EB] px-1.5 py-0.5 sm:px-2 sm:py-0.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#081C2C]">
                          {p.year}
                        </span>
                        <span className="rounded-md bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 sm:px-2 sm:py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold text-emerald-800">
                          {p.examType}
                        </span>
                      </div>

                      {/* Paper Title */}
                      <h3 className="text-sm sm:text-base font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug">
                        <Link to={`/questions/${p.id}`}>
                          {p.paperName || p.subject}
                        </Link>
                      </h3>

                      <p className="mt-1 sm:mt-1.5 text-xs text-[#667085] line-clamp-2">
                        {p.title}
                      </p>
                    </div>

                    {/* Bottom Actions */}
                    <div className="mt-3.5 sm:mt-5 pt-2.5 sm:pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono text-[#667085]">
                        <span>{p.pageCount || 1} Pages</span>
                        {p.paperCode && <span>• {p.paperCode}</span>}
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <Link
                          to={`/subjects/${subSlug}`}
                          className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#667085] hover:text-[#081C2C] transition-colors"
                          title="View all papers for this subject"
                        >
                          Subject →
                        </Link>
                        <Link
                          to={`/questions/${p.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-white group-hover:bg-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
                        >
                          <span>VIEW</span>
                          <ChevronRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </Container>
    </Page>
  );
}
