import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/Modal";
import { sanitizeHtml } from "@/utils/sanitizeHtml";

interface NoticeRichEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function NoticeRichEditor({
  value,
  onChange,
  placeholder = "Write the announcement message here...",
}: NoticeRichEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState("https://");
  const [linkError, setLinkError] = useState("");
  const isUpdatingFromProp = useRef(false);

  // Sync prop value into contentEditable when switching or mounted
  useEffect(() => {
    if (editorRef.current && !isHtmlMode) {
      if (editorRef.current.innerHTML !== value) {
        isUpdatingFromProp.current = true;
        editorRef.current.innerHTML = value || "";
        isUpdatingFromProp.current = false;
      }
    }
  }, [value, isHtmlMode]);

  const handleInput = () => {
    if (isUpdatingFromProp.current) return;
    if (editorRef.current) {
      const dirty = editorRef.current.innerHTML;
      const clean = sanitizeHtml(dirty);
      onChange(clean);
    }
  };

  const exec = (command: string, arg: string | undefined = undefined) => {
    if (isHtmlMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    handleInput();
  };

  const handleInsertLink = () => {
    if (isHtmlMode) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrlInput("https://");
    setLinkError("");
    setLinkModalOpen(true);
  };

  const confirmInsertLink = () => {
    const trimmed = linkUrlInput.trim();
    if (
      !trimmed ||
      (!trimmed.startsWith("https://") &&
        !trimmed.startsWith("http://") &&
        !trimmed.startsWith("/"))
    ) {
      setLinkError("Please provide a valid URL starting with https://, http://, or /");
      return;
    }

    editorRef.current?.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
      savedRangeRef.current = null;
    }
    document.execCommand("createLink", false, trimmed);
    handleInput();
    setLinkModalOpen(false);
  };

  return (
    <div className="rounded-xl border border-[#D9DEE5] bg-white overflow-hidden shadow-2xs focus-within:border-[#2563EB] focus-within:ring-1 focus-within:ring-[#2563EB] transition-all">
      {/* Visual Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#D9DEE5] bg-[#F7F7F4] p-1.5 text-[#4B5563]">
        <button
          type="button"
          onClick={() => exec("bold")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Bold (Ctrl+B)"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => exec("italic")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Italic (Ctrl+I)"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => exec("underline")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Underline (Ctrl+U)"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>

        <div className="h-4 w-px bg-[#D9DEE5] mx-1" />

        <button
          type="button"
          onClick={() => exec("formatBlock", "<h2>")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Subheading"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => exec("insertUnorderedList")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Bullet List"
        >
          <List className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => exec("insertOrderedList")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Numbered List"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <div className="h-4 w-px bg-[#D9DEE5] mx-1" />

        <button
          type="button"
          onClick={handleInsertLink}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Insert Link"
        >
          <LinkIcon className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => exec("removeFormat")}
          className="grid h-7 w-7 place-items-center rounded hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
          title="Clear Formatting"
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </button>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsHtmlMode(!isHtmlMode)}
            className="flex h-7 items-center gap-1 rounded px-2 font-mono text-[10px] font-bold text-[#667085] hover:bg-white hover:text-[#081C2C] transition-colors cursor-pointer"
            title="Toggle Raw HTML mode"
          >
            <Code className="h-3 w-3" />
            <span>{isHtmlMode ? "Visual Editor" : "HTML View"}</span>
          </button>
        </div>
      </div>

      {/* Editor Body */}
      {isHtmlMode ? (
        <textarea
          value={value}
          onChange={(e) => onChange(sanitizeHtml(e.target.value))}
          placeholder={placeholder}
          rows={6}
          className="w-full p-4 font-mono text-xs text-[#081C2C] bg-white focus:outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          onBlur={handleInput}
          className="min-h-[140px] max-h-[280px] overflow-y-auto p-4 text-xs sm:text-sm text-[#081C2C] leading-relaxed focus:outline-none empty:before:text-[#98A2B3] empty:before:content-[attr(data-placeholder)]"
          data-placeholder={placeholder}
        />
      )}

      <Modal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Insert Link"
        description="Enter a destination URL starting with https://, http://, or /"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="notice-link-url"
              className="block text-xs font-bold uppercase tracking-wider text-[#4B5563] mb-1.5"
            >
              Link URL
            </label>
            <input
              id="notice-link-url"
              type="text"
              value={linkUrlInput}
              onChange={(e) => {
                setLinkUrlInput(e.target.value);
                if (linkError) setLinkError("");
              }}
              placeholder="https://..."
              className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none"
            />
            {linkError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{linkError}</p>
            )}
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setLinkModalOpen(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmInsertLink}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Insert Link
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
