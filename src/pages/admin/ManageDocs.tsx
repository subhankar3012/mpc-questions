import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  FileEdit,
  FilePlus,
  FolderPlus,
  Layers,
  Loader2,
  MoreVertical,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DocEditorModal } from "@/components/admin/DocEditorModal";
import { useToast } from "@/components/Toast";
import {
  createDocSection,
  deleteDoc,
  deleteDocSection,
  getAllAdminDocSections,
  moveDocToSection,
  reorderDocsInSection,
  reorderDocSections,
  updateDoc,
  updateDocSection,
  type Doc,
  type DocSection,
  type DocStatus,
  type DocSummary,
} from "@/services/docService";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function ManageDocs() {
  const toast = useToast();
  const [sections, setSections] = useState<DocSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | DocStatus>("all");

  // Accordion collapsed state for sections
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Section Modal State
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<DocSection | null>(null);
  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionSlug, setSectionSlug] = useState("");
  const [sectionDescription, setSectionDescription] = useState("");
  const [sectionStatus, setSectionStatus] = useState<DocStatus>("published");
  const [savingSection, setSavingSection] = useState(false);

  // Doc Editor Modal State
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [targetSectionIdForNewDoc, setTargetSectionIdForNewDoc] = useState<string>("");

  // Move Doc to Section Modal State
  const [moveModalDoc, setMoveModalDoc] = useState<DocSummary | null>(null);
  const [moveTargetSectionId, setMoveTargetSectionId] = useState<string>("");
  const [isMovingDoc, setIsMovingDoc] = useState(false);

  // Delete Confirm Modal State
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "section" | "doc";
    id: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load all sections and docs
  const loadData = async () => {
    try {
      setLoading(true);
      const data = await getAllAdminDocSections();
      setSections(data);
    } catch (err: any) {
      toast(err.message || "Failed to load documentation data.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Section Modal Handlers
  const openCreateSectionModal = () => {
    setEditingSection(null);
    setSectionTitle("");
    setSectionSlug("");
    setSectionDescription("");
    setSectionStatus("published");
    setIsSectionModalOpen(true);
  };

  const openEditSectionModal = (sec: DocSection) => {
    setEditingSection(sec);
    setSectionTitle(sec.title);
    setSectionSlug(sec.slug);
    setSectionDescription(sec.description || "");
    setSectionStatus(sec.status);
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTitle.trim()) {
      toast("Section title is required.", "error");
      return;
    }
    if (!sectionSlug.trim()) {
      toast("Section slug is required.", "error");
      return;
    }

    try {
      setSavingSection(true);
      if (editingSection) {
        await updateDocSection(editingSection.id, {
          title: sectionTitle,
          slug: sectionSlug,
          description: sectionDescription,
          status: sectionStatus,
        });
        toast("Section updated successfully!", "success");
      } else {
        const nextOrder = sections.length + 1;
        await createDocSection({
          title: sectionTitle,
          slug: sectionSlug,
          description: sectionDescription,
          status: sectionStatus,
          sort_order: nextOrder,
        });
        toast("Section created successfully!", "success");
      }
      setIsSectionModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to save section.", "error");
    } finally {
      setSavingSection(false);
    }
  };

  // Section Reordering
  const handleMoveSection = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const newSections = [...sections];
    const temp = newSections[index];
    newSections[index] = newSections[targetIndex];
    newSections[targetIndex] = temp;

    setSections(newSections);

    try {
      await reorderDocSections(newSections.map((s) => s.id));
      toast("Sections reordered.", "success");
    } catch (err: any) {
      toast(err.message || "Failed to reorder sections.", "error");
      await loadData();
    }
  };

  // Doc Reordering within Section
  const handleMoveDoc = async (
    sectionId: string,
    docIndex: number,
    direction: "up" | "down"
  ) => {
    const section = sections.find((s) => s.id === sectionId);
    if (!section || !section.docs) return;

    const targetIndex = direction === "up" ? docIndex - 1 : docIndex + 1;
    if (targetIndex < 0 || targetIndex >= section.docs.length) return;

    const newDocs = [...section.docs];
    const temp = newDocs[docIndex];
    newDocs[docIndex] = newDocs[targetIndex];
    newDocs[targetIndex] = temp;

    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, docs: newDocs } : s))
    );

    try {
      await reorderDocsInSection(sectionId, newDocs.map((d) => d.id));
      toast("Document order updated.", "success");
    } catch (err: any) {
      toast(err.message || "Failed to reorder documents.", "error");
      await loadData();
    }
  };

  // Quick Status Toggle for Document
  const handleToggleDocStatus = async (docId: string, newStatus: DocStatus) => {
    try {
      await updateDoc(docId, { status: newStatus });
      toast(`Document status updated to ${newStatus}.`, "success");
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to update status.", "error");
    }
  };

  // Move Doc to another Section
  const handleConfirmMoveDoc = async () => {
    if (!moveModalDoc || !moveTargetSectionId) return;
    try {
      setIsMovingDoc(true);
      await moveDocToSection(moveModalDoc.id, moveTargetSectionId);
      toast("Document moved to new section.", "success");
      setMoveModalDoc(null);
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to move document.", "error");
    } finally {
      setIsMovingDoc(false);
    }
  };

  // Delete Handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      if (deleteTarget.type === "section") {
        await deleteDocSection(deleteTarget.id);
        toast(`Section "${deleteTarget.name}" deleted.`, "success");
      } else {
        await deleteDoc(deleteTarget.id);
        toast(`Document "${deleteTarget.name}" deleted.`, "success");
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      toast(err.message || "Failed to delete item.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter sections and docs by status
  const visibleSections = sections.filter((s) => {
    if (statusFilter === "all") return true;
    return s.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-50 text-academic-blue border border-blue-100">
              Editorial CMS
            </span>
            <span className="text-xs text-ink-muted">
              {sections.length} Sections •{" "}
              {sections.reduce((acc, s) => acc + (s.docs?.length || 0), 0)} Docs
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy">
            Documentation Manager
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage public student handbooks, upload guidelines, FAQs, and academic help documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/docs"
            target="_blank"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-white text-xs font-semibold text-navy hover:bg-surface transition-colors"
          >
            <Eye className="h-3.5 w-3.5 text-academic-blue" />
            View Public Docs
            <ExternalLink className="h-3 w-3 text-ink-muted" />
          </Link>

          <button
            type="button"
            onClick={openCreateSectionModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-white text-xs font-semibold text-navy hover:bg-surface transition-colors"
          >
            <FolderPlus className="h-3.5 w-3.5 text-navy" />
            New Section
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingDocId(null);
              setTargetSectionIdForNewDoc(sections[0]?.id || "");
              setIsDocModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-academic-blue text-white text-xs font-bold hover:bg-academic-blue/90 shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Document
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-line pb-3">
        {(["all", "published", "draft", "archived"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
              statusFilter === tab
                ? "bg-navy text-white shadow-xs"
                : "text-ink-muted hover:text-navy hover:bg-surface"
            }`}
          >
            {tab === "all" ? "All Content" : tab}
          </button>
        ))}
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-ink-muted">
          <Loader2 className="h-8 w-8 animate-spin text-academic-blue" />
          <p className="text-sm">Loading documentation library...</p>
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-line bg-surface">
          <BookOpen className="h-10 w-10 mx-auto text-ink-muted mb-3 opacity-60" />
          <h3 className="text-base font-bold text-navy">No sections found</h3>
          <p className="text-sm text-ink-muted mt-1 max-w-md mx-auto">
            {statusFilter !== "all"
              ? `There are no sections with "${statusFilter}" status.`
              : "Create your first documentation section to get started."}
          </p>
          <button
            type="button"
            onClick={openCreateSectionModal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-academic-blue text-white text-xs font-bold hover:bg-academic-blue/90"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Create Section
          </button>
        </div>
      ) : (
        /* Sections Hierarchy */
        <div className="space-y-4">
          {visibleSections.map((section, sIdx) => {
            const isCollapsed = collapsedSections[section.id];
            const sectionDocs = (section.docs || []).filter((d) => {
              if (statusFilter === "all") return true;
              return d.status === statusFilter;
            });

            return (
              <div
                key={section.id}
                className="rounded-2xl border border-line bg-white shadow-2xs overflow-hidden transition-all"
              >
                {/* Section Header Bar */}
                <div className="flex items-center justify-between px-5 py-4 bg-[#F8FAFC] border-b border-line/80">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleSectionCollapse(section.id)}
                      className="p-1 rounded-md text-ink-muted hover:text-navy hover:bg-surface transition-colors"
                      title={isCollapsed ? "Expand section" : "Collapse section"}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm sm:text-base font-bold text-navy truncate">
                          {section.title}
                        </h2>
                        <span className="font-mono text-[11px] text-ink-muted bg-surface px-2 py-0.5 rounded border border-line">
                          /docs/{section.slug}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            section.status === "published"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : section.status === "draft"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {section.status}
                        </span>
                      </div>
                      {section.description && (
                        <p className="text-xs text-ink-muted mt-0.5 truncate">
                          {section.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Section Controls */}
                  <div className="flex items-center gap-1.5 ml-3">
                    {/* Reorder Buttons */}
                    <button
                      type="button"
                      onClick={() => handleMoveSection(sIdx, "up")}
                      disabled={sIdx === 0}
                      title="Move Section Up"
                      className="p-1.5 rounded-md text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSection(sIdx, "down")}
                      disabled={sIdx === visibleSections.length - 1}
                      title="Move Section Down"
                      className="p-1.5 rounded-md text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>

                    {/* Edit Section */}
                    <button
                      type="button"
                      onClick={() => openEditSectionModal(section)}
                      title="Edit Section Details"
                      className="p-1.5 rounded-md text-ink-muted hover:text-navy hover:bg-surface"
                    >
                      <FileEdit className="h-3.5 w-3.5" />
                    </button>

                    {/* Add Doc */}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDocId(null);
                        setTargetSectionIdForNewDoc(section.id);
                        setIsDocModalOpen(true);
                      }}
                      title="Add document to this section"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-academic-blue border border-blue-200 hover:bg-blue-100"
                    >
                      <Plus className="h-3 w-3" />
                      Add Doc
                    </button>

                    {/* Delete Section */}
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          type: "section",
                          id: section.id,
                          name: section.title,
                        })
                      }
                      title="Delete Section"
                      className="p-1.5 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Section Documents Table / List */}
                {!isCollapsed && (
                  <div className="divide-y divide-line/60">
                    {sectionDocs.length === 0 ? (
                      <div className="py-6 px-6 text-center text-xs text-ink-muted">
                        No documents in this section yet. Click{" "}
                        <span className="font-semibold text-academic-blue">"Add Doc"</span> above to
                        create one.
                      </div>
                    ) : (
                      sectionDocs.map((doc, dIdx) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between px-6 py-3.5 hover:bg-[#FAFAFA] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="text-xs font-mono font-bold text-ink-muted w-5">
                              {dIdx + 1}.
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link
                                  to={`/docs/${section.slug}/${doc.slug}`}
                                  target="_blank"
                                  className="text-sm font-semibold text-navy hover:text-academic-blue hover:underline transition-colors truncate"
                                >
                                  {doc.title}
                                </Link>
                                <span className="font-mono text-[11px] text-ink-muted">
                                  /{doc.slug}
                                </span>
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                    doc.status === "published"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : doc.status === "draft"
                                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                                      : "bg-slate-100 text-slate-700 border border-slate-200"
                                  }`}
                                >
                                  {doc.status}
                                </span>
                              </div>
                              {doc.description && (
                                <p className="text-xs text-ink-muted truncate mt-0.5">
                                  {doc.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Document Controls */}
                          <div className="flex items-center gap-1.5 ml-3">
                            {/* Reorder Up/Down */}
                            <button
                              type="button"
                              onClick={() => handleMoveDoc(section.id, dIdx, "up")}
                              disabled={dIdx === 0}
                              title="Move Document Up"
                              className="p-1 rounded text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveDoc(section.id, dIdx, "down")}
                              disabled={dIdx === sectionDocs.length - 1}
                              title="Move Document Down"
                              className="p-1 rounded text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>

                            {/* Move to another section */}
                            <button
                              type="button"
                              onClick={() => {
                                setMoveModalDoc(doc);
                                setMoveTargetSectionId(section.id);
                              }}
                              title="Move to another Section"
                              className="px-2 py-1 rounded text-xs text-ink-muted hover:text-navy hover:bg-surface font-medium"
                            >
                              Move...
                            </button>

                            {/* Quick Status Toggle */}
                            {doc.status === "published" ? (
                              <button
                                type="button"
                                onClick={() => handleToggleDocStatus(doc.id, "draft")}
                                title="Unpublish (Save as draft)"
                                className="px-2 py-1 rounded text-xs text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 font-semibold"
                              >
                                Draft
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleDocStatus(doc.id, "published")}
                                title="Publish"
                                className="px-2 py-1 rounded text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 font-semibold"
                              >
                                Publish
                              </button>
                            )}

                            {/* Edit Document */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDocId(doc.id);
                                setIsDocModalOpen(true);
                              }}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue"
                            >
                              <FileEdit className="h-3 w-3" />
                              Edit
                            </button>

                            {/* View Live */}
                            <Link
                              to={`/docs/${section.slug}/${doc.slug}`}
                              target="_blank"
                              title="View Document on Site"
                              className="p-1.5 rounded-md text-ink-muted hover:text-academic-blue hover:bg-surface"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>

                            {/* Delete Doc */}
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: "doc",
                                  id: doc.id,
                                  name: doc.title,
                                })
                              }
                              title="Delete Document"
                              className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION CREATE / EDIT MODAL */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-xs"
            onClick={() => setIsSectionModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-xl border border-line p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="text-base font-bold text-navy">
                {editingSection ? "Edit Section" : "New Section"}
              </h3>
              <button
                type="button"
                onClick={() => setIsSectionModalOpen(false)}
                className="p-1 rounded text-ink-muted hover:text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                  Section Title *
                </label>
                <input
                  type="text"
                  required
                  value={sectionTitle}
                  onChange={(e) => {
                    setSectionTitle(e.target.value);
                    if (!editingSection) {
                      setSectionSlug(slugify(e.target.value));
                    }
                  }}
                  placeholder="e.g. Getting Started"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                  Slug * (/docs/slug)
                </label>
                <input
                  type="text"
                  required
                  value={sectionSlug}
                  onChange={(e) => setSectionSlug(slugify(e.target.value))}
                  placeholder="e.g. getting-started"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-line font-mono text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                  Short Description
                </label>
                <input
                  type="text"
                  value={sectionDescription}
                  onChange={(e) => setSectionDescription(e.target.value)}
                  placeholder="e.g. Fundamental guides for students"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                  Status
                </label>
                <select
                  value={sectionStatus}
                  onChange={(e) => setSectionStatus(e.target.value as DocStatus)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                >
                  <option value="published">Published (Visible)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsSectionModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-navy hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSection}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-academic-blue text-white text-xs font-bold hover:bg-academic-blue/90 disabled:opacity-50"
                >
                  {savingSection && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Section
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MOVE DOC TO ANOTHER SECTION MODAL */}
      {moveModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-xs"
            onClick={() => setMoveModalDoc(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-2xl shadow-xl border border-line p-6 space-y-4">
            <h3 className="text-base font-bold text-navy">Move Document</h3>
            <p className="text-xs text-ink-muted">
              Choose the destination section for{" "}
              <span className="font-bold text-navy">{moveModalDoc.title}</span>:
            </p>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                Destination Section
              </label>
              <select
                value={moveTargetSectionId}
                onChange={(e) => setMoveTargetSectionId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setMoveModalDoc(null)}
                className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-navy hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMoveDoc}
                disabled={isMovingDoc}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-academic-blue text-white text-xs font-bold hover:bg-academic-blue/90 disabled:opacity-50"
              >
                {isMovingDoc && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Move
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-xs"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-xl border border-line p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy">Confirm Delete</h3>
                <p className="text-xs text-ink-muted">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-sm text-ink-secondary">
              Are you sure you want to delete {deleteTarget.type === "section" ? "section" : "document"}{" "}
              <strong className="text-navy font-bold">"{deleteTarget.name}"</strong>?
              {deleteTarget.type === "section" &&
                " All documents belonging to this section will also be deleted."}
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-navy hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT VISUAL BLOCK EDITOR MODAL */}
      <DocEditorModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        onSaved={async () => {
          await loadData();
        }}
        docId={editingDocId}
        initialSectionId={targetSectionIdForNewDoc}
        sections={sections}
      />
    </div>
  );
}
