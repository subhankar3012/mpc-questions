import { useMemo, useState, useRef } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Printer,
  Search,
  Sparkles,
  X,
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

interface ParsedBlock {
  kind: "heading" | "bullet" | "paragraph";
  text: string;
}

interface ParsedSyllabusPage {
  pageNumber: number;
  label: string;
  blocks: ParsedBlock[];
  plainText: string;
  searchText: string;
  isLegacyFontNoise: boolean;
}

/**
 * Decode common HTML entities safely without injecting markup.
 */
function decodeEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    });
}

/**
 * Strip HTML tags into clean newline-preserving text.
 */
function htmlToCleanLines(html: string): string[] {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeEntities(withBreaks)
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\t+/g, " ");

  return decoded
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => {
      if (!line) return false;
      // Drop stray Page N header lines duplicated inside body
      if (/^page\s*\d+\s*$/i.test(line)) return false;
      // Drop lonely punctuation noise
      if (/^[\-–—_|.,:;•·*]+$/.test(line)) return false;
      return true;
    });
}

/**
 * Reflow broken PDF.js column wraps (e.g. "Multi\n-\ndiscip\nlinary" -> "Multidisciplinary")
 * and group into clean heading / bullet / paragraph blocks.
 */
function reflowLinesIntoBlocks(rawLines: string[]): ParsedBlock[] {
  if (rawLines.length === 0) return [];

  // Pass 1: join obvious mid-word hyphen breaks and tiny broken fragments
  const joined: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const cur = rawLines[i];
    if (joined.length === 0) {
      joined.push(cur);
      continue;
    }

    const prev = joined[joined.length - 1];
    const prevIsHeading = isHeadingLine(prev);
    const curIsHeading = isHeadingLine(cur);
    const curIsBullet = isBulletLine(cur);

    // If line is just "-" or hyphen continuation like "Multi" + "-" + "disciplinary"
    if (cur === "-" || cur === "&") {
      joined[joined.length - 1] = `${prev}${cur}`;
      continue;
    }
    if (prev.endsWith("-") && !prevIsHeading && !curIsHeading && !curIsBullet) {
      joined[joined.length - 1] = `${prev.slice(0, -1)}${cur}`;
      continue;
    }
    if (prev.endsWith("&") && !curIsHeading) {
      joined[joined.length - 1] = `${prev} ${cur}`;
      continue;
    }

    // Merge lowercase continuation lines belonging to the previous sentence/cell
    const startsLower = /^[a-z]/.test(cur);
    const prevEndsSentence = /[.!?:;]$/.test(prev);
    const prevIsTiny = prev.length <= 22 && !prevIsHeading && !prevEndsSentence;
    const curIsTinyFragment = cur.length <= 14 && !/^\d+[.)]?$/.test(cur) && !curIsHeading && !curIsBullet;

    if (!prevIsHeading && !curIsHeading && !curIsBullet && !prevEndsSentence) {
      if (startsLower && prev.length < 180) {
        joined[joined.length - 1] = `${prev} ${cur}`;
        continue;
      }
      if (curIsTinyFragment && prevIsTiny && (prev.length + cur.length) < 120) {
        joined[joined.length - 1] = `${prev} ${cur}`;
        continue;
      }
    }

    joined.push(cur);
  }

  // Pass 2: classify blocks and merge consecutive plain prose lines
  const blocks: ParsedBlock[] = [];
  for (const line of joined) {
    if (isHeadingLine(line)) {
      blocks.push({ kind: "heading", text: line });
      continue;
    }
    if (isBulletLine(line)) {
      blocks.push({ kind: "bullet", text: line.replace(/^[•·▪◦‣\-*]\s+/, "") });
      continue;
    }

    const prev = blocks[blocks.length - 1];
    if (
      prev &&
      prev.kind === "paragraph" &&
      prev.text.length < 420 &&
      !/[.!?]$/.test(prev.text)
    ) {
      prev.text = `${prev.text} ${line}`;
    } else {
      blocks.push({ kind: "paragraph", text: line });
    }
  }

  return blocks;
}

