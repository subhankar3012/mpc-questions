import { ArrowRight, FileText, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { paperUrl } from "@/lib/format";
import { searchQuestions } from "@/services/api";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

type Props = {
  size?: "hero" | "compact";
  initialValue?: string;
  autoFocus?: boolean;
  className?: string;
  onNavigate?: () => void;
  suggestions?: boolean;
  placeholder?: string;
};

export function SearchBar({
  size = "compact",
  initialValue = "",
  autoFocus,
  className,
  onNavigate,
  suggestions = true,
  placeholder = "Search question papers...",
}: Props) {
  const [q, setQ] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<QuestionPaper[]>([]);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQ(initialValue);
  }, [initialValue]);

  useEffect(() => {
    if (!suggestions || q.trim().length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      searchQuestions(q)
        .then((r) => !cancelled && setResults(r.slice(0, 5)))
        .catch(() => !cancelled && setResults([]));
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, suggestions]);

  const go = (path: string) => {
    setFocused(false);
    onNavigate?.();
    navigate(path);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (active >= 0 && results[active]) return go(paperUrl(results[active]));
    if (!q.trim()) return;
    go(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const open = focused && results.length > 0;

  return (
    <div
      ref={wrap}
      className={cn("relative w-full", className)}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) setFocused(false);
      }}
    >
      <form role="search" onSubmit={submit}>
        <div
          className={cn(
            "flex items-center rounded-md border bg-white transition-colors",
            focused ? "border-brand ring-1 ring-brand" : "border-line-strong",
            size === "hero" ? "h-11 px-3 text-sm" : "h-9 px-2.5 text-xs",
          )}
        >
          <Search className={cn("shrink-0 text-muted mr-2", size === "hero" ? "h-4 w-4" : "h-3.5 w-3.5")} aria-hidden />
          <label htmlFor={listId + "-input"} className="sr-only">
            Search question papers
          </label>
          <input
            id={listId + "-input"}
            type="search"
            value={q}
            autoFocus={autoFocus}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(-1);
            }}
            onFocus={() => setFocused(true)}
            onKeyDown={(e) => {
              if (!open) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, -1));
              } else if (e.key === "Escape") setFocused(false);
            }}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="grid h-5 w-5 shrink-0 place-items-center rounded text-muted hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>

      {/* Instant Suggestions Dropdown */}
      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-md border border-line bg-white shadow-md"
        >
          <ul className="divide-y divide-line py-1 text-xs">
            {results.map((r, i) => (
              <li
                key={r.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={active === i}
                onMouseDown={() => go(paperUrl(r))}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 px-3 py-2 transition-colors",
                  active === i ? "bg-brand-soft text-brand" : "hover:bg-black/5 text-ink",
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-3.5 w-3.5 text-muted shrink-0" />
                  <div className="truncate">
                    <span className="font-semibold">{r.subject}</span>
                    <span className="text-muted ml-1.5 font-normal">
                      ({r.college} · {r.course} · Sem {r.semester} · {r.year})
                    </span>
                  </div>
                </div>
                <ArrowRight className="h-3 w-3 text-muted shrink-0" />
              </li>
            ))}
          </ul>
          <div className="border-t border-line bg-[#fbfaf6] px-3 py-1.5 text-right">
            <button
              type="button"
              onMouseDown={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}
              className="text-[11px] font-semibold text-brand hover:underline"
            >
              See all results for “{q}” →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
