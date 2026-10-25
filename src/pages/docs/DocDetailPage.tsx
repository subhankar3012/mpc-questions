import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Home,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { AdBanner } from "@/components/AdBanner";
import { DocBlockRenderer } from "@/components/docs/DocBlockRenderer";
import { DocSearchModal } from "@/components/docs/DocSearchModal";
import { DocTOC } from "@/components/docs/DocTOC";
import {
  getPublicDocBySlug,
  type Doc,
  type DocSection,
  type DocSummary,
} from "@/services/docService";

export default function DocDetailPage() {
  const { sectionSlug = "", docSlug = "" } = useParams();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<Doc | null>(null);
  const [section, setSection] = useState<DocSection | null>(null);
  const [prevDoc, setPrevDoc] = useState<DocSummary | null>(null);
  const [nextDoc, setNextDoc] = useState<DocSummary | null>(null);
  const [allSections, setAllSections] = useState<DocSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    async function load() {
      try {
        // If docSlug is missing, check shortcuts or redirect to first doc in section
        if (sectionSlug && !docSlug) {
          const res = await getPublicDocBySlug(sectionSlug, "");
          if (res.doc && res.section) {
            navigate(`/docs/${res.section.slug}/${res.doc.slug}`, { replace: true });
            return;
          }
          const sec = res.allSections.find((s) => s.slug === sectionSlug);
          if (sec && sec.docs && sec.docs.length > 0) {
            navigate(`/docs/${sectionSlug}/${sec.docs[0].slug}`, { replace: true });
            return;
          }
        }

        const res = await getPublicDocBySlug(sectionSlug, docSlug);
        if (!isMounted) return;

        // Canonicalize URL if requested slug was a legacy alias or redirect
        if (
          res.doc &&
          res.section &&
          (res.section.slug !== sectionSlug || res.doc.slug !== docSlug)
        ) {
          navigate(`/docs/${res.section.slug}/${res.doc.slug}`, { replace: true });
          return;
        }

        setDoc(res.doc);
        setSection(res.section);
        setPrevDoc(res.prevDoc);
        setNextDoc(res.nextDoc);
        setAllSections(res.allSections);

        if (res.doc) {
          document.title = `${res.doc.title} | MPC Questions Docs`;
        } else {
          document.title = "Document Not Found | MPC Questions";
        }
      } catch (err) {
        console.warn("[DocDetailPage] error loading document:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    load();

    return () => {
      isMounted = false;
    };
  }, [sectionSlug, docSlug, navigate]);

  if (loading) {
    return (
      <Page className="py-16">
        <Container>
          <div className="py-20 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto" />
            <p className="mt-3 font-mono text-xs text-[#6B7280]">Loading documentation...</p>
          </div>
        </Container>
      </Page>
    );
  }

  if (!doc || !section) {
    return (
      <Page className="py-16">
        <Container>
          <div className="max-w-md mx-auto text-center py-16">
            <BookOpen className="h-10 w-10 text-[#D1D5DB] mx-auto mb-3" />
            <h1 className="text-xl font-bold text-[#081C2C]">Document Not Found</h1>
            <p className="mt-2 text-xs sm:text-sm text-[#6B7280]">
              The requested article may have been moved, renamed, or is currently unpublished.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/docs"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-colors"
              >
                Back to Docs
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page className="py-6 sm:py-10">
      <Container>
        {/* Mobile Navigation Header & Toggle */}
        <div className="lg:hidden mb-6 flex items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-semibold text-[#081C2C] shadow-xs hover:bg-[#F9FAFB]"
          >
            <Menu className="h-4 w-4" />
            <span>Guide Index ({section.title})</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#D9DEE5] bg-white text-[#6B7280] hover:text-[#081C2C]"
            aria-label="Search docs"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Column Layout: Left Nav | Center Content | Right TOC */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* ========================================================
              LEFT COLUMN: Navigation Sidebar (Desktop)
             ======================================================== */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-3 space-y-6">
            {/* Search quick button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs text-[#6B7280] shadow-xs hover:border-[#2563EB] hover:text-[#081C2C] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                <span>Search docs...</span>
              </div>
              <kbd className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                Ctrl+K
              </kbd>
            </button>

            {/* Tree Sections */}
            <nav className="space-y-6" aria-label="Documentation sections">
              {allSections.map((sec) => {
                const isCurrentSec = sec.id === section.id;
                const docsInSec = sec.docs || [];

                return (
                  <div key={sec.id} className="space-y-2">
                    <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      {sec.title}
                    </h3>

                    <ul className="space-y-1 text-xs pl-2 border-l border-[#E5E7EB]">
                      {docsInSec.map((d) => {
                        const isCurrentDoc = d.slug === doc.slug && isCurrentSec;
                        return (
                          <li key={d.id}>
                            <Link
                              to={`/docs/${sec.slug}/${d.slug}`}
                              className={`block py-1.5 px-2 rounded-lg transition-colors leading-snug ${
                                isCurrentDoc
                                  ? "bg-blue-50 text-[#2563EB] font-bold border-l-2 border-[#2563EB] -ml-[9px]"
                                  : "text-[#4B5563] hover:text-[#081C2C] hover:bg-[#F9FAFB]"
                              }`}
                            >
                              {d.title}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </nav>
          </aside>

          {/* ========================================================
              CENTER COLUMN: Main Content
             ======================================================== */}
          <main className="lg:col-span-6 min-w-0 space-y-6">
            {/* Breadcrumb Navigation */}
            <nav className="flex items-center gap-1.5 text-xs text-[#6B7280] font-medium">
              <Link to="/" className="hover:text-[#081C2C] flex items-center gap-1">
                <Home className="h-3 w-3" />
                <span>Home</span>
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
              <Link to="/docs" className="hover:text-[#081C2C]">
                Docs
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
              <span className="text-[#2563EB]">{section.title}</span>
            </nav>

            {/* Article Header */}
            <div className="border-b border-[#E5E7EB] pb-5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-md">
                {section.title}
              </span>

              <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C] leading-snug">
                {doc.title}
              </h1>

              {doc.description && (
                <p className="mt-2 text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  {doc.description}
                </p>
              )}

              {doc.updated_at && (
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#9CA3AF] font-mono">
                  <Calendar className="h-3 w-3" />
                  <span>
                    Updated: {new Date(doc.updated_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
              )}
            </div>

            {/* Block-Rendered Body */}
            <article className="pt-2">
              <DocBlockRenderer blocks={doc.content} />
            </article>

            {/* In-Article Editorial Advertisement */}
            <AdBanner variant="in-article" className="my-8" />

            {/* Bottom Previous / Next Navigation Cards */}
            <div className="mt-12 pt-8 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 gap-4">
              {prevDoc ? (
                <Link
                  to={`/docs/${allSections.find((s) => s.id === prevDoc.section_id)?.slug || section.slug}/${prevDoc.slug}`}
                  className="group flex flex-col p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] hover:shadow-xs transition-all text-left"
                >
                  <span className="flex items-center gap-1 text-[11px] font-mono text-[#6B7280] group-hover:text-[#2563EB]">
                    <ArrowLeft className="h-3 w-3 group-hover:-translate-x-0.5 transition-transform" />
                    <span>Previous Guide</span>
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] line-clamp-1">
                    {prevDoc.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}

              {nextDoc && (
                <Link
                  to={`/docs/${allSections.find((s) => s.id === nextDoc.section_id)?.slug || section.slug}/${nextDoc.slug}`}
                  className="group flex flex-col p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] hover:shadow-xs transition-all text-right sm:items-end"
                >
                  <span className="flex items-center gap-1 text-[11px] font-mono text-[#6B7280] group-hover:text-[#2563EB]">
                    <span>Next Guide</span>
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] line-clamp-1">
                    {nextDoc.title}
                  </span>
                </Link>
              )}
            </div>
          </main>

          {/* ========================================================
              RIGHT COLUMN: "On this page" TOC (Desktop)
             ======================================================== */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pl-3 border-l border-[#E5E7EB] space-y-6">
            <DocTOC blocks={doc.content} />
            <div className="pt-4 border-t border-[#E5E7EB]">
              <AdBanner variant="sidebar" />
            </div>
          </aside>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-2xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-4/5 max-w-sm bg-white p-5 shadow-2xl flex flex-col space-y-5 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C]">
                  Documentation Guides
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1 text-[#6B7280] hover:text-[#081C2C]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="space-y-5 text-xs">
                {allSections.map((sec) => (
                  <div key={sec.id} className="space-y-1.5">
                    <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      {sec.title}
                    </h4>
                    <ul className="space-y-1 pl-2 border-l border-[#E5E7EB]">
                      {(sec.docs || []).map((d) => (
                        <li key={d.id}>
                          <Link
                            to={`/docs/${sec.slug}/${d.slug}`}
                            onClick={() => setMobileSidebarOpen(false)}
                            className={`block py-1 px-2 rounded-lg leading-snug ${
                              d.slug === doc.slug && sec.id === section.id
                                ? "bg-blue-50 text-[#2563EB] font-bold"
                                : "text-[#4B5563] hover:text-[#081C2C]"
                            }`}
                          >
                            {d.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
            </div>
          </div>
        )}

        {/* Live Search Modal */}
        <DocSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </Container>
    </Page>
  );
}
