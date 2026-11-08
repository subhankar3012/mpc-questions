import { ArrowRight, BookOpen, Download, FileUp, HelpCircle, Layers, Search, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { DocSearchModal } from "@/components/docs/DocSearchModal";
import { getPublicDocSectionsWithDocs, type DocSection } from "@/services/docService";

export default function DocsHome() {
  const [sections, setSections] = useState<DocSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    document.title = "Documentation | MPC Questions";
    async function load() {
      try {
        const data = await getPublicDocSectionsWithDocs();
        setSections(data);
      } catch (err) {
        console.warn("[DocsHome] failed to load sections:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <Page className="py-5 sm:py-12">
      <div className="mx-auto w-full max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10">
        {/* Editorial Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-2.5 sm:mb-4">
            <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Archive Knowledge Base</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
            Documentation
          </h1>
          <p className="mt-1.5 sm:mt-3 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
            Everything you need to know about finding, uploading, and using previous-year question
            papers on MPC Questions.
          </p>

          {/* Search Trigger Bar */}
          <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex-1 flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 sm:px-4 sm:py-3 text-left shadow-xs hover:border-[#2563EB] transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm text-[#9CA3AF] group-hover:text-[#6B7280]">
                <Search className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[#6B7280]" />
                <span className="truncate">Search documentation (e.g. upload, zip, syllabi, back exam)...</span>
              </div>
              <kbd className="hidden sm:inline-block rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 font-mono text-[11px] text-[#6B7280]">
                Search
              </kbd>
            </button>
          </div>

          {/* Quick Action Badges */}
          <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-[#4B5563]">
            <span className="text-[#6B7280] font-mono text-[10px] sm:text-[11px]">Popular Guides:</span>
            <Link
              to="/docs/uploading-papers/how-to-upload-a-question-paper"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
            >
              <FileUp className="h-3 w-3 text-[#2563EB]" />
              <span>How to Upload</span>
            </Link>
            <Link
              to="/docs/finding-question-papers/searching-question-papers"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
            >
              <Search className="h-3 w-3 text-[#2563EB]" />
              <span>Searching Papers</span>
            </Link>
            <Link
              to="/docs/downloading-papers/zip-downloads"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
            >
              <Download className="h-3 w-3 text-[#2563EB]" />
              <span>ZIP Downloads</span>
            </Link>
            <Link
              to="/docs/help-and-community/faq"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors min-h-[30px] sm:min-h-0"
            >
              <HelpCircle className="h-3 w-3 text-[#2563EB]" />
              <span>FAQ</span>
            </Link>
          </div>
        </div>

        {/* Content Section Directory */}
        <div className="mt-8 sm:mt-16 border-t border-[#D9DEE5] pt-6 sm:pt-14">
          {loading ? (
            <div className="py-20 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto" />
              <p className="mt-3 font-mono text-xs text-[#6B7280]">Loading documentation...</p>
            </div>
          ) : sections.length === 0 ? (
            <div className="py-16 text-center text-[#6B7280]">
              <BookOpen className="h-10 w-10 text-[#D1D5DB] mx-auto mb-3" />
              <p className="text-base font-bold text-[#081C2C]">No documentation available yet.</p>
              <p className="text-xs text-[#6B7280] mt-1">Please check back shortly.</p>
            </div>
          ) : (
            <div className="space-y-12 sm:space-y-16">
              {sections.map((section) => {
                const docsInSec = section.docs || [];
                if (docsInSec.length === 0) return null;

                return (
                  <section key={section.id} className="scroll-mt-24">
                    {/* Section Header */}
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-[#E5E7EB] pb-3">
                      <div>
                        <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                          {section.title}
                        </h2>
                        {section.description && (
                          <p className="mt-1 text-xs sm:text-sm text-[#4B5563]">
                            {section.description}
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-[#9CA3AF] shrink-0">
                        {docsInSec.length} {docsInSec.length === 1 ? "article" : "articles"}
                      </span>
                    </div>

                    {/* Document Links List (Editorial Style, Not Heavy Cards) */}
                    <div className="mt-4 divide-y divide-[#F1F3F5]">
                      {docsInSec.map((doc) => (
                        <Link
                          key={doc.id}
                          to={`/docs/${section.slug}/${doc.slug}`}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5 px-2 rounded-xl hover:bg-white transition-all"
                        >
                          <div className="space-y-0.5">
                            <h3 className="text-sm sm:text-[15px] font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors flex items-center gap-2">
                              <span>{doc.title}</span>
                            </h3>
                            {doc.description && (
                              <p className="text-xs text-[#6B7280] line-clamp-1 leading-relaxed">
                                {doc.description}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 text-xs font-semibold text-[#2563EB] opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <span>Read guide</span>
                            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {/* Community Footer Banner */}
        <div className="mt-16 rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-xs">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#081C2C]">
              Have a question not covered in the docs?
            </h3>
            <p className="text-xs sm:text-sm text-[#6B7280]">
              Reach out directly to the maintainers or report missing papers from your department.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/contact"
              className="inline-flex h-9 items-center justify-center rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-colors"
            >
              Contact Us
            </Link>
            <Link
              to="/upload"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-[#D9DEE5] bg-white px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] hover:bg-[#F1F3F5] transition-colors"
            >
              Upload Paper
            </Link>
          </div>
        </div>
      </div>

      {/* Live Search Modal */}
      <DocSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </Page>
  );
}
