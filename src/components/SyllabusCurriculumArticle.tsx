import { useMemo, useState, useRef } from "react";
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  Printer,
  Search,
  Sparkles,
  Type,
  X,
  Calendar,
  Building2,
  Info,
} from "lucide-react";
import type { SyllabusRecord } from "@/services/syllabusService";
import { renderMathAndChemistry } from "@/lib/katexRenderer";
import { sanitizeQuestionArticleHtml } from "@/utils/sanitizeHtml";
import { cn } from "@/utils/cn";

interface Props {
  syllabus: SyllabusRecord;
  course?: {
    id: string;
    name: string;
    code?: string | null;
    shortName?: string | null;
    slug?: string | null;
    semesters?: number | null;
    description?: string | null;
  } | null;
  college?: {
    id: string;
    name: string;
    shortName?: string | null;
    slug?: string | null;
  } | null;
}

/**
 * Lightweight academic Markdown/HTML to sanitized HTML parser.
 * Handles headings, bold/italics, bullet/numbered lists, tables, units, and math equations.
 */
export function parseCurriculumMarkdown(text: string): string {
  if (!text || !text.trim()) return "";

  // If already full HTML with tags, return raw to be sanitized
  if (/<(div|p|h[1-6]|table|ul|ol|section)\b/i.test(text)) {
    return text;
  }

  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  let inOrderedList = false;
  let inTable = false;
  let inUnitCard = false;

  const closeBlocks = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
    if (inOrderedList) {
      out.push("</ol>");
      inOrderedList = false;
    }
    if (inTable) {
      out.push("</tbody></table></div>");
      inTable = false;
    }
    if (inUnitCard) {
      out.push("</div>");
      inUnitCard = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    // Blank line
    if (!line) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (inOrderedList) {
        out.push("</ol>");
        inOrderedList = false;
      }
      continue;
    }

    // Markdown Table Row: | Col1 | Col2 |
    if (line.startsWith("|") && line.endsWith("|")) {
      const isDivider = /^\|[\s\-:|]+\|$/.test(line);
      if (isDivider) continue;

      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());

      if (!inTable) {
        closeBlocks();
        out.push(
          '<div class="overflow-x-auto my-4 rounded-xl border border-[#D9DEE5] bg-white"><table class="w-full text-left text-xs text-[#081C2C]"><thead class="bg-[#F8FAFC] border-b border-[#D9DEE5] font-mono font-bold text-[11px] uppercase tracking-wider text-[#667085]"><tr>'
        );
        cells.forEach((cell) => {
          out.push(`<th class="px-3.5 py-2.5 font-bold">${cell}</th>`);
        });
        out.push('</tr></thead><tbody class="divide-y divide-[#F1F3F5]">');
        inTable = true;
      } else {
        out.push("<tr>");
        cells.forEach((cell) => {
          out.push(`<td class="px-3.5 py-2 leading-relaxed">${cell}</td>`);
        });
        out.push("</tr>");
      }
      continue;
    } else if (inTable) {
      out.push("</tbody></table></div>");
      inTable = false;
    }

    // Heading 1 (# ...)
    if (line.startsWith("# ")) {
      closeBlocks();
      const content = line.slice(2).trim();
      out.push(
        `<h1 class="text-2xl sm:text-3xl font-extrabold text-[#081C2C] mt-8 mb-4 tracking-tight border-b border-[#D9DEE5] pb-3 flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-[#2563EB]"></span>${content}</h1>`
      );
      continue;
    }

    // Heading 2 (## ...) -> Semester or Major Module
    if (line.startsWith("## ")) {
      closeBlocks();
      const content = line.slice(3).trim();
      out.push(
        `<h2 class="text-lg sm:text-xl font-bold text-[#081C2C] mt-6 mb-3 tracking-tight border-b border-blue-100 pb-2 flex items-center gap-2.5"><span class="text-[#2563EB] font-mono text-sm">§</span><span>${content}</span></h2>`
      );
      continue;
    }

    // Heading 3 (### ...) -> Subject / Paper Header
    if (line.startsWith("### ")) {
      closeBlocks();
      const content = line.slice(4).trim();
      out.push(
        `<h3 class="text-base sm:text-lg font-bold text-[#2563EB] mt-5 mb-2 flex items-center gap-2"><span>${content}</span></h3>`
      );
      continue;
    }

    // Heading 4 (#### ...) -> Unit Block
    if (line.startsWith("#### ")) {
      closeBlocks();
      const content = line.slice(5).trim();
      out.push(
        `<div class="my-3 rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-4 shadow-2xs"><h4 class="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-2 text-[#2563EB] flex items-center gap-1.5"><span class="inline-block h-1.5 w-1.5 rounded-full bg-blue-600"></span>${content}</h4>`
      );
      inUnitCard = true;
      continue;
    }

    // Unordered List (- or *)
    if (/^[-*]\s+/.test(line)) {
      if (inOrderedList) {
        out.push("</ol>");
        inOrderedList = false;
      }
      if (!inList) {
        out.push('<ul class="my-2 space-y-1.5 pl-5 list-disc text-xs sm:text-sm text-[#334155] leading-relaxed">');
        inList = true;
      }
      const itemText = line.replace(/^[-*]\s+/, "");
      out.push(`<li>${formatInlineStyles(itemText)}</li>`);
      continue;
    }

    // Ordered List (1. 2. etc.)
    if (/^\d+\.\s+/.test(line)) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (!inOrderedList) {
        out.push('<ol class="my-2 space-y-1.5 pl-5 list-decimal text-xs sm:text-sm text-[#334155] leading-relaxed">');
        inOrderedList = true;
      }
      const itemText = line.replace(/^\d+\.\s+/, "");
      out.push(`<li>${formatInlineStyles(itemText)}</li>`);
      continue;
    }

    // Normal Paragraph / Text
    closeBlocks();
    out.push(`<p class="my-2 text-xs sm:text-sm text-[#334155] leading-relaxed">${formatInlineStyles(line)}</p>`);
  }

  closeBlocks();
  return out.join("\n");
}

