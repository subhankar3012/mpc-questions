import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "@/utils/cn";

// Safe SSR / SSG layout effect hook
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

interface Props {
  label: string;
  placeholder?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  searchable?: boolean;
  compact?: boolean;
  inline?: boolean;
  sortMode?: "none" | "alpha" | "year-desc" | "semester-asc";
  className?: string;
  icon?: React.ReactNode;
  clearable?: boolean;
}

function sortDropdownOptions(
  opts: DropdownOption[],
  sortMode: Props["sortMode"] = "none"
): DropdownOption[] {
  if (sortMode === "none" || opts.length <= 1) return opts;
  const pinnedEmpty = opts.filter((o) => o.value === "");
  const rest = opts.filter((o) => o.value !== "");
  const sorted = [...rest].sort((a, b) => {
    if (sortMode === "alpha") {
      return a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true });
    }
    if (sortMode === "year-desc") {
      const na = Number.parseInt(a.value, 10) || Number.parseInt(a.label, 10) || 0;
      const nb = Number.parseInt(b.value, 10) || Number.parseInt(b.label, 10) || 0;
      return nb - na;
    }
    if (sortMode === "semester-asc") {
      const na = Number.parseInt(a.value, 10) || Number.parseInt(a.label.replace(/\D+/g, ""), 10) || 0;
      const nb = Number.parseInt(b.value, 10) || Number.parseInt(b.label.replace(/\D+/g, ""), 10) || 0;
      return na - nb;
    }
    return 0;
  });
  return [...pinnedEmpty, ...sorted];
}

