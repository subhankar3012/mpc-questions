import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { searchPublicDocs, type DocSection, type DocSummary } from "@/services/docService";

interface DocSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResult {
  doc: DocSummary;
  section: DocSection;
  snippet: string;
}

export function DocSearchModal({ isOpen, onClose }: DocSearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    } else {
      setQuery("");
      setResults([]);
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const matches = await searchPublicDocs(query);
        setResults(matches);
      } catch (err) {
        console.warn("[DocSearch] error:", err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const handleSelect = (r: SearchResult) => {
    onClose();
    navigate(`/docs/${r.section.slug}/${r.doc.slug}`);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 sm:pt-20">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-2xs"
          onClick={onClose}
        />

        {/* Dialog Box */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -10 }}
          className="relative z-10 w-full max-w-xl rounded-2xl border border-[#D9DEE5] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        >
          {/* Search Input Bar */}
          <div className="flex items-center gap-3 border-b border-[#E5E7EB] px-4 py-3 bg-[#F9FAFB]">
            <Search className="h-5 w-5 text-[#6B7280] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentation (e.g. upload, pdf download, syllabus)..."
              className="flex-1 bg-transparent text-sm text-[#081C2C] placeholder:text-[#9CA3AF] focus:outline-hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-[#9CA3AF] hover:text-[#081C2C] p-1"
                aria-label="Clear query"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-block rounded border border-[#D9DEE5] bg-white px-2 py-0.5 font-mono text-[10px] text-[#6B7280]">
              ESC
            </kbd>
          </div>

          {/* Results List */}
          <div className="flex-1 overflow-y-auto p-2 divide-y divide-[#F1F3F5]">
            {loading && (
              <div className="py-8 text-center text-xs text-[#6B7280] flex items-center justify-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
                <span>Searching documentation...</span>
              </div>
            )}

            {!loading && query && results.length === 0 && (
              <div className="py-12 text-center">
                <BookOpen className="h-8 w-8 text-[#D1D5DB] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#374151]">No documentation found</p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Try broader keywords like "upload", "download", or "course".
                </p>
              </div>
            )}

            {!loading && !query && (
              <div className="p-4 text-xs text-[#6B7280] text-center">
                Type keywords above to search all guides, academic rules, and FAQs.
              </div>
            )}

            {!loading &&
              results.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelect(r)}
                  className="w-full text-left p-3 rounded-xl hover:bg-[#F8FAFC] transition-colors flex items-start justify-between gap-3 group cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-md">
                        {r.section.title}
                      </span>
                      <h4 className="text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors truncate">
                        {r.doc.title}
                      </h4>
                    </div>
                    {r.snippet && (
                      <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed">
                        {r.snippet}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#9CA3AF] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0 mt-2" />
                </button>
              ))}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