function formatInlineStyles(s: string): string {
  return s
    // Bold: **text**
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-[#081C2C]">$1</strong>')
    // Italic: *text* or _text_
    .replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>')
    // Inline code: `code`
    .replace(/`([^`]+)`/g, '<code class="rounded bg-slate-100 border border-slate-200 px-1 py-0.5 font-mono text-[11px] text-[#2563EB]">$1</code>');
}

export function SyllabusCurriculumArticle({
  syllabus,
  course,
  college,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [fontSize, setFontSize] = useState<"compact" | "normal" | "large">("normal");
  const articleRef = useRef<HTMLDivElement>(null);

  const courseName = course?.name || syllabus.title;
  const courseCode = course?.code || course?.shortName || "";
  const collegeName = college?.shortName || college?.name || "Maharaja Purna Chandra Autonomous College";
  const regulationYear = syllabus.regulationYear;
  const totalSemesters = course?.semesters || 6;

  // Process rich syllabus text
  const rawText = (syllabus.extractedHtml || syllabus.description || "").trim();
  const hasCustomCurriculum = rawText.length > 50;

  // Render and sanitize full curriculum HTML
  const renderedArticleHtml = useMemo(() => {
    if (!hasCustomCurriculum) return "";
    const parsedHtml = parseCurriculumMarkdown(rawText);
    const withMath = renderMathAndChemistry(parsedHtml);
    return sanitizeQuestionArticleHtml(withMath);
  }, [rawText, hasCustomCurriculum]);

  // Handle Full Copy to Clipboard
  const handleCopyText = async () => {
    try {
      const header = `${courseName} (${courseCode}) Official Syllabus & Curriculum Scheme\nRegulation: ${regulationYear} | Institution: ${collegeName}\n\n`;
      const body = hasCustomCurriculum ? rawText : `Prescribed CBCS Syllabus for ${courseName} (${regulationYear}). Total ${totalSemesters} Semesters.\nDownload official PDF from: ${window.location.href}`;
      await navigator.clipboard.writeText(header + body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  // Handle Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      ref={articleRef}
      id="curriculum-article"
      className="rounded-2xl border border-[#D9DEE5] bg-white shadow-paper overflow-hidden mt-6 sm:mt-10"
      aria-labelledby="curriculum-article-heading"
      itemScope
      itemType="https://schema.org/Course"
    >
      {/* 1. Header Toolbar Banner */}
      <header className="border-b border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:px-6 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              <Sparkles className="h-3 w-3" />
              <span>DIGITAL CURRICULUM TRANSCRIPT</span>
            </span>
            <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
              REGULATION {regulationYear}
            </span>
            <span className="rounded-md bg-white border border-[#D9DEE5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#667085]">
              CBCS / NEP COMPLIANT
            </span>
          </div>

          <h2
            id="curriculum-article-heading"
            className="text-base sm:text-xl lg:text-2xl font-extrabold text-[#081C2C] tracking-tight leading-snug"
            itemProp="name"
          >
            {courseName} {courseCode ? `(${courseCode})` : ""} Complete Syllabus & Course Units
          </h2>
          <p className="mt-1 text-xs text-[#667085] font-mono">
            Official Course Curriculum prescribed by {collegeName} for {regulationYear} batch
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Font Size Selector */}
          <div className="inline-flex rounded-lg border border-[#D9DEE5] bg-white p-0.5 shadow-2xs text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setFontSize("compact")}
              className={cn(
                "px-2 py-1 rounded transition-colors cursor-pointer",
                fontSize === "compact"
                  ? "bg-[#081C2C] text-white font-bold"
                  : "text-[#667085] hover:text-[#081C2C]"
              )}
              title="Compact text size"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontSize("normal")}
              className={cn(
                "px-2 py-1 rounded transition-colors cursor-pointer",
                fontSize === "normal"
                  ? "bg-[#081C2C] text-white font-bold"
                  : "text-[#667085] hover:text-[#081C2C]"
              )}
              title="Normal text size"
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setFontSize("large")}
              className={cn(
                "px-2 py-1 rounded transition-colors cursor-pointer",
                fontSize === "large"
                  ? "bg-[#081C2C] text-white font-bold"
                  : "text-[#667085] hover:text-[#081C2C]"
              )}
              title="Large text size"
            >
              A+
            </button>
          </div>

          {/* Copy Syllabus Text */}
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors cursor-pointer min-h-[34px]"
            title="Copy syllabus text transcript to clipboard"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Copy Text</span>
              </>
            )}
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors cursor-pointer min-h-[34px]"
            title="Print this curriculum article"
          >
            <Printer className="h-3.5 w-3.5 text-[#667085]" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </header>

      {/* 2. Topic Search & Fast Jump Bar */}
      {hasCustomCurriculum && (
        <div className="border-b border-[#D9DEE5] bg-white px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98A2B3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter topics, units, or reference books..."
              className="w-full rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500/20 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs font-mono text-[#667085]">
            <span>Format:</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
              Unit-wise Breakdown
            </span>
          </div>
        </div>
      )}

      {/* 3. Article Content Canvas */}
      <div
        className={cn(
          "p-4 sm:p-8 transition-all",
          fontSize === "compact" && "text-xs",
          fontSize === "normal" && "text-sm",
          fontSize === "large" && "text-base"
        )}
      >
        {hasCustomCurriculum ? (
          /* Rendered rich curriculum text from database */
          <article
            className="prose max-w-none text-[#081C2C]"
            dangerouslySetInnerHTML={{ __html: renderedArticleHtml }}
          />
        ) : (
          <div className="space-y-5">
            {/* PDF Download Banner */}
            <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#081C2C] text-white shrink-0 mt-0.5">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#081C2C]">
                      Official Syllabus PDF — {courseName}
                    </h3>
                    <p className="mt-1 text-xs text-[#4B5563] leading-relaxed max-w-xl">
                      Unit-by-unit syllabus topics, paper codes, credit distribution, and prescribed readings for this {regulationYear} regulation syllabus are provided in the attached official PDF document.
                    </p>
                  </div>
                </div>

                {syllabus.fileUrl && (
                  <a
                    href={syllabus.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors"
                  >
                    <span>Open Official PDF</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Structured Academic & Exam Preparation Context */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 sm:p-5 space-y-2">
                <h4 className="text-sm font-semibold text-[#081C2C]">
                  Curriculum &amp; Credit Structure ({regulationYear})
                </h4>
                <p className="text-xs sm:text-[13px] text-[#4B5563] leading-relaxed">
                  The {courseName} syllabus at {collegeName} follows the {regulationYear} NEP/CBCS semester framework. Undergraduate programmes span up to 8 semesters while postgraduate programmes follow a 4-semester structure, combining Core/Major papers with Minor, Multidisciplinary (MDC), Ability Enhancement (AEC), Skill Enhancement (SEC), and Value Added (VAC) courses.
                </p>
              </div>

              <div className="rounded-xl border border-[#D9DEE5] bg-white p-4 sm:p-5 space-y-2">
                <h4 className="text-sm font-semibold text-[#081C2C]">
                  Assessment &amp; Exam Preparation Guide
                </h4>
                <p className="text-xs sm:text-[13px] text-[#4B5563] leading-relaxed">
                  Each semester paper is evaluated through Mid-Semester internal tests, End-Semester written examinations, and Practical/Lab assessments where applicable. Download the official PDF above to verify exact unit weightage and reference textbooks, then pair each unit with previous-year question papers in the Question Bank to spot recurring long-answer and short-note topics.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Footer Note */}
      <footer className="border-t border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#667085]">
        <span>
          © {regulationYear} {collegeName} · Official Syllabus Archive
        </span>
        <div className="flex items-center gap-3">
          <a
            href={syllabus.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#2563EB] transition-colors flex items-center gap-1"
          >
            <span>Original PDF</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </footer>
    </section>
  );
}
