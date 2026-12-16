import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronDown,
  Copy,
  Eye,
  FileText,
  Heading,
  Image as ImageIcon,
  Info,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Plus,
  Quote,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DocBlockRenderer } from "@/components/docs/DocBlockRenderer";
import { useToast } from "@/components/Toast";
import {
  createDoc,
  getAdminDocById,
  updateDoc,
  type CalloutType,
  type Doc,
  type DocBlock,
  type DocSection,
  type DocStatus,
} from "@/services/docService";
import { uploadDocImageToR2 } from "@/services/storageService";

interface DocEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (doc: Doc) => void;
  docId: string | null; // null if creating new
  initialSectionId?: string;
  sections: DocSection[];
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function DocEditorModal({
  isOpen,
  onClose,
  onSaved,
  docId,
  initialSectionId,
  sections,
}: DocEditorModalProps) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");

  // Metadata
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<DocStatus>("published");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");

  // Blocks
  const [blocks, setBlocks] = useState<DocBlock[]>([]);

  // Track if slug was manually edited
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  // Load document data if editing
  useEffect(() => {
    if (!isOpen) return;

    if (docId) {
      setLoading(true);
      getAdminDocById(docId)
        .then((doc) => {
          setTitle(doc.title);
          setSlug(doc.slug);
          setSectionId(doc.section_id);
          setDescription(doc.description || "");
          setStatus(doc.status);
          setSeoTitle(doc.seo_title || "");
          setSeoDescription(doc.seo_description || "");
          setBlocks(Array.isArray(doc.content) ? doc.content : []);
          setSlugManuallyEdited(true);
        })
        .catch((err: any) => {
          toast(err.message || "Failed to load document.", "error");
          onClose();
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      // Create mode
      setTitle("");
      setSlug("");
      setSectionId(initialSectionId || (sections[0]?.id ?? ""));
      setDescription("");
      setStatus("published");
      setSeoTitle("");
      setSeoDescription("");
      setBlocks([
        {
          type: "paragraph",
          text: "Write your guide or article introduction here...",
        },
      ]);
      setSlugManuallyEdited(false);
      setLoading(false);
    }
  }, [isOpen, docId, initialSectionId, sections]);

  // Handle title changes to auto-slugify if not manually edited
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  // Block Manipulation Helpers
  const addBlock = (block: DocBlock, atIndex?: number) => {
    setBlocks((prev) => {
      const copy = [...prev];
      if (typeof atIndex === "number") {
        copy.splice(atIndex + 1, 0, block);
      } else {
        copy.push(block);
      }
      return copy;
    });
  };

  const updateBlock = (index: number, updated: DocBlock) => {
    setBlocks((prev) => {
      const copy = [...prev];
      copy[index] = updated;
      return copy;
    });
  };

  const removeBlock = (index: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  };

  const moveBlock = (index: number, direction: "up" | "down") => {
    setBlocks((prev) => {
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  const duplicateBlock = (index: number) => {
    setBlocks((prev) => {
      const copy = [...prev];
      const clone = JSON.parse(JSON.stringify(copy[index]));
      copy.splice(index + 1, 0, clone);
      return copy;
    });
  };

  // Image upload handler
  const handleImageUpload = async (blockIndex: number, file: File) => {
    const tempId = docId || `temp-${Date.now()}`;
    try {
      toast("Uploading image to Cloudflare R2...", "info");
      const { publicUrl, storageKey } = await uploadDocImageToR2(tempId, file);
      const currentBlock = blocks[blockIndex];
      if (currentBlock && currentBlock.type === "image") {
        updateBlock(blockIndex, {
          ...currentBlock,
          url: publicUrl,
          storageKey,
        });
        toast("Image uploaded successfully!", "success");
      }
    } catch (err: any) {
      toast(err.message || "Failed to upload image.", "error");
    }
  };

  // Save handler
  const handleSave = async (forceStatus?: DocStatus) => {
    if (!title.trim()) {
      toast("Please enter a document title.", "error");
      return;
    }
    if (!slug.trim()) {
      toast("Please enter a slug for this document.", "error");
      return;
    }
    if (!sectionId) {
      toast("Please select a parent section.", "error");
      return;
    }

    const finalStatus = forceStatus || status;

    try {
      setSaving(true);
      let savedDoc: Doc;

      if (docId) {
        savedDoc = await updateDoc(docId, {
          title,
          slug,
          section_id: sectionId,
          description,
          status: finalStatus,
          content: blocks,
          seo_title: seoTitle || undefined,
          seo_description: seoDescription || undefined,
        });
        toast("Document updated successfully!", "success");
      } else {
        savedDoc = await createDoc({
          title,
          slug,
          section_id: sectionId,
          description,
          status: finalStatus,
          content: blocks,
          seo_title: seoTitle || undefined,
          seo_description: seoDescription || undefined,
        });
        toast("Document created successfully!", "success");
      }

      onSaved(savedDoc);
      onClose();
    } catch (err: any) {
      toast(err.message || "Failed to save document.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#081C2C]/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Main Dialog Window */}
      <div className="relative z-10 flex flex-col w-full max-w-5xl h-[94vh] bg-white rounded-2xl shadow-2xl border border-line overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-[#F8FAFC]">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-academic-blue border border-blue-100">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy">
                {docId ? "Edit Document" : "New Document"}
              </h2>
              <p className="text-xs text-ink-muted">
                {docId ? `Editing: ${title || slug}` : "Create an editorial guide or handbook entry"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg bg-surface border border-line p-1">
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  viewMode === "edit"
                    ? "bg-white text-navy shadow-xs border border-line"
                    : "text-ink-muted hover:text-navy"
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  viewMode === "preview"
                    ? "bg-white text-academic-blue shadow-xs border border-line"
                    : "text-ink-muted hover:text-academic-blue"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Live Preview
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:text-navy hover:bg-[#E5E9EF] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Loading Indicator */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-academic-blue" />
            <p className="text-sm">Loading document...</p>
          </div>
        ) : viewMode === "preview" ? (
          /* Live Preview Mode */
          <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 bg-[#FBFBFA]">
            <div className="max-w-3xl mx-auto bg-white p-8 sm:p-12 rounded-2xl border border-line shadow-xs">
              <div className="mb-6 pb-6 border-b border-line">
                <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-50 text-academic-blue border border-blue-100 mb-2">
                  {sections.find((s) => s.id === sectionId)?.title || "Section"}
                </span>
                <h1 className="text-3xl font-bold text-navy">{title || "Untitled Document"}</h1>
                {description && <p className="mt-2 text-base text-ink-muted">{description}</p>}
              </div>

              <DocBlockRenderer blocks={blocks} />
            </div>
          </div>
        ) : (
          /* Visual Block Editor Mode */
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            {/* Meta Information Card */}
            <div className="bg-[#F8FAFC] border border-line rounded-xl p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Title */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. How to Upload a Question Paper"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-white text-sm text-navy placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-academic-blue"
                  />
                </div>

                {/* Slug */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                    URL Slug * (docs/section/{slug || "slug"})
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. how-to-upload"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-white text-sm font-mono text-navy placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-academic-blue"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Section */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                    Parent Section *
                  </label>
                  <select
                    value={sectionId}
                    onChange={(e) => setSectionId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-white text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                    Publication Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DocStatus)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-white text-sm text-navy focus:outline-none focus:ring-2 focus:ring-academic-blue"
                  >
                    <option value="published">Published (Visible to Students)</option>
                    <option value="draft">Draft (Admin Only)</option>
                    <option value="archived">Archived (Hidden)</option>
                  </select>
                </div>

                {/* Short Subtitle */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy mb-1.5">
                    Short Description / Subtitle
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="A one-sentence summary for previews"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-white text-sm text-navy placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-academic-blue"
                  />
                </div>
              </div>
            </div>

            {/* Document Content Blocks */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-line">
                <div>
                  <h3 className="text-sm font-bold text-navy uppercase tracking-wider">
                    Content Blocks ({blocks.length})
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Compose your article using structured editorial blocks.
                  </p>
                </div>

                {/* Quick Add Block Bar */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "heading",
                        level: 2,
                        text: "New Section Heading",
                        id: `heading-${Date.now()}`,
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <Heading className="h-3.5 w-3.5" />
                    + Heading
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "paragraph",
                        text: "Enter paragraph text here...",
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    + Paragraph
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "list",
                        listType: "bullet",
                        items: ["First key takeaway", "Second detail"],
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <List className="h-3.5 w-3.5" />
                    + List
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "checklist",
                        items: [
                          { text: "Check question paper year", checked: true },
                          { text: "Confirm paper name & code", checked: false },
                        ],
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    + Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "callout",
                        calloutType: "info",
                        title: "Important Note",
                        text: "Always double-check semester and course details.",
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <Info className="h-3.5 w-3.5" />
                    + Callout
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "image",
                        url: "",
                        caption: "",
                        alt: "",
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    + Image
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "quote",
                        text: "Knowledge grows when shared.",
                        author: "MPC Senior Student",
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <Quote className="h-3.5 w-3.5" />
                    + Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "divider" })}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface border border-line text-navy hover:border-academic-blue hover:text-academic-blue transition-colors"
                  >
                    <Minus className="h-3.5 w-3.5" />
                    + Divider
                  </button>
                </div>
              </div>

              {/* Render Blocks Editor List */}
              {blocks.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-line bg-surface">
                  <p className="text-sm font-medium text-ink-muted">
                    No blocks yet. Use the buttons above to add content.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {blocks.map((block, index) => (
                    <div
                      key={index}
                      className="group relative rounded-xl border border-line bg-white p-4 shadow-2xs hover:border-academic-blue/40 transition-colors"
                    >
                      {/* Block Controls Header */}
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-line/60">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-ink-muted">
                            #{index + 1}
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-surface text-navy border border-line">
                            {block.type}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveBlock(index, "up")}
                            disabled={index === 0}
                            title="Move Up"
                            className="p-1 rounded text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(index, "down")}
                            disabled={index === blocks.length - 1}
                            title="Move Down"
                            className="p-1 rounded text-ink-muted hover:text-navy hover:bg-surface disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateBlock(index)}
                            title="Duplicate Block"
                            className="p-1 rounded text-ink-muted hover:text-navy hover:bg-surface"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(index)}
                            title="Delete Block"
                            className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Block-specific Fields */}
                      {block.type === "heading" && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <select
                              value={block.level}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  level: Number(e.target.value) as 2 | 3,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-line text-xs font-bold text-navy"
                            >
                              <option value={2}>H2: Major Section</option>
                              <option value={3}>H3: Subsection</option>
                            </select>
                            <input
                              type="text"
                              value={block.id}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  id: slugify(e.target.value),
                                })
                              }
                              placeholder="anchor-id"
                              className="px-2.5 py-1.5 rounded-lg border border-line font-mono text-xs text-ink-muted w-44"
                            />
                          </div>
                          <input
                            type="text"
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(index, {
                                ...block,
                                text: e.target.value,
                                id: block.id || slugify(e.target.value),
                              })
                            }
                            placeholder="Heading Text"
                            className="w-full px-3 py-2 rounded-lg border border-line text-base font-bold text-navy"
                          />
                        </div>
                      )}

                      {block.type === "paragraph" && (
                        <div>
                          <textarea
                            rows={3}
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(index, {
                                ...block,
                                text: e.target.value,
                              })
                            }
                            placeholder="Paragraph text. Supports basic HTML formatting (<b>, <a>, <code>)."
                            className="w-full px-3 py-2 rounded-lg border border-line text-sm text-navy leading-relaxed focus:outline-none focus:ring-1 focus:ring-academic-blue"
                          />
                        </div>
                      )}

                      {block.type === "list" && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <select
                              value={block.listType}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  listType: e.target.value as "bullet" | "ordered",
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-line text-xs font-bold text-navy"
                            >
                              <option value="bullet">Bullet List</option>
                              <option value="ordered">Numbered List</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                updateBlock(index, {
                                  ...block,
                                  items: [...block.items, "New item"],
                                })
                              }
                              className="text-xs font-semibold text-academic-blue hover:underline"
                            >
                              + Add Item
                            </button>
                          </div>
                          <div className="space-y-2">
                            {block.items.map((item, itemIdx) => (
                              <div key={itemIdx} className="flex items-center gap-2">
                                <span className="text-xs font-mono text-ink-muted">
                                  {block.listType === "bullet" ? "•" : `${itemIdx + 1}.`}
                                </span>
                                <input
                                  type="text"
                                  value={item}
                                  onChange={(e) => {
                                    const newItems = [...block.items];
                                    newItems[itemIdx] = e.target.value;
                                    updateBlock(index, {
                                      ...block,
                                      items: newItems,
                                    });
                                  }}
                                  className="flex-1 px-3 py-1.5 rounded-lg border border-line text-sm text-navy"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newItems = block.items.filter((_, i) => i !== itemIdx);
                                    updateBlock(index, {
                                      ...block,
                                      items: newItems,
                                    });
                                  }}
                                  className="p-1 text-ink-muted hover:text-rose-500"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {block.type === "checklist" && (
                        <div className="space-y-3">
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(index, {
                                ...block,
                                items: [...block.items, { text: "Requirement", checked: false }],
                              })
                            }
                            className="text-xs font-semibold text-academic-blue hover:underline"
                          >
                            + Add Checklist Item
                          </button>
                          <div className="space-y-2">
                            {block.items.map((item, itemIdx) => (
                              <div key={itemIdx} className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={item.checked}
                                  onChange={(e) => {
                                    const newItems = [...block.items];
                                    newItems[itemIdx] = {
                                      ...newItems[itemIdx],
                                      checked: e.target.checked,
                                    };
                                    updateBlock(index, {
                                      ...block,
                                      items: newItems,
                                    });
                                  }}
                                  className="h-4 w-4 rounded text-academic-blue"
                                />
                                <input
                                  type="text"
                                  value={item.text}
                                  onChange={(e) => {
                                    const newItems = [...block.items];
                                    newItems[itemIdx] = {
                                      ...newItems[itemIdx],
                                      text: e.target.value,
                                    };
                                    updateBlock(index, {
                                      ...block,
                                      items: newItems,
                                    });
                                  }}
                                  className="flex-1 px-3 py-1.5 rounded-lg border border-line text-sm text-navy"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newItems = block.items.filter((_, i) => i !== itemIdx);
                                    updateBlock(index, {
                                      ...block,
                                      items: newItems,
                                    });
                                  }}
                                  className="p-1 text-ink-muted hover:text-rose-500"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {block.type === "callout" && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <select
                              value={block.calloutType}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  calloutType: e.target.value as CalloutType,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-line text-xs font-bold text-navy"
                            >
                              <option value="info">Info (Blue)</option>
                              <option value="tip">Tip (Emerald)</option>
                              <option value="warning">Warning (Amber)</option>
                              <option value="important">Important (Rose)</option>
                            </select>
                            <input
                              type="text"
                              value={block.title || ""}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  title: e.target.value,
                                })
                              }
                              placeholder="Callout Title (Optional)"
                              className="flex-1 px-3 py-1.5 rounded-lg border border-line text-xs font-bold text-navy"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(index, {
                                ...block,
                                text: e.target.value,
                              })
                            }
                            placeholder="Callout message..."
                            className="w-full px-3 py-2 rounded-lg border border-line text-sm text-navy"
                          />
                        </div>
                      )}

                      {block.type === "image" && (
                        <div className="space-y-3">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <input
                              type="text"
                              value={block.url}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  url: e.target.value,
                                })
                              }
                              placeholder="Image Public URL (or upload below)"
                              className="flex-1 px-3 py-2 rounded-lg border border-line text-xs text-navy"
                            />
                            <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-blue-50 text-academic-blue border border-blue-200 cursor-pointer hover:bg-blue-100 transition-colors">
                              <Upload className="h-3.5 w-3.5" />
                              Upload to Cloudflare R2
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleImageUpload(index, file);
                                }}
                              />
                            </label>
                          </div>
                          {block.url && (
                            <div className="relative w-full max-w-sm rounded-lg border border-line overflow-hidden bg-surface">
                              <img
                                src={block.url}
                                alt={block.alt || "Uploaded doc image"}
                                width={400}
                                height={144}
                                className="w-full h-36 object-contain"
                              />
                            </div>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={block.caption || ""}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  caption: e.target.value,
                                })
                              }
                              placeholder="Caption (e.g. Figure 1: Upload modal)"
                              className="px-3 py-1.5 rounded-lg border border-line text-xs text-navy"
                            />
                            <input
                              type="text"
                              value={block.alt || ""}
                              onChange={(e) =>
                                updateBlock(index, {
                                  ...block,
                                  alt: e.target.value,
                                })
                              }
                              placeholder="Alt text for accessibility"
                              className="px-3 py-1.5 rounded-lg border border-line text-xs text-navy"
                            />
                          </div>
                        </div>
                      )}

                      {block.type === "quote" && (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(index, {
                                ...block,
                                text: e.target.value,
                              })
                            }
                            placeholder="Quote text..."
                            className="w-full px-3 py-2 rounded-lg border border-line text-sm text-navy"
                          />
                          <input
                            type="text"
                            value={block.author || ""}
                            onChange={(e) =>
                              updateBlock(index, {
                                ...block,
                                author: e.target.value,
                              })
                            }
                            placeholder="Author or Attribution (optional)"
                            className="w-full px-3 py-1.5 rounded-lg border border-line text-xs text-navy"
                          />
                        </div>
                      )}

                      {block.type === "divider" && (
                        <div className="py-2 text-center text-xs text-ink-muted font-mono">
                          ---- Horizontal Section Divider ----
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Actions Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-line bg-[#F8FAFC]">
          <div className="text-xs text-ink-muted">
            Status: <span className="font-bold text-navy uppercase">{status}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-line bg-white text-xs font-semibold text-navy hover:bg-surface transition-colors"
            >
              Cancel
            </button>

            {status !== "draft" && (
              <button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-line bg-white text-xs font-semibold text-ink-muted hover:text-navy hover:bg-surface transition-colors"
              >
                Save as Draft
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSave("published")}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-academic-blue text-white text-xs font-bold hover:bg-academic-blue/90 shadow-xs transition-colors disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save & Publish
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
