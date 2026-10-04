import { ArrowLeft, ArrowRight, Building2, Home, MapPin, School, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicColleges } from "@/services/api";

export default function CollegesDirectoryPage() {
  usePageMeta(
    "Colleges | MPC Questions",
    "Browse participating colleges and educational institutions on MPC Questions. Access authentic previous-year question papers organized by college."
  );

  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const collegesQuery = useQuery(getPublicColleges);
  const colleges = collegesQuery.data ?? [];

  const filteredColleges = useMemo(() => {
    if (!searchQuery.trim()) return colleges;
    const q = searchQuery.toLowerCase().trim();
    return colleges.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.shortName && c.shortName.toLowerCase().includes(q)) ||
        (c.city && c.city.toLowerCase().includes(q)) ||
        (c.district && c.district.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }, [colleges, searchQuery]);

  return (
    <Page>
      {/* Header Banner */}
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
              <span className="text-[#081C2C] font-bold">COLLEGES</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Return to Home"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK TO HOME</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>INSTITUTIONS ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">MULTI-COLLEGE DIRECTORY</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Colleges & Universities
            </h1>
            <p className="mt-3 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Select an affiliated college to explore its distinct degree programmes, academic streams, semesters, and previous-year question papers.
            </p>

            {/* Filter Input */}
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search colleges by name, short form, or location..."
                className="h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-11 pr-4 font-sans text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* Directory Grid */}
      <Container className="max-w-7xl py-10 sm:py-14">
        <div className="mb-8 flex items-center justify-between border-b border-[#D9DEE5] pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Participating Colleges
          </h2>
          <span className="font-mono text-xs font-bold text-[#2563EB] uppercase tracking-wider">
            {filteredColleges.length} {filteredColleges.length === 1 ? "College" : "Colleges"} Listed
          </span>
        </div>

        {collegesQuery.loading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper">
                <div className="h-6 w-32 bg-gray-200 rounded mb-3" />
                <div className="h-4 w-48 bg-gray-200 rounded mb-4" />
                <div className="h-3 w-64 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        ) : collegesQuery.error ? (
          <ErrorState
            error={normalizeError(collegesQuery.error, "college_load")}
            onRetry={collegesQuery.retry}
          />
        ) : filteredColleges.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper space-y-3">
            <School className="mx-auto h-12 w-12 text-[#98A2B3]" />
            <h3 className="text-base font-bold text-[#081C2C]">No colleges found</h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              {searchQuery
                ? `No colleges match "${searchQuery}". Please check your search keyword.`
                : "No active colleges are currently available in the public catalog."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredColleges.map((col) => {
              const locationStr = [col.city, col.district, col.state].filter(Boolean).join(", ") || col.description || "Odisha";
              const collegeTarget = routes.college(col.slug || col.id);

              return (
                <article
                  key={col.id}
                  className="group rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-7 shadow-paper hover:border-[#2563EB] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F3F5] px-2.5 py-1 font-mono text-xs font-bold text-[#081C2C]">
                        <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>{col.shortName || "COLLEGE"}</span>
                      </span>

                      <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        ACTIVE ARCHIVE
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      <Link to={collegeTarget} className="hover:underline">
                        {col.name}
                      </Link>
                    </h3>

                    <p className="mt-2 flex items-center gap-1.5 font-mono text-xs text-[#667085]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#98A2B3]" />
                      <span>{locationStr}</span>
                    </p>

                    {col.description && col.description !== locationStr && (
                      <p className="mt-3 text-xs sm:text-sm text-[#4B5563] line-clamp-2 leading-relaxed">
                        {col.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between">
                    <span className="font-mono text-xs text-[#667085]">
                      Explore courses and papers
                    </span>
                    <Link
                      to={collegeTarget}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
                    >
                      <span>VIEW COLLEGE</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
