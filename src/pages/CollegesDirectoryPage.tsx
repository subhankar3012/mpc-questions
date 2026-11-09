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
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1 sm:gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/");
                }
              }}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[36px]"
              title="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>INSTITUTIONS ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">MULTI-COLLEGE DIRECTORY</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Colleges & Institutions
            </h1>
            <p className="mt-2 sm:mt-3 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
              Open academic archive covering Autonomous Colleges, Degree Colleges, Private Institutions, and +2 Junior Colleges across Odisha. Select an institution to explore its courses, CBCS syllabi, and previous-year question papers.
            </p>

            {/* Filter Input */}
            <div className="relative mt-4 sm:mt-6">
              <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 h-4 w-4 sm:h-5 sm:w-5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search colleges by name, short form, or location..."
                className="h-10 sm:h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-10 sm:pl-11 pr-4 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* Directory Grid */}
      <Container className="max-w-7xl py-6 sm:py-14">
        <div className="mb-5 sm:mb-8 flex items-center justify-between border-b border-[#D9DEE5] pb-3 sm:pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Participating Colleges
          </h2>
          <span className="font-mono text-[11px] sm:text-xs font-bold text-[#2563EB] uppercase tracking-wider">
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

              // Comprehensive enriched descriptions for premier autonomous colleges
              const enrichedDesc =
                col.slug === "mpc-autonomous-college"
                  ? "Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003. Established in 1948 by Maharaja Purna Chandra Bhanja Deo, premier NAAC 'A' Grade autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo (MSCBD) University offering undergraduate (BCA, BSc, BCom, BA) and postgraduate (MCA, MSc, MA, MCom) examination papers, CBCS syllabus, model questions, and semester archives."
                  : col.description ||
                    `${col.name}, ${locationStr}. Premier autonomous college offering undergraduate and postgraduate examination papers, CBCS syllabi, and semester archives.`;

              const tags =
                col.slug === "nc-autonomous-college"
                  ? ["Estd. 1946", "Utkal University", "NAAC B+ Grade", "UG & PG CBCS"]
                  : ["Estd. 1948", "MSCBD University", "NAAC A Grade", "UG & PG CBCS"];

              return (
                <Link
                  key={col.id}
                  to={collegeTarget}
                  className="group relative rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-7 shadow-paper hover:border-[#2563EB] hover:shadow-md transition-all flex flex-col justify-between cursor-pointer block select-none"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2.5 sm:gap-3 mb-2.5 sm:mb-3">
                      <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-md bg-[#F1F3F5] px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] group-hover:bg-blue-50 group-hover:text-[#2563EB] transition-colors">
                        <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>{col.shortName || "COLLEGE"}</span>
                      </span>

                      <span className="font-mono text-[10px] sm:text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        ACTIVE ARCHIVE
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-2xl font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      {col.name}
                    </h3>

                    <p className="mt-1.5 sm:mt-2 flex items-center gap-1.5 font-mono text-[11px] sm:text-xs text-[#667085]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      <span>{locationStr}</span>
                    </p>

                    <p className="mt-2.5 sm:mt-3.5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                      {enrichedDesc}
                    </p>

                    {/* Academic Feature Badges */}
                    <div className="mt-3 sm:mt-4 flex flex-wrap gap-1.5 font-mono text-[10px] sm:text-[11px]">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#D9DEE5] bg-[#F7F7F4] px-2 py-0.5 sm:px-2.5 font-semibold text-[#081C2C] group-hover:border-blue-200 group-hover:bg-blue-50/50 group-hover:text-[#2563EB] transition-colors"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-[#F1F3F5] flex items-center justify-between">
                    <span className="font-mono text-[11px] sm:text-xs text-[#667085]">
                      Explore courses and papers
                    </span>
                    <span className="inline-flex items-center gap-1 sm:gap-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#2563EB] group-hover:text-[#1D4ED8] transition-colors">
                      <span>VIEW COLLEGE</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Onboarding Call-to-Action Card for Any College Type */}
        <div className="mt-8 sm:mt-12 rounded-xl sm:rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-amber-50/40 p-4 sm:p-8 shadow-paper relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            <div className="max-w-2xl space-y-2 sm:space-y-2.5">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-blue-200 bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                <span>● Open Institutional Network</span>
                <span className="text-[#CBD5E1]">|</span>
                <span>Any College Can Join</span>
              </div>
              <h3 className="text-lg sm:text-2xl font-extrabold text-[#081C2C] tracking-tight">
                Don't See Your College? Add It for ₹0 in 24-48 Hours!
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                MPC Questions is <b>not restricted to just autonomous colleges or universities</b>. Whether your institution is a <b>Govt or Aided Degree College</b>, <b>Private College / Institute</b>, <b>Autonomous College</b>, or <b>Higher Secondary (+2 Science, Arts, Commerce) College</b>, we will create your dedicated institutional archive with zero setup fee. All you need to do is contact us!
              </p>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1 font-mono text-[10px] sm:text-[11px] text-[#2563EB]">
                <span className="rounded bg-white/90 border border-blue-100 px-2 py-0.5 font-bold shadow-2xs">✓ +2 Junior Colleges</span>
                <span className="rounded bg-white/90 border border-blue-100 px-2 py-0.5 font-bold shadow-2xs">✓ Govt & Private Degree Colleges</span>
                <span className="rounded bg-white/90 border border-blue-100 px-2 py-0.5 font-bold shadow-2xs">✓ Autonomous Colleges</span>
                <span className="rounded bg-white/90 border border-blue-100 px-2 py-0.5 font-bold shadow-2xs">✓ Technical & Professional Institutes</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 sm:gap-3 shrink-0">
              <Link
                to={routes.contact()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-bold text-white shadow-sm hover:bg-[#1D4ED8] transition-all cursor-pointer min-h-[38px]"
              >
                <span>CONTACT US TO ADD COLLEGE</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/docs/colleges/add-your-college"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[38px]"
              >
                <span>READ ONBOARDING GUIDE</span>
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </Page>
  );
}