export function SelectDropdown({
  label,
  placeholder = "Select...",
  value,
  options,
  onChange,
  disabled = false,
  searchable,
  compact = false,
  inline = false,
  sortMode = "none",
  className,
  icon,
  clearable = false,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [placement, setPlacement] = useState<"bottom" | "top">("bottom");
  const [maxListHeight, setMaxListHeight] = useState<number>(240);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const dropdownId = useId();

  const sortedOptions = useMemo(
    () => sortDropdownOptions(options, sortMode),
    [options, sortMode]
  );
  const isSearchable = searchable ?? sortedOptions.length >= 8;
  const selectedOption = sortedOptions.find((o) => o.value === value);

  // Filter options if searchable
  const filteredOptions = isSearchable && search.trim()
    ? sortedOptions.filter(
        (o) =>
          o.label.toLowerCase().includes(search.toLowerCase()) ||
          (o.sublabel && o.sublabel.toLowerCase().includes(search.toLowerCase())) ||
          (o.badge && o.badge.toLowerCase().includes(search.toLowerCase())),
      )
    : sortedOptions;

  // Measure available space to decide auto-flip (top vs bottom) and clamp height within container bounds
  const updatePlacement = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

    // Detect closest bounding container (main, card, form, or scrollable container)
    let parentBoundaryBottom = viewportHeight;
    let parentBoundaryTop = 0;
    let parentEl = containerRef.current.parentElement;

    while (parentEl && parentEl !== document.body && parentEl !== document.documentElement) {
      const style = window.getComputedStyle(parentEl);
      const isScrollable =
        style.overflowY === "auto" || style.overflowY === "scroll" || style.overflowY === "hidden";
      const isCardOrMain =
        parentEl.tagName.toLowerCase() === "main" ||
        parentEl.getAttribute("role") === "main" ||
        parentEl.classList.contains("shadow-paper") ||
        parentEl.classList.contains("rounded-2xl") ||
        parentEl.classList.contains("rounded-3xl");

      if (isScrollable || isCardOrMain) {
        const pRect = parentEl.getBoundingClientRect();
        if (pRect.bottom < parentBoundaryBottom && pRect.bottom > rect.bottom) {
          parentBoundaryBottom = pRect.bottom;
        }
        if (pRect.top > parentBoundaryTop && pRect.top < rect.top) {
          parentBoundaryTop = pRect.top;
        }
      }
      parentEl = parentEl.parentElement;
    }

    // Space below trigger inside viewport & container
    const spaceBelowViewport = viewportHeight - rect.bottom - 12;
    const spaceBelowContainer = parentBoundaryBottom - rect.bottom - 10;
    const effectiveSpaceBelow = Math.min(spaceBelowViewport, spaceBelowContainer);

    // Space above trigger inside viewport & container
    const spaceAboveViewport = rect.top - 12;
    const spaceAboveContainer = rect.top - parentBoundaryTop - 10;
    const effectiveSpaceAbove = Math.min(spaceAboveViewport, spaceAboveContainer);

    // Standard dropdown menu height with search bar (~240px-260px)
    const idealMenuHeight = 240;

    // Auto-flip upward if space below is tighter than ideal AND space above offers more room
    const shouldFlipUp =
      effectiveSpaceBelow < idealMenuHeight &&
      (effectiveSpaceAbove > effectiveSpaceBelow || spaceAboveViewport > idealMenuHeight);

    if (shouldFlipUp) {
      setPlacement("top");
      const availableListHeight = Math.max(120, Math.min(240, spaceAboveViewport - 68));
      setMaxListHeight(availableListHeight);
    } else {
      setPlacement("bottom");
      const availableListHeight = Math.max(120, Math.min(240, effectiveSpaceBelow - 68));
      setMaxListHeight(availableListHeight);
    }
  }, []);

  const toggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePlacement();
    }
    setIsOpen((prev) => !prev);
  };

  // Immediate synchronous calculation before paint
  useIsomorphicLayoutEffect(() => {
    if (isOpen) {
      updatePlacement();
    }
  }, [isOpen, updatePlacement]);

  // Recalculate on window resize or outer scroll (never reset when scrolling inside the dropdown list!)
  useEffect(() => {
    if (!isOpen) return;
    const handleReposition = (e: Event) => {
      if (e.type === "scroll" && listboxRef.current && e.target instanceof Node) {
        if (listboxRef.current.contains(e.target) || containerRef.current?.contains(e.target)) {
          return;
        }
      }
      updatePlacement();
    };
    window.addEventListener("resize", handleReposition, { passive: true });
    window.addEventListener("scroll", handleReposition, { passive: true, capture: true });
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, updatePlacement]);

  // Handle outside click to close
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Focus search input and set initial highlight ONLY when menu opens
  useEffect(() => {
    if (isOpen && isSearchable) {
      setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 50);
    }
    if (isOpen) {
      const idx = sortedOptions.findIndex((o) => o.value === value);
      setHighlightedIndex(idx >= 0 ? idx : 0);
    } else {
      setSearch("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Keep highlighted item visible during keyboard navigation
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && listboxRef.current) {
      const activeEl = listboxRef.current.children[highlightedIndex] as HTMLElement;
      if (activeEl && typeof activeEl.scrollIntoView === "function") {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [highlightedIndex, isOpen]);

  useEffect(() => {
    if (isOpen && inline && containerRef.current) {
      const id = window.requestAnimationFrame(() => {
        containerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [isOpen, inline]);

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        updatePlacement();
        setIsOpen(true);
      } else if (e.key === "ArrowDown") {
        setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === "ArrowUp" && isOpen) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
    } else if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const handleListboxKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredOptions[highlightedIndex]) {
        onChange(filteredOptions[highlightedIndex].value);
        setIsOpen(false);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative flex flex-col text-left", isOpen ? "z-50" : "z-10", className)}
    >
      {/* Trigger Button formatted with modern academic aesthetic */}
      <button
        type="button"
        id={dropdownId}
        disabled={disabled}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={compact ? label : undefined}
        aria-labelledby={compact ? undefined : `${dropdownId}-label ${dropdownId}-value`}
        className={cn(
          "group relative flex w-full text-left transition-all duration-150 cursor-pointer",
          compact
            ? "h-10 items-center justify-between gap-2 rounded-[8px] border bg-white px-3 text-xs font-medium"
            : "flex-col justify-center rounded-lg border bg-white px-3.5 py-2",
          disabled
            ? "cursor-not-allowed border-[#D9DEE5] bg-[#F1F3F5]/60 opacity-60 text-[#667085]"
            : isOpen
              ? "border-[#1D4ED8] ring-2 ring-blue-500/15 bg-white shadow-xs"
              : "border-[rgba(8,28,44,0.12)] hover:border-[#CBD5E1] hover:bg-[#F7F7F4] active:bg-[#F1F3F5]",
        )}
      >
        {compact ? (
          <>
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              {icon && <span className="shrink-0 text-[#64748B]">{icon}</span>}
              <span
                id={`${dropdownId}-value`}
                className={cn(
                  "truncate text-xs",
                  selectedOption && selectedOption.value !== ""
                    ? "font-medium text-[#0F172A]"
                    : "font-medium text-[#475569]",
                )}
              >
                {selectedOption ? selectedOption.label : placeholder}
              </span>
            </div>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                disabled
                  ? "text-[#94A3B8]"
                  : isOpen
                    ? "rotate-180 text-[#1D4ED8]"
                    : "text-[#64748B] group-hover:text-[#0F172A]",
              )}
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            {/* Label */}
            <div className="flex items-center justify-between">
              <span
                id={`${dropdownId}-label`}
                className={cn(
                  "text-[10px] font-bold uppercase tracking-wider transition-colors",
                  disabled
                    ? "text-ink-faint"
                    : isOpen
                      ? "text-academic-blue"
                      : "text-ink-muted group-hover:text-ink-secondary",
                )}
              >
                {label}
              </span>
              {clearable && value && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange("");
                  }}
                  className="text-ink-faint hover:text-ink -mr-1 p-0.5 rounded transition-colors"
                  title="Clear selection"
                >
                  <X className="h-3 w-3" />
                </span>
              )}
            </div>

            {/* Selected Value & Chevron */}
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 truncate">
                {icon && <span className="shrink-0 text-ink-muted">{icon}</span>}
                <span
                  id={`${dropdownId}-value`}
                  className={cn(
                    "truncate text-[13.5px] font-semibold tracking-tight",
                    selectedOption ? "text-ink" : "text-ink-faint font-normal",
                  )}
                >
                  {selectedOption ? selectedOption.label : placeholder}
                </span>
              </div>

              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-200",
                  disabled
                    ? "text-ink-faint"
                    : isOpen
                      ? "rotate-180 text-academic-blue"
                      : "text-ink-muted group-hover:text-ink",
                )}
                aria-hidden="true"
              />
            </div>
          </>
        )}
      </button>

      {/* Dropdown Menu: Inline accordion inside mobile sheets OR floating popover on desktop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={inline ? { opacity: 0, y: -4 } : { opacity: 0, y: placement === "top" ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={inline ? { opacity: 0, y: -4 } : { opacity: 0, y: placement === "top" ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className={cn(
              inline
                ? "mt-1.5 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4]/70 p-1.5 shadow-xs"
                : "absolute left-0 z-50 w-full min-w-[220px] rounded-xl border border-[#D9DEE5] bg-white p-1.5 shadow-2xl",
              !inline &&
                (placement === "top"
                  ? "bottom-[calc(100%+6px)] origin-bottom"
                  : "top-[calc(100%+6px)] origin-top"),
            )}
            onKeyDown={handleListboxKeyDown}
          >
            {/* Search filter if enabled */}
            {isSearchable && (
              <div className="relative mb-1.5 border-b border-line pb-1.5 px-1 pt-0.5">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setHighlightedIndex(0);
                  }}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full rounded-md bg-surface-soft pl-7 pr-3 py-1 text-xs text-ink placeholder:text-ink-faint focus:outline-none focus:ring-1 focus:ring-academic-blue"
                />
              </div>
            )}

            {/* Options list */}
            <ul
              ref={listboxRef}
              role="listbox"
              aria-labelledby={`${dropdownId}-label`}
              style={{ maxHeight: `${inline ? 210 : maxListHeight}px` }}
              className="overflow-y-auto overscroll-contain py-0.5 space-y-0.5 scrollbar-thin"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3 py-2 text-center text-xs text-ink-muted">
                  No matching options
                </li>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <li
                      key={opt.value}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={cn(
                        "group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                        isSelected
                          ? "bg-blue-50 text-academic-blue font-semibold"
                          : isHighlighted
                            ? "bg-surface-soft text-ink"
                            : "text-ink hover:bg-surface-soft",
                      )}
                    >
                      <div className="flex flex-col min-w-0 pr-2">
                        <span className="truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span
                            className={cn(
                              "truncate text-[10.5px]",
                              isSelected ? "text-academic-blue/80" : "text-ink-muted",
                            )}
                          >
                            {opt.sublabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="rounded bg-surface-soft px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-academic-blue shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
