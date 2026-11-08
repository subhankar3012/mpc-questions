import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Filter,
  Home,
  RotateCcw,
  Search as SearchIcon,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { CollegeSelector } from "@/components/CollegeSelector";
import { PaperList } from "@/components/PaperRow";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";
import {
  executeSmartSearch,
  getColleges,
  getCourses,
  getExamTypes,
  getSmartSuggestions,
  getYears,
  type SmartSuggestion,
} from "@/services/api";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

const CANONICAL_TAGS = [
  { tag: "#DBMS", name: "Database Management Systems" },
  { tag: "#TC", name: "Theory of Computation" },
  { tag: "#DAA", name: "Design & Analysis of Algorithms" },
  { tag: "#CN", name: "Computer Networks" },
  { tag: "#NM", name: "Numerical Methods" },
  { tag: "#DM", name: "Discrete Mathematics" },
  { tag: "#DS", name: "Data Structures" },
  { tag: "#C", name: "Programming in C" },
];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  // URL state
  const rawQ = params.get("q") ?? "";
  const rawCollege = params.get("college") ?? "";
  const rawCourse = params.get("course") ?? "";
  const rawSem = params.get("sem") ?? "";
  const rawYear = params.get("year") ?? "";
  const rawExam = params.get("exam") ?? "";

  // Local state
  const [searchTerm, setSearchTerm] = useState(rawQ);
  const [selectedCollege, setSelectedCollege] = useState(rawCollege);
  const [selectedCourse, setSelectedCourse] = useState(rawCourse);
  const [selectedSem, setSelectedSem] = useState(rawSem);
  const [selectedYear, setSelectedYear] = useState(rawYear);
  const [selectedExam, setSelectedExam] = useState(rawExam);

  // Suggestions state
  const [suggestions, setSuggestions] = useState<SmartSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [didYouMean, setDidYouMean] = useState<string | undefined>();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsBoxRef = useRef<HTMLDivElement>(null);

  // Search Results state
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<NormalizedError | null>(null);

  // Filter metadata
  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(getCourses);
  const yearsQuery = useQuery(getYears);
  const examTypesQuery = useQuery(getExamTypes);

  usePageMeta(
    rawQ ? `Search: "${rawQ}"` : "Search Question Bank",
    "Smart search across participating college question papers with typo tolerance, paper tags, and academic filters."
  );

  // Sync internal state when URL changes externally
  useEffect(() => {
    setSearchTerm(rawQ);
    setSelectedCollege(rawCollege);
    setSelectedCourse(rawCourse);
    setSelectedSem(rawSem);
    setSelectedYear(rawYear);
    setSelectedExam(rawExam);
  }, [rawQ, rawCollege, rawCourse, rawSem, rawYear, rawExam]);

  // Update URL helper
  const updateUrl = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([key, val]) => {
      if (val && val.trim()) {
        next.set(key, val.trim());
      } else {
        next.delete(key);
      }
    });
    setParams(next, { replace: true });
  };

  // 1. Debounced real-time typeahead suggestions (250ms)
  useEffect(() => {
    const trimmed = searchTerm.trim().replace(/^#/, "");
    if (trimmed.length < 2) {
      setSuggestions([]);
      setDidYouMean(undefined);
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await getSmartSuggestions(trimmed, 6);
        if (!isCancelled) {
          setSuggestions(res.suggestions);
          setDidYouMean(res.didYouMean);
        }
      } catch {
        if (!isCancelled) setSuggestions([]);
      }
    }, 260);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  // 2. Perform server-side search whenever query or filters change
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);

    const semNum = selectedSem ? Number(selectedSem) : undefined;
    const yearNum = selectedYear ? Number(selectedYear) : undefined;

    executeSmartSearch({
      query: searchTerm.trim(),
      collegeId: selectedCollege || undefined,
      course: selectedCourse || undefined,
      semester: semNum,
      year: yearNum,
      examType: selectedExam || undefined,
      pageSize: 40,
    })
      .then((res) => {
        if (!isCancelled) {
          setSearchError(null);
          setPapers(res.papers);
          setTotalCount(res.total);
          if (res.didYouMean) {
            setDidYouMean(res.didYouMean);
          }
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          const normalized = normalizeError(err, "search");
          setSearchError(normalized);
          setPapers([]);
          setTotalCount(0);
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [searchTerm, selectedCollege, selectedCourse, selectedSem, selectedYear, selectedExam]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        suggestionsBoxRef.current &&
        !suggestionsBoxRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleSearchSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    setShowSuggestions(false);
    updateUrl({ q: searchTerm });
  };

  const handleSelectSuggestion = (suggestion: SmartSuggestion) => {
    setSearchTerm(suggestion.text);
    setShowSuggestions(false);
    updateUrl({ q: suggestion.text });
  };

  const applyDidYouMean = (correction: string) => {
    setSearchTerm(correction);
    setDidYouMean(undefined);
    updateUrl({ q: correction });
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedCollege("");
    setSelectedCourse("");
    setSelectedSem("");
    setSelectedYear("");
    setSelectedExam("");
    setParams(new URLSearchParams(), { replace: true });
  };

  const hasActiveFilters = Boolean(
    searchTerm.trim() || selectedCollege || selectedCourse || selectedSem || selectedYear || selectedExam
  );

  return (
    <Page>
      {/* Editorial Header with Universal Navigation */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
            <nav
              className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar"
              aria-label="Breadcrumb"
            >
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">SMART SEARCH</span>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                    navigate(-1);
                  } else {
                    navigate("/");
                  }
                }}
                className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px] sm:min-h-0"
                title="Go back"
              >
                <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>BACK</span>
              </button>

              <Link
                to="/"
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all min-h-[34px] sm:min-h-0"
                title="Go to Home"
              >
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
            </div>
          </div>

          {/* Insignia Tag */}
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-3">
            <BrandLogo variant="symbol" className="h-3.5 w-3.5 sm:h-4 sm:w-4 object-contain" />
            <span>MPC ARCHIVE</span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="text-[#2563EB]">DYNAMIC SMART SEARCH</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
            Search Question Bank
          </h1>
          <p className="mt-1.5 sm:mt-2 max-w-2xl text-xs sm:text-base text-[#4B5563] sm:text-lg leading-relaxed">
            Search with typo tolerance, short forms (e.g. <strong>#DBMS</strong>, <strong>#OS</strong>), course acronyms, and combined academic filters.
          </p>

          {/* SEARCH BOX & TYPEAHEAD */}
          <div className="mt-4 sm:mt-6 relative max-w-3xl">
            <form onSubmit={handleSearchSubmit} className="relative">
              <div className="relative flex items-center">
                <SearchIcon className="absolute left-3.5 sm:left-4 h-4 w-4 sm:h-5 sm:w-5 text-[#667085] pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setShowSuggestions(true);
                    updateUrl({ q: e.target.value });
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search paper name, acronym (DBMS), code, or year (e.g. 2026, Sem 2)..."
                  className="w-full rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white pl-10 sm:pl-12 pr-24 sm:pr-28 py-2.5 sm:py-3.5 text-xs sm:text-base font-medium text-[#081C2C] placeholder:text-[#94A3B8] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setSuggestions([]);
                      setDidYouMean(undefined);
                      updateUrl({ q: undefined });
                    }}
                    className="absolute right-12 sm:right-14 p-1.5 text-[#94A3B8] hover:text-[#081C2C] transition-colors"
                    title="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="absolute right-2 sm:right-2.5 rounded-lg sm:rounded-xl bg-[#2563EB] px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-bold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer min-h-[32px] sm:min-h-0"
                >
                  Search
                </button>
              </div>
            </form>

            {/* TYPEAHEAD SUGGESTIONS POPUP */}
            {showSuggestions && suggestions.length > 0 && (
              <div
                ref={suggestionsBoxRef}
                className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl border border-[#D9DEE5] bg-white p-2 shadow-paper-elevated"
              >
                <div className="px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#667085] border-b border-[#F1F3F5] mb-1">
                  Smart Suggestions
                </div>
                <div className="divide-y divide-[#F1F3F5]">
                  {suggestions.map((s, idx) => (
                    <button
                      key={`${s.text}-${idx}`}
                      type="button"
                      onClick={() => handleSelectSuggestion(s)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left hover:bg-[#F7F7F4] transition-colors group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {s.type === "course" ? (
                          <BookOpen className="h-4 w-4 text-[#2563EB] shrink-0" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-[#2563EB] shrink-0" />
                        )}
                        <div className="truncate">
                          <p className="text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                            {s.text}
                          </p>
                          <p className="text-xs text-[#667085] truncate">{s.courseInfo}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {s.shortTag && (
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-[#2563EB] border border-blue-200">
                            #{s.shortTag}
                          </span>
                        )}
                        <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#2563EB] transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* "DID YOU MEAN" BANNER */}
          {didYouMean && (
            <div className="mt-4 max-w-3xl flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs text-[#081C2C]">
              <Sparkles className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span>
                Did you mean:{" "}
                <button
                  type="button"
                  onClick={() => applyDidYouMean(didYouMean)}
                  className="font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                >
                  {didYouMean}
                </button>
                ?
              </span>
            </div>
          )}

          {/* POPULAR CANONICAL TAGS PILLS */}
          <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-3xl">
            <span className="font-mono text-[11px] sm:text-xs font-semibold text-[#667085] mr-1">
              Popular Tags:
            </span>
            {CANONICAL_TAGS.map(({ tag, name }) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setSearchTerm(tag);
                  setShowSuggestions(false);
                  updateUrl({ q: tag });
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[11px] sm:text-xs font-bold transition-all shadow-2xs cursor-pointer min-h-[30px] sm:min-h-0",
                  searchTerm.toUpperCase() === tag
                    ? "border-[#2563EB] bg-[#2563EB] text-white"
                    : "border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] hover:bg-[#F1F3F5]"
                )}
                title={`Search ${name}`}
              >
                <span>{tag}</span>
              </button>
            ))}
          </div>
        </Container>
      </section>

      {/* FILTER BAR & RESULTS SECTION */}
      <Container className="max-w-7xl py-5 sm:py-12">
        {/* FILTERS PANEL */}
        <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper mb-5 sm:mb-8">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[#D9DEE5] pb-2.5 sm:pb-3 mb-3 sm:mb-4">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#081C2C]">
              <Filter className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#2563EB]" />
              <span>Combined Academic Filters</span>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 font-mono text-[11px] sm:text-xs font-bold text-red-600 hover:text-red-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset All Filters</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {/* 1. College */}
            <div>
              <CollegeSelector
                value={selectedCollege}
                onChange={(val, matchedCol) => {
                  const slugOrId = matchedCol?.slug || val;
                  setSelectedCollege(slugOrId);
                  setSelectedCourse("");
                  updateUrl({ college: slugOrId || undefined, course: undefined });
                }}
                includeAllOption={true}
                allOptionLabel="All Colleges"
                label="College"
                placeholder="All Colleges"
              />
            </div>

            {/* 2. Programme / Course */}
            {/* 2. Programme / Course */}
            <div>
              <label className="block font-mono text-[11px] font-bold text-[#667085] uppercase tracking-wider mb-1">
                Programme
              </label>
              <select
                value={selectedCourse}
                onChange={(e) => {
                  const newCourseSlug = e.target.value;
                  setSelectedCourse(newCourseSlug);
                  const matched = (coursesQuery.data ?? []).find(
                    (c) => c.slug === newCourseSlug || c.id === newCourseSlug
                  );
                  const maxSem = matched?.semesters ?? matched?.durationSemesters ?? 8;
                  const newSem = selectedSem && Number(selectedSem) > maxSem ? "" : selectedSem;
                  if (newSem !== selectedSem) setSelectedSem(newSem);
                  updateUrl({ course: newCourseSlug || undefined, sem: newSem || undefined });
                }}
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-2 text-xs font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="">All Programmes</option>
                {(coursesQuery.data ?? [])
                  .filter((c) => {
                    if (selectedCollege) {
                      const matchedCol = collegesQuery.data?.find(
                        (col) => col.slug === selectedCollege || col.id === selectedCollege
                      );
                      const colMatch = c.collegeId === matchedCol?.id || c.collegeId === selectedCollege;
                      if (!colMatch) return false;
                    }
                    if (selectedSem) {
                      const semNum = Number(selectedSem);
                      const cSem = c.semesters ?? c.durationSemesters ?? 6;
                      if (cSem < semNum) return false;
                    }
                    return true;
                  })
                  .map((c) => (
                    <option key={c.id} value={c.slug || c.id}>
                      {c.code && c.code !== c.name ? `${c.code}: ${c.name}` : c.name} ({c.semesters || 6} Semesters)
                    </option>
                  ))}
              </select>
            </div>

            {/* 3. Semester */}
            <div>
              <label className="block font-mono text-[11px] font-bold text-[#667085] uppercase tracking-wider mb-1">
                Semester
              </label>
              <select
                value={selectedSem}
                onChange={(e) => {
                  setSelectedSem(e.target.value);
                  updateUrl({ sem: e.target.value || undefined });
                }}
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-2 text-xs font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="">All Semesters</option>
                {Array.from(
                  {
                    length: (() => {
                      if (!selectedCourse) return 8;
                      const matched = (coursesQuery.data ?? []).find(
                        (c) => c.slug === selectedCourse || c.id === selectedCourse
                      );
                      return matched?.semesters ?? matched?.durationSemesters ?? 6;
                    })(),
                  },
                  (_, i) => i + 1
                ).map((s) => (
                  <option key={s} value={String(s)}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Year */}
            <div>
              <label className="block font-mono text-[11px] font-bold text-[#667085] uppercase tracking-wider mb-1">
                Exam Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  updateUrl({ year: e.target.value });
                }}
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-2 text-xs font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="">All Years</option>
                {(yearsQuery.data ?? [2026, 2025, 2024, 2023, 2022, 2021]).map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Exam Type */}
            <div>
              <label className="block font-mono text-[11px] font-bold text-[#667085] uppercase tracking-wider mb-1">
                Exam Type
              </label>
              <select
                value={selectedExam}
                onChange={(e) => {
                  setSelectedExam(e.target.value);
                  updateUrl({ exam: e.target.value });
                }}
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-2 text-xs font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="">All Exam Types</option>
                {(examTypesQuery.data ?? ["Regular", "Mid", "Back"]).map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* RESULTS HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9DEE5] pb-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#081C2C]">
              {loading ? "Searching Question Bank..." : `Found ${totalCount} Question Paper${totalCount === 1 ? "" : "s"}`}
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              {searchTerm ? (
                <>
                  Results matching <strong>"{searchTerm}"</strong>
                  {selectedCourse && ` · Programme: ${selectedCourse.toUpperCase()}`}
                  {selectedSem && ` · Sem ${selectedSem}`}
                  {selectedYear && ` · ${selectedYear}`}
                  {selectedExam && ` · ${selectedExam}`}
                </>
              ) : (
                "Displaying all verified question papers in the archive"
              )}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg bg-[#F7F7F4] border border-[#D9DEE5] px-3 py-1 font-mono text-[11px] text-[#667085]">
            <span className="text-[#2563EB]">●</span>
            <span>Priority: Exact → Alias → Prefix → Fuzzy</span>
          </div>
        </div>

        {/* RESULTS BODY */}
        {searchError ? (
          <div className="py-6">
            <ErrorState
              error={searchError}
              context="search"
              onRetry={() => {
                setSearchError(null);
                setSearchTerm((prev) => prev);
              }}
            />
          </div>
        ) : loading ? (
          <div className="space-y-3">
            <PaperRowSkeleton count={5} />
          </div>
        ) : papers.length === 0 ? (
          /* NO RESULTS STATE WITH SMART FALLBACK SUGGESTIONS */
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 sm:p-12 text-center shadow-paper">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 mb-4">
              <SearchIcon className="h-6 w-6" />
            </div>

            <h3 className="text-xl font-bold text-[#081C2C]">
              {searchTerm ? `No results found for "${searchTerm}"` : "No papers match your filters"}
            </h3>

            <p className="mt-2 text-sm text-[#667085] max-w-md mx-auto leading-relaxed">
              We couldn't find any question papers matching your specific criteria. Try searching with a broader term or check for typos.
            </p>

            {/* Smart Fallback Suggestions (Relevant Academic Suggestions) */}
            <div className="mt-8 pt-6 border-t border-[#D9DEE5] max-w-lg mx-auto">
              <p className="font-mono text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-3">
                Try searching for existing papers:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {CANONICAL_TAGS.map(({ tag, name }) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchTerm(tag);
                      updateUrl({ q: tag });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-1.5 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    <Tag className="h-3 w-3 text-[#2563EB]" />
                    <span>{name} ({tag})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Helpful Actions */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear All Filters</span>
                </button>
              )}

              <Link
                to="/upload"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors shadow-2xs"
              >
                <span>Upload Missing Paper</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <PaperList papers={papers} showCollege={!selectedCollege} />
        )}
      </Container>
    </Page>
  );
}
