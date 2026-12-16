import { ArrowUpRight, BookOpen, FileText, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import {
  expandAcademicShortcut,
  getAvailableFacets,
  getSearchSuggestions,
  type AvailableFacetsBundle,
  type SearchSuggestion,
} from "@/services/questionPaperService";
import { cn } from "@/utils/cn";

export interface UnifiedFilterValues {
  q: string;
  department: string; // UUID or slug
  course: string;
  semester: string; // numeric string e.g. "1"
  subject: string;
  year: string; // numeric string e.g. "2025"
  examType: string;
}

export const EMPTY_UNIFIED_FILTERS: UnifiedFilterValues = {
  q: "",
  department: "",
  course: "",
  semester: "",
  subject: "",
  year: "",
  examType: "",
};

interface UnifiedFilterBarProps {
  values: UnifiedFilterValues;
  onChange: (next: UnifiedFilterValues) => void;
  facets?: AvailableFacetsBundle;
  onSubmit?: () => void;
  className?: string;
}

/**
 * Ultra-compact single-row Search & 4-Filter bar:
 * - Mobile (<768px): single 52px row with search + Filters drawer pill
 * - Desktop (>=768px): single horizontal row with Search + 4 inline selects
 */
export function UnifiedFilterBar({
  values,
  onChange,
  facets: externalFacets,
  onSubmit,
  className,
}: UnifiedFilterBarProps) {
  const [loadedFacets, setLoadedFacets] = useState<AvailableFacetsBundle | null>(null);
  const facets = externalFacets || loadedFacets;
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<SearchSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Decoupled local typing state (never updates URL ?q= on every keystroke)
  const [draftQuery, setDraftQuery] = useState(values.q);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInputFocusedRef = useRef(false);

  useEffect(() => {
    if (!isInputFocusedRef.current || values.q === "") {
      setDraftQuery(values.q);
    }
  }, [values.q]);

  useEffect(() => {
    return () => {
      if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    };
  }, []);

  const commitSearch = useCallback(
    (rawValue: string) => {
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
        commitTimerRef.current = null;
      }
      const nextTrimmed = rawValue.trim();
      const currentTrimmed = values.q.trim();
      if (nextTrimmed !== currentTrimmed) {
        onChange({ ...values, q: nextTrimmed });
      }
    },
    [onChange, values]
  );

  const handleDraftChange = (nextVal: string) => {
    setDraftQuery(nextVal);
    setSuggestionsOpen(true);
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    commitTimerRef.current = setTimeout(() => {
      commitSearch(nextVal);
    }, 500);
  };

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleDocClick);
    return () => document.removeEventListener("mousedown", handleDocClick);
  }, []);

  // Layer 1 instant local shortcut expansion + debounced RPC suggestions with AbortController
  const shortcut = useMemo(() => expandAcademicShortcut(draftQuery), [draftQuery]);

  const localDeptMatches = useMemo<SearchSuggestion[]>(() => {
    const clean = draftQuery.trim().toLowerCase();
    const exp = shortcut.expanded.toLowerCase();
    if (clean.length < 2 || !facets?.departments) return [];
    return facets.departments
      .filter(
        (d) =>
          d.name.toLowerCase().includes(clean) ||
          (exp && d.name.toLowerCase().includes(exp))
      )
      .slice(0, 2)
      .map((d) => ({
        kind: "department",
        label: d.name,
        sublabel: `${d.programLevel}`,
        slug: d.slug,
        departmentSlug: d.slug,
      }));
  }, [draftQuery, shortcut.expanded, facets?.departments]);

  useEffect(() => {
    const trimmed = draftQuery.trim();
    if (trimmed.length < 2) {
      setRemoteSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    setLoadingSuggestions(true);

    const timer = setTimeout(async () => {
      const items = await getSearchSuggestions(trimmed, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteSuggestions(items);
        setLoadingSuggestions(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draftQuery]);

  const mergedSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const combined: SearchSuggestion[] = [];
    for (const item of [...remoteSuggestions, ...localDeptMatches]) {
      const key = `${item.kind}:${item.slug}`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    }
    return combined.slice(0, 5);
  }, [remoteSuggestions, localDeptMatches]);

  const showPopover =
    suggestionsOpen &&
    draftQuery.trim().length >= 2 &&
    (shortcut.didExpand || mergedSuggestions.length > 0 || loadingSuggestions);

  const renderSuggestionsPopover = () => {
    if (!showPopover) return null;
    const deptItems = mergedSuggestions.filter((s) => s.kind === "department");
    const paperItems = mergedSuggestions.filter((s) => s.kind === "paper");

    return (
      <div
        role="listbox"
        aria-label="Search recommendations"
        className="absolute left-0 right-0 top-[calc(100%+6px)] z-[var(--z-dropdown,40)] overflow-hidden rounded-[12px] border border-[rgba(8,28,44,0.12)] bg-white shadow-lg"
      >
        {shortcut.didExpand && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(8,28,44,0.08)] bg-[#F7F7F4] px-3 py-2">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              <Sparkles className="h-3 w-3 text-[#1D4ED8]" strokeWidth={1.5} />
              <span>Expanded:</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftQuery(shortcut.expanded);
                commitSearch(shortcut.expanded);
                setSuggestionsOpen(false);
              }}
              className="rounded-[6px] border border-[rgba(8,28,44,0.12)] bg-white px-2 py-0.5 text-xs font-medium text-[#1D4ED8] hover:border-[#1D4ED8] cursor-pointer"
            >
              {shortcut.expanded}
            </button>
          </div>
        )}

        {deptItems.length > 0 && (
          <div className="border-b border-[rgba(8,28,44,0.08)] py-1">
            <p className="px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Departments
            </p>
            {deptItems.map((dept) => (
              <button
                key={`dept-${dept.slug}`}
                type="button"
                onClick={() => {
                  onChange({
                    ...values,
                    department: dept.departmentSlug || dept.slug,
                    q: "",
                    semester: "",
                  });
                  setSuggestionsOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#F7F7F4] cursor-pointer"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#64748B]" strokeWidth={1.5} />
                  <span className="truncate font-medium text-[#0F172A]">{dept.label}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#64748B]">{dept.sublabel}</span>
              </button>
            ))}
          </div>
        )}

        {paperItems.length > 0 && (
          <div className="py-1">
            <p className="px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              Direct question papers
            </p>
            {paperItems.map((paper) => (
              <Link
                key={`paper-${paper.slug}`}
                to={`/questions/${encodeURIComponent(paper.slug)}`}
                onClick={() => setSuggestionsOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#F7F7F4]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" strokeWidth={1.5} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-[#0F172A]">{paper.label}</span>
                    <span className="block truncate font-mono text-[11px] text-[#64748B]">{paper.sublabel}</span>
                  </span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#64748B]" strokeWidth={1.5} />
              </Link>
            ))}
          </div>
        )}

        {loadingSuggestions && mergedSuggestions.length === 0 && (
          <div className="px-3 py-2.5 text-xs text-[#64748B]">Searching archive...</div>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (externalFacets) return;
    let active = true;
    getAvailableFacets().then((data) => {
      if (active) setLoadedFacets(data);
    });
    return () => {
      active = false;
    };
  }, [externalFacets]);

  const selectedDeptObj = useMemo(() => {
    if (!facets || !values.department) return undefined;
    const lc = values.department.toLowerCase();
    return facets.departments.find((d) => d.id === values.department || d.slug.toLowerCase() === lc);
  }, [facets, values.department]);

  const selectedDeptId = selectedDeptObj?.id || "";
  const selectedDeptSlug = selectedDeptObj?.slug || "";

  // Adaptive semesters: UG 1-8, PG 1-4, PGDCA 1-2
  const semesterOptions = useMemo(() => {
    if (!facets) return [];
    const relevant = selectedDeptId
      ? facets.semesters.filter((s) => s.departmentId === selectedDeptId)
      : facets.semesters;
    const bySem = new Map<number, number>();
    for (const s of relevant) {
      bySem.set(s.semester, (bySem.get(s.semester) || 0) + s.count);
    }
    return Array.from(bySem.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([sem, count]) => ({ semester: sem, count }));
  }, [facets, selectedDeptId]);

  const activeFilterCount = [
    values.department,
    values.semester,
    values.year,
    values.examType,
  ].filter(Boolean).length;

  const hasAnyActive = Boolean(values.q || activeFilterCount > 0);

  const deptDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All departments" },
      ...(facets?.departments || []).map((d) => ({
        value: d.slug,
        label: d.name,
        sublabel: d.programLevel,
      })),
    ],
    [facets?.departments]
  );

  const semDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All semesters" },
      ...semesterOptions.map((s) => ({
        value: String(s.semester),
        label: `Sem ${s.semester}`,
      })),
    ],
    [semesterOptions]
  );

  const yearDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All years" },
      ...(facets?.years || []).map((y) => ({
        value: String(y.year),
        label: String(y.year),
        badge: String(y.count),
      })),
    ],
    [facets?.years]
  );

  const examTypeDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All exam types" },
      ...(facets?.examTypes || []).map((t) => ({
        value: t.name,
        label: t.name,
      })),
    ],
    [facets?.examTypes]
  );

  const handleSelectChange = (key: keyof UnifiedFilterValues, nextVal: string) => {
    const next: UnifiedFilterValues = { ...values, [key]: nextVal };
    if (key === "department") {
      next.course = "";
      next.semester = "";
      next.subject = "";
    }
    onChange(next);
  };

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSuggestionsOpen(false);
          commitSearch(draftQuery);
          onSubmit?.();
        }}
        className={cn("w-full", className)}
        aria-label="Filter and search MPC question papers"
      >
        <div ref={searchBoxRef} className="relative">
        {/* Mobile (<768px): ONE slim 52px row */}
        <div className="flex h-[52px] items-center gap-2 md:hidden">
          <div className="relative flex flex-1 items-center overflow-hidden rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white focus-within:border-[#1D4ED8]">
            <input
              type="search"
              value={draftQuery}
              onFocus={() => {
                isInputFocusedRef.current = true;
                setSuggestionsOpen(true);
              }}
              onBlur={() => {
                isInputFocusedRef.current = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSuggestionsOpen(false);
              }}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder="Search subject, code, or topic..."
              aria-label="Search question papers"
              className="h-10 min-w-0 flex-1 bg-transparent pl-3 pr-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
            />
            {draftQuery && (
              <button
                type="button"
                onClick={() => {
                  setDraftQuery("");
                  commitSearch("");
                }}
                aria-label="Clear search query"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] text-[#64748B] hover:bg-[#F7F7F4] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search papers"
              title="Search papers"
              className="grid h-10 w-10 shrink-0 place-items-center border-l border-[rgba(8,28,44,0.12)] text-[#0F172A] transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F7F7F4] hover:text-[#1D4ED8] cursor-pointer"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
            </button>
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

        {/* Desktop (>=768px): Single compact horizontal row */}
        <div className="hidden md:flex md:items-center md:gap-2">
          <div className="relative flex min-w-[220px] flex-[1.4] items-center overflow-hidden rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white transition-colors duration-200 focus-within:border-[#1D4ED8]">
            <input
              type="search"
              value={draftQuery}
              onFocus={() => {
                isInputFocusedRef.current = true;
                setSuggestionsOpen(true);
              }}
              onBlur={() => {
                isInputFocusedRef.current = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSuggestionsOpen(false);
              }}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder="Search subject, paper code, or topic..."
              aria-label="Search question papers"
              className="h-10 min-w-0 flex-1 bg-transparent pl-3.5 pr-2 text-xs font-medium text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
            />
            {draftQuery && (
              <button
                type="button"
                onClick={() => {
                  setDraftQuery("");
                  commitSearch("");
                }}
                aria-label="Clear search query"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] text-[#64748B] hover:bg-[#F7F7F4] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search papers"
              title="Search papers"
              className="grid h-10 w-10 shrink-0 place-items-center border-l border-[rgba(8,28,44,0.12)] text-[#0F172A] transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F7F7F4] hover:text-[#1D4ED8] cursor-pointer"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex-1 min-w-[180px]">
            <SelectDropdown
              label="Department"
              placeholder="All departments"
              value={selectedDeptSlug}
              options={deptDropdownOptions}
              onChange={(val) => handleSelectChange("department", val)}
              compact
              searchable
              sortMode="alpha"
            />
          </div>

          <div className="w-[140px] shrink-0">
            <SelectDropdown
              label="Semester"
              placeholder="All semesters"
              value={values.semester}
              options={semDropdownOptions}
              onChange={(val) => handleSelectChange("semester", val)}
              compact
              searchable={false}
              sortMode="semester-asc"
            />
          </div>

          <div className="w-[125px] shrink-0">
            <SelectDropdown
              label="Exam year"
              placeholder="All years"
              value={values.year}
              options={yearDropdownOptions}
              onChange={(val) => handleSelectChange("year", val)}
              compact
              searchable
              sortMode="year-desc"
            />
          </div>

          <div className="w-[150px] shrink-0">
            <SelectDropdown
              label="Exam type"
              placeholder="All exam types"
              value={values.examType}
              options={examTypeDropdownOptions}
              onChange={(val) => handleSelectChange("examType", val)}
              compact
              searchable={false}
              sortMode="alpha"
            />
          </div>

          {hasAnyActive && (
            <button
              type="button"
              onClick={() => onChange(EMPTY_UNIFIED_FILTERS)}
              aria-label="Reset all filters"
              title="Reset filters"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-3 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors duration-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Reset</span>
            </button>
          )}
        </div>
        {renderSuggestionsPopover()}
        </div>
      </form>

      {/* Mobile Filters Drawer Modal */}
      <Modal
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="Filter question papers"
      >
        <div className="space-y-4">
          <SelectDropdown
            label="Department (UG / PG)"
            placeholder="All departments"
            value={selectedDeptSlug}
            options={deptDropdownOptions}
            onChange={(val) => handleSelectChange("department", val)}
            searchable
            sortMode="alpha"
          />

          <SelectDropdown
            label="Semester"
            placeholder="All semesters"
            value={values.semester}
            options={semDropdownOptions}
            onChange={(val) => handleSelectChange("semester", val)}
            searchable={false}
            sortMode="semester-asc"
          />

          <div className="grid grid-cols-2 gap-3">
            <SelectDropdown
              label="Exam year"
              placeholder="All years"
              value={values.year}
              options={yearDropdownOptions}
              onChange={(val) => handleSelectChange("year", val)}
              searchable
              sortMode="year-desc"
            />

            <SelectDropdown
              label="Exam type"
              placeholder="All types"
              value={values.examType}
              options={examTypeDropdownOptions}
              onChange={(val) => handleSelectChange("examType", val)}
              searchable={false}
              sortMode="alpha"
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[rgba(8,28,44,0.08)] pt-4">
            <button
              type="button"
              onClick={() => {
                onChange(EMPTY_UNIFIED_FILTERS);
                setMobileDrawerOpen(false);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-4 text-xs font-medium text-[#475569] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-[8px] bg-[#0F172A] px-5 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors duration-200 cursor-pointer"
            >
              Show results
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
