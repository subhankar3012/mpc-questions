import { ArrowRight, BookOpen, Calculator, FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import {
  ARTICLE_CATEGORIES,
  STUDENT_ARTICLES,
  type ArticleCategory,
} from "@/data/articlesData";

export default function ArticlesPage() {
  usePageMeta(
    "Student Guides & Articles | MPC Questions",
    "Practical guides on MPC Autonomous College NEP-2020 exams, SGPA/CGPA calculation, fee structure, 68 courses, 2026 holidays, hostels, and campus rooms."
  );

  const [activeCategory, setActiveCategory] = useState<"All" | ArticleCategory>("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDENT_ARTICLES.filter((a) => {
      if (activeCategory !== "All" && a.category !== activeCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.quickAnswer.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, query]);

  return (
    <Page>
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container>
          <div className="max-w-3xl">
            <div className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              <Link to="/" className="hover:text-[#081C2C]">Home</Link>
              <span>/</span>
              <span className="text-[#2563EB]">Articles</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-[#081C2C]">
              MPC Student Guides &amp; Articles
            </h1>
            <p className="mt-2 text-xs sm:text-base text-[#4B5563] leading-relaxed">
              Clear, plain-English guides for M.P.C. (Autonomous) College students (2027-28 session reference). For official notices &amp; results, visit{" "}
              <a
                href="https://mpcautocollege.org.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#2563EB] hover:underline"
              >
                mpcautocollege.org.in
              </a>
              .
            </p>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search guides (e.g. CGPA, hostel, fees, holiday, NEP)..."
                  aria-label="Search student guides"
                  className="h-10 w-full rounded-[8px] border border-[#D9DEE5] bg-white pl-9 pr-3 text-sm text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <Link
                to="/cgpa-calculator"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[8px] border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                <Calculator className="h-4 w-4 text-[#2563EB]" />
                <span>CGPA Calculator</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-6 sm:py-10">
        {/* Category Tabs */}
        <div className="mb-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Article categories">
          {ARTICLE_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#081C2C] bg-[#081C2C] text-white"
                    : "border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Articles Grid */}
        {filtered.length > 0 ? (
          <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((article) => (
              <Link
                key={article.slug}
                to={`/articles/${article.slug}`}
                className="group flex flex-col justify-between rounded-[12px] border border-[#D9DEE5] bg-white p-5 transition-colors hover:border-[#2563EB]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#667085]">
                    <span className="rounded bg-[#F7F7F4] px-2 py-0.5 font-medium text-[#081C2C] border border-[#E5E7EB]">
                      {article.category}
                    </span>
                    <span>{article.readTime}</span>
                  </div>
                  <h2 className="mt-3 font-serif text-lg font-medium leading-snug text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                    {article.title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-[#4B5563] line-clamp-3 leading-relaxed">
                    {article.quickAnswer}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F1F3F5] pt-3 font-mono text-xs font-semibold text-[#2563EB]">
                  <span>Read guide</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
          <AdSlot format="horizontal" />
          </>
        ) : activeCategory === "Scholarships & Awards" && !query.trim() ? (
          <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <BookOpen className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif text-xl font-medium text-[#081C2C]">
                  MPC Idol Award &amp; Memorial Prizes Reference
                </h2>
                <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
                  Complete details on the M.P.C. Autonomous College Idol Award point system and all Memorial Prizes and Scholarships (including Ramdas Marndi, Sushila Batahari Jena, Manisha Sharma, and Gobinda Chandra Marandi awards) are published in our Official Handbook.
                </p>
                <Link
                  to="/docs/official-handbook/history-awards-and-governance"
                  className="mt-4 inline-flex items-center gap-2 rounded-[8px] bg-[#081C2C] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Open Scholarships &amp; Awards Handbook</span>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#081C2C]">No guides match your search.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCategory("All");
              }}
              className="mt-3 rounded-[8px] border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#081C2C] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </Container>
    </Page>
  );
}