function isHeadingLine(line: string): boolean {
  if (line.length > 110) return false;
  return /^(table[\s\-]*[ivx\d]+|semester[\s\-]*[ivx\d]+|unit[\s\-]*[ivx\d]+|paper[\s\-]*[ivx\d]+|core[\s\-]*[ivx\d]+|major[\s\-]*[ivx\d]*|minor[\s\-]*[ivx\d]*|aec|sec|vac|mdc|course\s+(objectives?|outcomes?|structure|contents?|title|code)|learning\s+outcomes?|suggested\s+readings?|reference\s+books?|text\s+books?|evaluation|marks?\s+distribution|programme\s+outcomes?|syllabus\s+for)\b/i.test(
    line
  );
}

function isBulletLine(line: string): boolean {
  return /^([•·▪◦‣\-*]\s+|\d{1,2}[.)]\s+|[a-z][.)]\s+|\([a-zivx]+\)\s+)/i.test(line);
}

/**
 * Heuristic to detect broken non-Unicode legacy Odia PDF font encoding
 * (e.g. Akruti/Shree-Lipi CMaps where spaces decode as "ବ", matras break, or "≡" appears).
 */
function detectLegacyFontNoise(text: string): boolean {
  if (!text || text.length < 40) return false;
  if ((text.match(/\u2261/g) || []).length >= 2) return true;
  if ((text.match(/\u25CC/g) || []).length >= 3) return true;

  const odiaChars = (text.match(/[\u0B00-\u0B7F]/g) || []).length;
  if (odiaChars < 25) return false;

  // Classic Odisha Govt legacy Odia PDF signature: "ବ" replacing spaces between words
  const bSpaceArtifacts = (text.match(/[\u0B00-\u0B7F]ବ[\u0B00-\u0B7F]/g) || []).length;
  const weirdDigitsMix = (text.match(/[\u0B00-\u0B7F]\d[\u0B00-\u0B7F]|\dବ/g) || []).length;
  const ratio = (bSpaceArtifacts * 2 + weirdDigitsMix * 2) / odiaChars;
  return bSpaceArtifacts >= 3 && ratio >= 0.12;
}

/**
 * Extract structured page records from worker-generated `<section class="syllabus-page" data-page="N">` HTML.
 */
