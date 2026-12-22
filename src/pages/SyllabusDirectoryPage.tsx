import { Home as HomeIcon, Layers, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { Container, Page } from "@/components/Layout";
import { MobileFilterSheet } from "@/components/MobileFilterSheet";
import { ProgressiveLoadMoreButton } from "@/components/ProgressiveFeedFooter";
import { SelectDropdown } from "@/components/SelectDropdown";
import { SyllabusGridSkeleton } from "@/components/Skeletons";
import { SyllabusPostCard } from "@/components/SyllabusPostCard";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useIntersectionSentinel } from "@/hooks/useProgressiveFeed";
import { useQuery } from "@/hooks/useQuery";
import { getCourses } from "@/services/courseService";
import { getSyllabi } from "@/services/syllabusService";
import { cn } from "@/utils/cn";

const PAGE_SIZE = 9;

export default function SyllabusDirectoryPage() {
  const [params, setParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(params.get("q") || "");
  const [selectedLevel, setSelectedLevel] = useState(params.get("level") || "");
  const [selectedCourse, setSelectedCourse] = useState(
    params.get("dept") || params.get("course") || ""
  );
  const [selectedYear, setSelectedYear] = useState(params.get("year") || "");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileDrawerOpen]);

  const coursesQuery = useQuery(() => getCourses({ isActive: true }), []);
  const syllabiQuery = useQuery(
    () =>
      getSyllabi({
        departmentId: selectedCourse || undefined,
      }),
    [selectedCourse]
  );

  const regulationYears = useMemo(() => {
    const set = new Set<string>();
    for (const s of syllabiQuery.data || []) {
      if (s.regulationYear) set.add(String(s.regulationYear));
    }
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [syllabiQuery.data]);

  const filteredSyllabi = useMemo(() => {
    let list = syllabiQuery.data || [];
    if (selectedLevel) {
      list = list.filter((s) => (s.course?.courseTypeId || "UG") === selectedLevel);
    }
    if (selectedYear) {
      list = list.filter((s) => String(s.regulationYear || "") === selectedYear);
    }
    if (!searchTerm.trim()) return list;
    const lc = searchTerm.trim().toLowerCase();
    return list.filter(
      (s) =>
        s.title.toLowerCase().includes(lc) ||
        s.course?.name?.toLowerCase().includes(lc) ||
        s.course?.shortName?.toLowerCase().includes(lc) ||
        s.regulationYear.toLowerCase().includes(lc)
    );
  }, [syllabiQuery.data, selectedLevel, selectedYear, searchTerm]);

  const activeFilterCount = [selectedLevel, selectedCourse, selectedYear].filter(Boolean).length;
  const hasAnyActive = Boolean(searchTerm.trim() || activeFilterCount > 0);
  const isEmptyFilteredSyllabus =
    hasAnyActive &&
    !syllabiQuery.loading &&
    !syllabiQuery.error &&
    filteredSyllabi.length === 0;

  usePageMeta(
    "Course Syllabi | MPC Autonomous College | MPC Questions",
    "Browse and download official CBCS and NEP syllabi for courses offered at MPC Autonomous College, Baripada.",
    undefined,
    { isNoindex: isEmptyFilteredSyllabus }
  );

  // Progressive viewport batching (9 cards per batch, matching QuestionBank)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedLevel, selectedCourse, selectedYear, searchTerm]);

  const visibleSyllabi = useMemo(
    () => filteredSyllabi.slice(0, visibleCount),
    [filteredSyllabi, visibleCount]
  );
  const hasMore = visibleSyllabi.length < filteredSyllabi.length;
  const loadMoreSyllabi = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredSyllabi.length));
  }, [filteredSyllabi.length]);

  const sentinelRef = useIntersectionSentinel({
    enabled: hasMore && !syllabiQuery.loading,
    onLoadMore: loadMoreSyllabi,
  });

  const updateQuery = (level: string, dept: string, year: string, q: string) => {
    const next = new URLSearchParams();
    if (level) next.set("level", level);
    if (dept) next.set("dept", dept);
    if (year) next.set("year", year);
    if (q.trim()) next.set("q", q.trim());
    setParams(next, { replace: true });
  };

  const clearAllFilters = () => {
    setSearchTerm("");
    setSelectedLevel("");
    setSelectedCourse("");
    setSelectedYear("");
    setParams({}, { replace: true });
  };

  const levelOptions = [
    { value: "", label: "All levels" },
    { value: "UG", label: "UG programmes (8 sem)" },
    { value: "PG", label: "PG & diploma (4 / 2 sem)" },
  ];

  const deptOptions = useMemo(
    () => [
      { value: "", label: "All departments" },
      ...(coursesQuery.data || [])
        .filter((c) => !selectedLevel || (c.courseTypeId || "UG") === selectedLevel)
        .map((c) => ({
          value: c.id,
          label: c.name,
          sublabel: c.courseTypeId || "UG",
        })),
    ],
    [coursesQuery.data, selectedLevel]
  );

  const yearOptions = useMemo(
    () => [
      { value: "", label: "All years" },
      ...regulationYears.map((yr) => ({
        value: yr,
        label: yr,
      })),
    ],
    [regulationYears]
  );

  return (
    <Page className="pb-16 bg-[#F7F7F4]">
      {/* Hybrid Intro Header (Dotted Archive Grid + SEO Description, No AI Pill) */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] bg-archive-grid py-6 sm:py-8">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <nav
                className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold text-[#667085]"
                aria-label="Breadcrumb"
              >
                <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors">
                  <HomeIcon className="h-3.5 w-3.5" />
                  <span>HOME</span>
                </Link>
                <span>/</span>
                <span className="font-bold text-[#081C2C]">SYLLABI</span>
              </nav>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Official Course Syllabi
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                Browse and download official CBCS and NEP curriculum syllabi for UG and PG programmes at MPC Autonomous College, Baripada.
              </p>
            </div>

            <Link
              to="/syllabus/upload"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors duration-200"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Upload Syllabus</span>
            </Link>
          </div>
        </Container>
      </section>

      {/* Sticky Search & Filter Bar (Strictly below Navbar z-50 -> z-30) */}
      <div className="sticky top-[58px] sm:top-[68px] z-30 border-b border-[#D9DEE5] bg-white/95 backdrop-blur-md">
        <Container className="py-2 sm:py-3">
          {/* Mobile (<768px): ONE slim 52px row */}
          <div className="flex h-[52px] items-center gap-2 md:hidden">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  updateQuery(selectedLevel, selectedCourse, selectedYear, e.target.value);
                }}
                placeholder="Search syllabus, department, or year..."
                aria-label="Search syllabi"
                className="h-10 w-full rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white pl-9 pr-8 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    updateQuery(selectedLevel, selectedCourse, selectedYear, "");
                  }}
                  aria-label="Clear search query"
                  className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-[6px] text-[#64748B] hover:bg-[#F7F7F4] hover:text-[#0F172A]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors duration-200 cursor-pointer",
                activeFilterCount > 0
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[rgba(8,28,44,0.12)] bg-white text-[#0F172A]"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1D4ED8] px-1 font-mono text-[10px] font-semibold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Desktop (>=768px): Single compact horizontal bar */}
          <div className="hidden md:flex md:items-center md:gap-2">
            <div className="relative min-w-[240px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  updateQuery(selectedLevel, selectedCourse, selectedYear, e.target.value);
                }}
                placeholder="Search syllabus, department, or year..."
                aria-label="Search syllabi"
                className="h-10 w-full rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white pl-9 pr-8 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    updateQuery(selectedLevel, selectedCourse, selectedYear, "");
                  }}
                  aria-label="Clear search query"
                  className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-[6px] text-[#64748B] hover:bg-[#F7F7F4] hover:text-[#0F172A]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="w-[180px] shrink-0">
              <SelectDropdown
                compact
                label="Programme level"
                placeholder="All levels"
                value={selectedLevel}
                options={levelOptions}
                onChange={(val) => {
                  setSelectedLevel(val);
                  setSelectedCourse("");
                  updateQuery(val, "", selectedYear, searchTerm);
                }}
                searchable={false}
              />
            </div>

            <div className="w-[230px] shrink-0">
              <SelectDropdown
                compact
                label="Department"
                placeholder="All departments"
                value={selectedCourse}
                options={deptOptions}
                onChange={(val) => {
                  setSelectedCourse(val);
                  updateQuery(selectedLevel, val, selectedYear, searchTerm);
                }}
                searchable
                sortMode="alpha"
              />
            </div>

            <div className="w-[140px] shrink-0">
              <SelectDropdown
                compact
                label="Regulation year"
                placeholder="All years"
                value={selectedYear}
                options={yearOptions}
                onChange={(val) => {
                  setSelectedYear(val);
                  updateQuery(selectedLevel, selectedCourse, val, searchTerm);
                }}
                searchable={regulationYears.length > 6}
                sortMode="year-desc"
              />
            </div>

            {hasAnyActive && (
              <button
                type="button"
                onClick={clearAllFilters}
                aria-label="Clear all filters"
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-3 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Archive Count Tab Strip */}
          <div className="mt-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Syllabus views">
              <span
                role="tab"
                aria-selected="true"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-[#0F172A] bg-[#0F172A] px-3 text-xs font-medium text-white"
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>All syllabi</span>
              </span>
            </div>
          </div>
        </Container>
      </div>

      {/* Mobile Bottom-Sheet Filters Drawer */}
      <MobileFilterSheet
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="Filter syllabi"
        activeCount={activeFilterCount}
        onReset={() => {
          clearAllFilters();
          setMobileDrawerOpen(false);
        }}
        resetLabel="Reset all"
        applyLabel="Apply filters"
      >
        <SelectDropdown
          inline
          label="Programme level"
          placeholder="All levels"
          value={selectedLevel}
          options={levelOptions}
          onChange={(val) => {
            setSelectedLevel(val);
            setSelectedCourse("");
            updateQuery(val, "", selectedYear, searchTerm);
          }}
          searchable={false}
        />

        <SelectDropdown
          inline
          label="Department"
          placeholder="All departments"
          value={selectedCourse}
          options={deptOptions}
          onChange={(val) => {
            setSelectedCourse(val);
            updateQuery(selectedLevel, val, selectedYear, searchTerm);
          }}
          searchable
          sortMode="alpha"
        />

        <SelectDropdown
          inline
          label="Regulation year"
          placeholder="All years"
          value={selectedYear}
          options={yearOptions}
          onChange={(val) => {
            setSelectedYear(val);
            updateQuery(selectedLevel, selectedCourse, val, searchTerm);
          }}
          searchable={regulationYears.length > 6}
          sortMode="year-desc"
        />
      </MobileFilterSheet>

      {/* Instagram-Style Post Feed (3 columns desktop, 1 full-width column mobile) */}
      <section className="pt-6">
        <Container>
          <AsyncBoundary
            loading={syllabiQuery.loading}
            error={syllabiQuery.error}
            isEmpty={filteredSyllabi.length === 0}
            onRetry={syllabiQuery.retry}
            errorContext="search"
            skeleton={<SyllabusGridSkeleton count={6} />}
            emptyTitle="No syllabi match those filters"
            emptyMessage="Submit an official CBCS or NEP syllabus PDF for your department."
            emptyActionTo="/syllabus/upload"
            emptyActionLabel="Upload syllabus"
            onClearFilters={hasAnyActive ? clearAllFilters : undefined}
            clearFiltersLabel="Reset filters"
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visibleSyllabi.map((s) => (
                <SyllabusPostCard key={s.id} syllabus={s} />
              ))}
            </div>

            <ProgressiveLoadMoreButton
              sentinelRef={sentinelRef}
              hasMore={hasMore}
              loadedCount={visibleSyllabi.length}
              totalCount={filteredSyllabi.length}
              itemLabel="syllabi"
              onLoadMore={loadMoreSyllabi}
            />
            <AdSlot enabled={!syllabiQuery.loading && visibleSyllabi.length > 0} format="horizontal" />
          </AsyncBoundary>
        </Container>
      </section>
    </Page>
  );
}
