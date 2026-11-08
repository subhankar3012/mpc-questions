import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Home,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { DocBlockRenderer } from "@/components/docs/DocBlockRenderer";
import { DocSearchModal } from "@/components/docs/DocSearchModal";
import { DocTOC } from "@/components/docs/DocTOC";
import { cn } from "@/utils/cn";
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
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(false);
  const [rightTocCollapsed, setRightTocCollapsed] = useState(false);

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

  const hasHeadings = (doc?.content || []).some((b) => b.type === "heading");

  return (
    <Page className="py-4 sm:py-10">
      <div className="mx-auto w-full max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10">
        {/* Mobile Navigation Header & Toggle */}
        <div className="lg:hidden mb-4 sm:mb-6 flex items-center justify-between gap-2.5 sm:gap-3 border-b border-[#E5E7EB] pb-2.5 sm:pb-3">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#081C2C] shadow-2xs hover:bg-[#F9FAFB] cursor-pointer min-h-[34px]"
          >
            <Menu className="h-4 w-4 text-[#2563EB]" />
            <span className="truncate max-w-[200px]">Guide Index ({section.title})</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#D9DEE5] bg-white text-[#6B7280] hover:text-[#081C2C] cursor-pointer shrink-0 min-h-[32px] min-w-[32px]"
            aria-label="Search docs"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Column Responsive Layout: Left Nav | Center Content | Right TOC */}
        <div className="flex flex-col lg:flex-row gap-5 xl:gap-8 items-start relative w-full">
          {/* ========================================================
              LEFT COLUMN: Navigation Sidebar (Desktop)
             ======================================================== */}
          <aside
            className={cn(
              "hidden lg:block shrink-0 sticky top-24 h-[calc(100vh-7rem)] transition-all duration-300 ease-in-out border-r border-[#E5E7EB]/80 pr-4",
              leftSidebarCollapsed
                ? "w-0 opacity-0 overflow-hidden pr-0 border-r-0 pointer-events-none"
                : "w-60 xl:w-64 opacity-100"
            )}
            aria-label="Documentation navigation"
          >
            <div className="flex flex-col h-full">
              {/* STICKY TOP HEADER: Pinned Search & Collapse Button */}
              <div className="shrink-0 pb-3 pt-0.5 sticky top-0 z-10 bg-white/80 backdrop-blur-xs flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex-1 flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs text-[#6B7280] shadow-2xs hover:border-[#2563EB] hover:text-[#081C2C] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-[#6B7280]" />
                    <span>Search docs...</span>
                  </div>
                  <kbd className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                    Ctrl+K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setLeftSidebarCollapsed(true)}
                  className="p-2 rounded-xl border border-[#D9DEE5] bg-white text-[#6B7280] hover:text-[#081C2C] hover:border-[#2563EB] transition-colors cursor-pointer shrink-0 shadow-2xs"
                  title="Collapse navigation sidebar"
                  aria-label="Collapse navigation sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>

              {/* SCROLLABLE NAVIGATION TREE (Custom Minimal Scrollbar) */}
              <div className="flex-1 overflow-y-auto docs-scrollbar pr-2 space-y-6 pt-1">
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
              </div>
            </div>
          </aside>

          {/* ========================================================
              CENTER COLUMN: Main Content
             ======================================================== */}
          <main
            className={cn(
              "flex-1 min-w-0 space-y-6 transition-all duration-300 ease-in-out px-1 lg:px-2",
              leftSidebarCollapsed && rightTocCollapsed && "max-w-5xl mx-auto"
            )}
          >
            {/* Top Toolbar: Breadcrumbs + Sidebar Re-open Controls */}
            <div className="flex items-center justify-between gap-3 border-b border-[#F1F3F5] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                {leftSidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => setLeftSidebarCollapsed(false)}
                    className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#D9DEE5] bg-white text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer shrink-0 mr-1"
                    title="Open navigation index"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>Guide Index</span>
                  </button>
                )}

                {/* Breadcrumb Navigation */}
                <nav className="flex items-center gap-1.5 text-xs text-[#6B7280] font-medium truncate" aria-label="Breadcrumb">
                  <Link to="/" className="hover:text-[#081C2C] flex items-center gap-1 shrink-0">
                    <Home className="h-3 w-3" />
                    <span>Home</span>
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF] shrink-0" />
                  <Link to="/docs" className="hover:text-[#081C2C] shrink-0">
                    Docs
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF] shrink-0" />
                  <span className="text-[#2563EB] truncate">{section.title}</span>
                </nav>
              </div>

              {hasHeadings && rightTocCollapsed && (
                <button
                  type="button"
                  onClick={() => setRightTocCollapsed(false)}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#D9DEE5] bg-white text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer shrink-0 ml-auto"
                  title="Show table of contents"
                >
                  <PanelRightOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>On this page</span>
                </button>
              )}
            </div>

            {/* Article Header */}
            <div className="border-b border-[#E5E7EB] pb-3.5 sm:pb-5">
              <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-md">
                {section.title}
              </span>

              <h1 className="mt-2 sm:mt-3 text-xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C] leading-snug">
                {doc.title}
              </h1>

              {doc.description && (
                <p className="mt-1.5 sm:mt-2 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                  {doc.description}
                </p>
              )}

              {doc.updated_at && (
                <div className="mt-2.5 sm:mt-3 flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#9CA3AF] font-mono">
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

            {/* Bottom Previous / Next Navigation Cards */}
            <div className="mt-8 sm:mt-12 pt-5 sm:pt-8 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {prevDoc ? (
                <Link
                  to={`/docs/${allSections.find((s) => s.id === prevDoc.section_id)?.slug || section.slug}/${prevDoc.slug}`}
                  className="group flex flex-col p-3.5 sm:p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] hover:shadow-xs transition-all text-left"
                >
                  <span className="flex items-center gap-1 text-[11px] font-mono text-[#6B7280] group-hover:text-[#2563EB]">
                    <ArrowLeft className="h-3 w-3 group-hover:-translate-x-0.5 transition-transform" />
                    <span>Previous Guide</span>
                  </span>
                  <span className="mt-1 text-xs sm:text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] line-clamp-1">
                    {prevDoc.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}

              {nextDoc && (
                <Link
                  to={`/docs/${allSections.find((s) => s.id === nextDoc.section_id)?.slug || section.slug}/${nextDoc.slug}`}
                  className="group flex flex-col p-3.5 sm:p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] hover:shadow-xs transition-all text-right sm:items-end"
                >
                  <span className="flex items-center gap-1 text-[11px] font-mono text-[#6B7280] group-hover:text-[#2563EB]">
                    <span>Next Guide</span>
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <span className="mt-1 text-xs sm:text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] line-clamp-1">
                    {nextDoc.title}
                  </span>
                </Link>
              )}
            </div>
          </main>

          {/* ========================================================
              RIGHT COLUMN: "On this page" TOC (Desktop)
             ======================================================== */}
          {hasHeadings && (
            <aside
              className={cn(
                "hidden lg:block shrink-0 sticky top-24 h-[calc(100vh-7rem)] transition-all duration-300 ease-in-out border-l border-[#E5E7EB]/80 pl-4",
                rightTocCollapsed
                  ? "w-0 opacity-0 overflow-hidden pl-0 border-l-0 pointer-events-none"
                  : "w-48 xl:w-52 opacity-100"
              )}
              aria-label="Table of contents"
            >
              <div className="flex flex-col h-full">
                <DocTOC
                  blocks={doc.content}
                  onCollapse={() => setRightTocCollapsed(true)}
                />
              </div>
            </aside>
          )}
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-2xs"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-4/5 max-w-xs sm:max-w-sm bg-white p-4 sm:p-5 shadow-2xl flex flex-col space-y-4 sm:space-y-5 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2.5 sm:pb-3">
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

              <nav className="space-y-4 sm:space-y-5 text-xs">
                {allSections.map((sec) => (
                  <div key={sec.id} className="space-y-1 sm:space-y-1.5">
                    <h4 className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      {sec.title}
                    </h4>
                    <ul className="space-y-0.5 sm:space-y-1 pl-2 border-l border-[#E5E7EB]">
                      {(sec.docs || []).map((d) => (
                        <li key={d.id}>
                          <Link
                            to={`/docs/${sec.slug}/${d.slug}`}
                            onClick={() => setMobileSidebarOpen(false)}
                            className={`block py-1.5 px-2 rounded-lg leading-snug text-xs min-h-[32px] flex items-center ${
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
      </div>
    </Page>
  );
}