function parseStructuredSyllabusPages(rawHtml: string): ParsedSyllabusPage[] {
  if (!rawHtml || !/class=["'][^"']*syllabus-page/i.test(rawHtml)) {
    return [];
  }

  const sectionRegex =
    /<section[^>]*class=["'][^"']*syllabus-page[^"']*["'][^>]*data-page=["'](\d+)["'][^>]*>([\s\S]*?)<\/section>/gi;

  const pages: ParsedSyllabusPage[] = [];
  let match: RegExpExecArray | null;
  while ((match = sectionRegex.exec(rawHtml)) !== null) {
    const pageNumber = Number(match[1]) || pages.length + 1;
    const innerHtml = match[2] || "";
    const cleanLines = htmlToCleanLines(innerHtml);
    if (cleanLines.length === 0) continue;

    const blocks = reflowLinesIntoBlocks(cleanLines);
    const plainText = blocks.map((b) => b.text).join("\n");
    const isLegacyFontNoise = detectLegacyFontNoise(plainText);
    const firstMeaningful =
      blocks.find((b) => b.kind === "heading")?.text ||
      blocks[0]?.text ||
      `Page ${pageNumber}`;
    const label = isLegacyFontNoise
      ? "Odia content (legacy PDF font - open PDF to view)"
      : firstMeaningful.length > 78
        ? `${firstMeaningful.slice(0, 75).trim()}...`
        : firstMeaningful;

    pages.push({
      pageNumber,
      label,
      blocks,
      plainText,
      searchText: `page ${pageNumber} ${plainText}`.toLowerCase(),
      isLegacyFontNoise,
    });
  }

  return pages.sort((a, b) => a.pageNumber - b.pageNumber);
}

/**
 * Lightweight academic Markdown/HTML parser fallback for manually authored descriptions.
 */
export function parseCurriculumMarkdown(text: string): string {
  if (!text || !text.trim()) return "";

  if (/<(div|p|h[1-6]|table|ul|ol|section)\b/i.test(text)) {
    return text;
  }

  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  let inOrderedList = false;
  let inTable = false;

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
  };

  for (const raw of lines) {
    const line = raw.trim();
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

    if (line.startsWith("|") && line.endsWith("|")) {
      if (/^\|[\s\-:|]+\|$/.test(line)) continue;
      const cells = line.slice(1, -1).split("|").map((c) => c.trim());
      if (!inTable) {
        closeBlocks();
        out.push(
          '<div class="overflow-x-auto my-4 rounded-xl border border-[#D9DEE5] bg-white"><table class="w-full text-left text-xs text-[#081C2C]"><thead class="bg-[#F7F7F4] border-b border-[#D9DEE5] font-mono text-[11px] uppercase tracking-wider text-[#667085]"><tr>'
        );
        cells.forEach((cell) => out.push(`<th class="px-3.5 py-2.5 font-semibold">${cell}</th>`));
        out.push('</tr></thead><tbody class="divide-y divide-[#EEF0F3]">');
        inTable = true;
      } else {
        out.push("<tr>");
        cells.forEach((cell) => out.push(`<td class="px-3.5 py-2.5 align-top">${formatInline(cell)}</td>`));
        out.push("</tr>");
      }
      continue;
    } else if (inTable) {
      closeBlocks();
    }

    if (line.startsWith("### ")) {
      closeBlocks();
      out.push(`<h4 class="text-sm font-semibold text-[#081C2C] mt-5 mb-2">${formatInline(line.slice(4))}</h4>`);
      continue;
    }
    if (line.startsWith("## ")) {
      closeBlocks();
      out.push(`<h3 class="text-base font-semibold text-[#081C2C] mt-6 mb-2 border-b border-[#EEF0F3] pb-1.5">${formatInline(line.slice(3))}</h3>`);
      continue;
    }
    if (line.startsWith("# ")) {
      closeBlocks();
      out.push(`<h2 class="text-lg font-semibold text-[#081C2C] mt-6 mb-3">${formatInline(line.slice(2))}</h2>`);
      continue;
    }
    if (/^[\-*•]\s+/.test(line)) {
      if (!inList) {
        if (inOrderedList) {
          out.push("</ol>");
          inOrderedList = false;
        }
        out.push('<ul class="list-disc pl-5 space-y-1.5 my-2.5 text-[#374151]">');
        inList = true;
      }
      out.push(`<li>${formatInline(line.replace(/^[\-*•]\s+/, ""))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (!inOrderedList) {
        if (inList) {
          out.push("</ul>");
          inList = false;
        }
        out.push('<ol class="list-decimal pl-5 space-y-1.5 my-2.5 text-[#374151]">');
        inOrderedList = true;
      }
      out.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }

    closeBlocks();
    out.push(`<p class="my-2 text-[#374151] leading-relaxed">${formatInline(line)}</p>`);
  }

  closeBlocks();
  return out.join("\n");
}

function formatInline(str: string): string {
  return str
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-[#081C2C]">$1</strong>')
    .replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>')
    .replace(
      /`([^`]+)`/g,
      '<code class="rounded bg-[#F7F7F4] border border-[#D9DEE5] px-1 py-0.5 font-mono text-[11px] text-[#081C2C]">$1</code>'
    );
}

export function SyllabusCurriculumArticle({
  syllabus,
  course,
  college,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [fontSize, setFontSize] = useState<"compact" | "normal" | "large">("normal");
  const [expandedPages, setExpandedPages] = useState<Set<number>>(() => new Set([1, 2, 3]));
  const articleRef = useRef<HTMLDivElement>(null);

  const courseName = course?.name || syllabus.title;
  const courseCode = course?.code || course?.shortName || "";
  const collegeName = college?.shortName || college?.name || "M.P.C. (Autonomous) College, Baripada";
  const regulationYear = syllabus.regulationYear;
  const totalSemesters = course?.semesters || 6;

  const rawText = (syllabus.extractedHtml || syllabus.description || "").trim();
  const hasCustomCurriculum = rawText.length > 50;

  // Structured extracted pages from Cloudflare / Python worker
  const structuredPages = useMemo(() => parseStructuredSyllabusPages(rawText), [rawText]);
  const isStructured = structuredPages.length > 0;

  // Filtered pages when searching
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPages = useMemo(() => {
    if (!isStructured) return [];
    if (!normalizedQuery) return structuredPages;
    return structuredPages.filter((p) => p.searchText.includes(normalizedQuery));
  }, [structuredPages, normalizedQuery, isStructured]);

  // Fallback HTML only for non-structured custom markdown descriptions
  const renderedFallbackHtml = useMemo(() => {
    if (!hasCustomCurriculum || isStructured) return "";
    const parsedHtml = parseCurriculumMarkdown(rawText);
    const withMath = renderMathAndChemistry(parsedHtml);
    return sanitizeQuestionArticleHtml(withMath);
  }, [rawText, hasCustomCurriculum, isStructured]);

  const togglePage = (pageNum: number) => {
    setExpandedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  const allVisibleExpanded =
    filteredPages.length > 0 && filteredPages.every((p) => expandedPages.has(p.pageNumber));

  const toggleExpandAll = () => {
    if (allVisibleExpanded) {
      setExpandedPages(new Set());
    } else {
      setExpandedPages(new Set(filteredPages.map((p) => p.pageNumber)));
    }
  };

  const handleCopyText = async () => {
    try {
      const header = `${courseName}${courseCode ? ` (${courseCode})` : ""} Syllabus\nRegulation: ${regulationYear} | Institution: ${collegeName}\n\n`;
      const body = isStructured
        ? structuredPages.map((p) => `--- Page ${p.pageNumber} ---\n${p.plainText}`).join("\n\n")
        : hasCustomCurriculum
          ? htmlToCleanLines(rawText).join("\n")
          : `Prescribed syllabus for ${courseName} (${regulationYear}). Total ${totalSemesters} Semesters.\nDownload official PDF: ${window.location.href}`;
      await navigator.clipboard.writeText(header + body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const sizeClass =
    fontSize === "compact"
      ? "text-xs leading-relaxed"
      : fontSize === "large"
        ? "text-[15px] leading-7"
        : "text-[13px] sm:text-sm leading-relaxed";

  return (
    <section
      ref={articleRef}
      id="curriculum-article"
      className="rounded-xl border border-[#D9DEE5] bg-white overflow-hidden mt-6 sm:mt-8"
      aria-labelledby="curriculum-article-heading"
      itemScope
      itemType="https://schema.org/Course"
    >
      {/* 1. Clean Header Toolbar */}
      <header className="border-b border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:px-6 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded border border-[#D9DEE5] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#081C2C]">
              <Sparkles className="h-3 w-3 text-[#2563EB]" />
              <span>Syllabus Transcript</span>
            </span>
            <span className="rounded border border-[#D9DEE5] bg-white px-2 py-0.5 font-mono text-[10px] text-[#475467]">
              Regulation {regulationYear}
            </span>
            {isStructured && (
              <span className="rounded border border-[#D9DEE5] bg-white px-2 py-0.5 font-mono text-[10px] text-[#475467]">
                {structuredPages.length} pages indexed
              </span>
            )}
          </div>

          <h2
            id="curriculum-article-heading"
            className="text-base sm:text-xl font-semibold text-[#081C2C] tracking-[-0.02em] leading-snug"
            itemProp="name"
          >
            {courseName} {courseCode ? `(${courseCode})` : ""} Complete Syllabus &amp; Course Units
          </h2>
          <p className="mt-1 text-xs text-[#667085]">
            Structured reading view from the official {collegeName} syllabus PDF ({regulationYear}).
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-[#D9DEE5] bg-white p-0.5 text-[11px] font-mono">
            {(["compact", "normal", "large"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={cn(
                  "px-2 py-1 rounded transition-colors cursor-pointer",
                  fontSize === sz
                    ? "bg-[#081C2C] text-white font-medium"
                    : "text-[#667085] hover:text-[#081C2C]"
                )}
                title={`${sz} text size`}
              >
                {sz === "compact" ? "A-" : sz === "normal" ? "A" : "A+"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer min-h-[34px]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#475467]" />
                <span>Copy text</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer min-h-[34px]"
          >
            <Printer className="h-3.5 w-3.5 text-[#475467]" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </header>

      {/* 2. Search & Collapse Controls */}
      {hasCustomCurriculum && (
        <div className="border-b border-[#D9DEE5] bg-white px-4 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98A2B3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics, units, papers, or books..."
              className="w-full rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] pl-8 pr-8 py-1.5 text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#081C2C] focus:bg-white focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#081C2C] p-0.5 rounded cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {isStructured && (
            <div className="flex items-center gap-2.5 text-[11px] font-mono text-[#667085]">
              <span>
                {normalizedQuery
                  ? `${filteredPages.length} of ${structuredPages.length} pages match`
                  : `${structuredPages.length} pages`}
              </span>
              <button
                type="button"
                onClick={toggleExpandAll}
                className="rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1 text-[#081C2C] hover:bg-[#F7F7F4] transition-colors cursor-pointer"
              >
                {allVisibleExpanded ? "Collapse all" : "Expand all"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Structured Page-by-Page Template */}
      <div className={cn("p-4 sm:p-6 bg-[#F7F7F4]/40", sizeClass)}>
        {isStructured ? (
          filteredPages.length === 0 ? (
            <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#081C2C]">
                No syllabus pages matched &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-3 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-1.5 font-mono text-xs text-[#081C2C] hover:bg-white cursor-pointer"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPages.map((page) => {
                const isOpen = normalizedQuery.length > 0 || expandedPages.has(page.pageNumber);
                return (
                  <details
                    key={page.pageNumber}
                    open={isOpen}
                    className="rounded-xl border border-[#D9DEE5] bg-white overflow-hidden"
                  >
                    <summary
                      onClick={(e) => {
                        e.preventDefault();
                        togglePage(page.pageNumber);
                      }}
                      className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer select-none hover:bg-[#F7F7F4] transition-colors list-none"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#667085]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#667085]" />
                        )}
                        <span className="shrink-0 rounded border border-[#D9DEE5] bg-[#F7F7F4] px-2 py-0.5 font-mono text-[11px] font-medium text-[#081C2C] tabular-nums">
                          Page {page.pageNumber}
                        </span>
                        <span className="truncate text-xs sm:text-[13px] font-medium text-[#081C2C]">
                          {page.label}
                        </span>
                      </div>
                      {page.isLegacyFontNoise && (
                        <span className="hidden sm:inline-flex shrink-0 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-800">
                          Legacy font
                        </span>
                      )}
                    </summary>

                    <div className="border-t border-[#EEF0F3] px-4 py-4 sm:px-6 space-y-2.5 text-[#374151]">
                      {page.isLegacyFontNoise ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3">
                          <div className="text-xs text-[#475467] leading-relaxed">
                            <span className="font-medium text-[#081C2C]">
                              Legacy Odia PDF font detected on Page {page.pageNumber}.
                            </span>{" "}
                            This page in the official PDF uses an older non-Unicode font encoding, so extracted text cannot be rendered accurately. Please view this exact page in the original PDF.
                          </div>
                          {syllabus.fileUrl && (
                            <a
                              href={`${syllabus.fileUrl}#page=${page.pageNumber}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-[11px] font-medium text-[#081C2C] hover:bg-[#081C2C] hover:text-white transition-colors"
                            >
                              <span>Open Page {page.pageNumber} PDF</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        page.blocks.map((block, idx) => {
                          if (block.kind === "heading") {
                            return (
                              <h3
                                key={idx}
                                className="pt-2 pb-1 text-[13px] sm:text-[15px] font-semibold text-[#081C2C] border-b border-[#EEF0F3] tracking-[-0.01em]"
                              >
                                {block.text}
                              </h3>
                            );
                          }
                          if (block.kind === "bullet") {
                            return (
                              <div key={idx} className="flex items-start gap-2 pl-2">
                                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#667085]" />
                                <p className="leading-relaxed">{block.text}</p>
                              </div>
                            );
                          }
                          return (
                            <p key={idx} className="leading-relaxed whitespace-pre-line">
                              {block.text}
                            </p>
                          );
                        })
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          )
        ) : hasCustomCurriculum ? (
          <article
            className="rounded-xl border border-[#D9DEE5] bg-white p-5 sm:p-8 prose max-w-none text-[#081C2C]"
            dangerouslySetInnerHTML={{ __html: renderedFallbackHtml }}
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#D9DEE5] bg-white p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#081C2C] text-white shrink-0 mt-0.5">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-[#081C2C]">
                      Official Syllabus PDF: {courseName}
                    </h3>
                    <p className="mt-1 text-xs text-[#475467] leading-relaxed max-w-xl">
                      Unit-by-unit syllabus topics, paper codes, credit distribution, and prescribed readings for this {regulationYear} regulation syllabus are provided in the attached official PDF document.
                    </p>
                  </div>
                </div>

                {syllabus.fileUrl && (
                  <a
                    href={syllabus.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#081C2C] px-4 py-2 font-mono text-xs font-medium text-white hover:bg-[#1D3557] transition-colors"
                  >
                    <span>Open official PDF</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Footer Note */}
      <footer className="border-t border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#667085]">
        <span>
          {collegeName} · Regulation {regulationYear} Syllabus Archive
        </span>
        {syllabus.fileUrl && (
          <a
            href={syllabus.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#081C2C] transition-colors inline-flex items-center gap-1"
          >
            <span>Open original PDF</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </footer>
    </section>
  );
}
