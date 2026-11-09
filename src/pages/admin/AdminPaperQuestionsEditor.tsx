import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  Sparkles,
  Terminal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "@/components/Toast";
import { routes } from "@/config/routes";
import { getQuestion } from "@/services/api";
import { saveExtractedQuestionsArticle } from "@/services/questionPaperService";
import { parseQuestionsJsonFromHtml, runPaperVisionOcr } from "@/services/aiOcrService";
import { renderMathAndChemistry } from "@/lib/katexRenderer";
import { sanitizeQuestionArticleHtml } from "@/utils/sanitizeHtml";
import { logAdminAction } from "@/services/auditService";
import type { QuestionPaper, StructuredQuestion } from "@/types";

export default function AdminPaperQuestionsEditor() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [paper, setPaper] = useState<QuestionPaper | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editor states
  const [activeTab, setActiveTab] = useState<"code" | "structured" | "preview">("code");
  const [htmlContent, setHtmlContent] = useState("");
  const [structuredQuestions, setStructuredQuestions] = useState<StructuredQuestion[]>([]);
  const [ocrStatus, setOcrStatus] = useState<"pending" | "auto_extracted" | "admin_verified">("pending");

  // Left scan viewer controls
  const [currentScanIndex, setCurrentScanIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  // AI OCR Modal state
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => {
    return localStorage.getItem("mpc_gemini_api_key") || "";
  });
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState("");

  useEffect(() => {
    loadPaper();
  }, [id]);

  const loadPaper = async () => {
    setLoading(true);
    try {
      const data = await getQuestion(id);
      setPaper(data);
      const initialHtml = data.extractedQuestionsHtml || getDefaultInitialHtml(data);
      setHtmlContent(initialHtml);
      setStructuredQuestions(data.extractedQuestionsJson || parseQuestionsJsonFromHtml(initialHtml));
      setOcrStatus(data.ocrStatus || "pending");
    } catch {
      toast("Failed to load question paper details", "error");
    } finally {
      setLoading(false);
    }
  };

  const getDefaultInitialHtml = (p: QuestionPaper) => {
    return `<div class="paper-section">
  <h3 class="section-title">Group-A / Long Answer Questions</h3>

  <div class="question-item" id="q-1" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.1</span>
      <span class="q-marks">[15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <p>Write an essay on the fundamental principles of ${p.paperName || "this subject"}.</p>
      <div class="or-divider"><span>OR</span></div>
      <p>Answer the following sub-questions:</p>
      <ol type="a" class="sub-questions">
        <li>Discuss key concepts and definitions. <span class="q-marks-inline">[7.5]</span></li>
        <li>Explain modern real-world applications. <span class="q-marks-inline">[7.5]</span></li>
      </ol>
    </div>
  </div>
</div>`;
  };

  const handleHtmlChange = (newHtml: string) => {
    setHtmlContent(newHtml);
    setStructuredQuestions(parseQuestionsJsonFromHtml(newHtml));
  };

  // Quick insertion helpers for editor toolbar
  const insertSnippet = (snippet: string) => {
    const textarea = document.getElementById("ocr-html-textarea") as HTMLTextAreaElement | null;
    if (!textarea) {
      setHtmlContent((prev) => prev + "\n" + snippet);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const prev = htmlContent;
    const next = prev.substring(0, start) + snippet + prev.substring(end);
    setHtmlContent(next);
    setStructuredQuestions(parseQuestionsJsonFromHtml(next));

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 50);
  };

  // Save handler
  const handleSave = async (markVerified = true) => {
    if (!paper) return;
    setSaving(true);
    try {
      const statusToSave = markVerified ? "admin_verified" : ocrStatus;
      const res = await saveExtractedQuestionsArticle(paper.id, {
        html: htmlContent,
        json: structuredQuestions,
        ocrStatus: statusToSave,
      });

      if (res.success) {
        setOcrStatus(statusToSave);
        await logAdminAction({
          action: "QUESTION_ARTICLE_SAVE",
          targetType: "question_papers",
          targetId: paper.id,
          metadata: {
            paperTitle: paper.title,
            ocrStatus: statusToSave,
            questionsCount: structuredQuestions.length,
          },
        });
        toast(
          markVerified
            ? "Saved & Published as Verified Article! Crawlers can now index the questions."
            : "Draft saved successfully",
          "success"
        );
      } else {
        toast(res.message || "Failed to save article", "error");
      }
    } catch (err: any) {
      toast(err.message || "Failed to save article", "error");
    } finally {
      setSaving(false);
    }
  };

  // Run AI OCR from Cloudflare scans
  const handleRunOcr = async () => {
    if (!geminiKey.trim()) {
      toast("Please enter your Gemini API Key to run Vision OCR.", "error");
      return;
    }

    localStorage.setItem("mpc_gemini_api_key", geminiKey.trim());
    setOcrBusy(true);
    setOcrProgress("Initializing Cloudflare scanner...");

    try {
      const res = await runPaperVisionOcr(paper!.id, {
        apiKey: geminiKey.trim(),
        onProgress: (msg) => setOcrProgress(msg),
      });

      if (res.success && res.html) {
        setHtmlContent(res.html);
        setStructuredQuestions(res.json || parseQuestionsJsonFromHtml(res.html));
        setOcrStatus("auto_extracted");
        setShowOcrModal(false);
        toast("Vision OCR completed! All questions transcribed verbatim.", "success");
        setActiveTab("preview");
      } else {
        toast(res.message || "Failed to extract questions from images.", "error");
      }
    } catch (err: any) {
      toast(err.message || "Vision OCR failed.", "error");
    } finally {
      setOcrBusy(false);
      setOcrProgress("");
    }
  };

  const previewHtml = useMemo(() => {
    return sanitizeQuestionArticleHtml(renderMathAndChemistry(htmlContent));
  }, [htmlContent]);

  if (loading || !paper) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 bg-white p-6 rounded-2xl border border-[#D9DEE5] shadow-sm">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          <span className="font-mono text-sm font-bold text-[#081C2C]">Loading Question Paper &amp; Scans...</span>
        </div>
      </div>
    );
  }

  const pages = paper.pages || [];
  const currentImageUrl = pages[currentScanIndex] || "";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D9DEE5] bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(routes.admin.questions())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer shrink-0"
            title="Back"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#2563EB] uppercase">
                {paper.course} • Sem {paper.semester}
              </span>
              <span className="text-[#CBD5E1]">|</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.2 font-mono text-[10px] font-bold uppercase ${
                  ocrStatus === "admin_verified"
                    ? "bg-emerald-100 text-emerald-800"
                    : ocrStatus === "auto_extracted"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                ● {ocrStatus.replace("_", " ")}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-extrabold text-[#081C2C] truncate">
              {paper.year} {paper.paperName} {paper.paperCode ? `(${paper.paperCode})` : ""}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowOcrModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 font-mono text-xs font-bold text-[#2563EB] hover:bg-blue-100 transition-all cursor-pointer shadow-2xs"
            title="Run Gemini Multimodal Vision OCR"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Run AI OCR from Scans</span>
            <span className="md:hidden">AI OCR</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
            title="Save and publish verified HTML article"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save &amp; Publish</span>
          </button>

          <Link
            to={routes.question(paper.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white p-1.5 text-[#64748B] hover:text-[#081C2C] hover:border-[#081C2C] transition-colors"
            title="View Live Public Page"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Split-Screen Workspace (Module 2) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Pane: Cloudflare Scanned Paper Reference Viewer (5 cols) */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#D9DEE5] bg-[#0E1726] flex flex-col h-[400px] lg:h-[calc(100vh-61px)]">
          {/* Scan Controls Toolbar */}
          <div className="border-b border-white/10 bg-[#081C2C] p-2.5 px-4 flex items-center justify-between text-white text-xs font-mono">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Page:</span>
              <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-0.5">
                <button
                  type="button"
                  disabled={currentScanIndex === 0}
                  onClick={() => setCurrentScanIndex((p) => Math.max(0, p - 1))}
                  className="hover:text-blue-400 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="font-bold text-white">
                  {currentScanIndex + 1} / {pages.length}
                </span>
                <button
                  type="button"
                  disabled={currentScanIndex >= pages.length - 1}
                  onClick={() => setCurrentScanIndex((p) => Math.min(pages.length - 1, p + 1))}
                  className="hover:text-blue-400 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300"
                title="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300"
                title="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300"
                title="Rotate 90deg"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(1);
                  setRotation(0);
                }}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-slate-300"
                title="Reset Zoom"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Image Canvas */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-[#050D17]">
            {currentImageUrl ? (
              <div
                style={{
                  transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                  transition: "transform 0.15s ease",
                }}
                className="max-w-full"
              >
                <img
                  src={currentImageUrl}
                  alt={`Scanned page ${currentScanIndex + 1}`}
                  className="rounded-lg shadow-2xl max-w-full max-h-[70vh] object-contain border border-white/10"
                />
              </div>
            ) : (
              <div className="text-center text-slate-400 font-mono text-xs">
                No page image found for this paper.
              </div>
            )}
          </div>

          {/* Thumbnail Bar */}
          {pages.length > 1 && (
            <div className="border-t border-white/10 bg-[#081C2C] p-2 flex items-center gap-2 overflow-x-auto">
              {pages.map((pUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentScanIndex(idx)}
                  className={`relative shrink-0 rounded border-2 transition-all cursor-pointer overflow-hidden h-12 w-9 ${
                    currentScanIndex === idx ? "border-[#2563EB]" : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  <img src={pUrl} alt={`Thumb ${idx + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] font-mono text-white text-center">
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Pane: Extracted Question Text Article Editor (7 cols) */}
        <div className="lg:col-span-7 flex flex-col bg-white h-[calc(100vh-61px)]">
          {/* Editor Sub-Header: Tabs & Snippet Toolbar */}
          <div className="border-b border-[#D9DEE5] bg-[#F8FAFC] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[#E2E8F0] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  activeTab === "code" ? "bg-white text-[#081C2C] shadow-2xs" : "text-[#64748B] hover:text-[#081C2C]"
                }`}
              >
                <Code className="h-3.5 w-3.5" />
                <span>HTML / LaTeX Article</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("structured")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  activeTab === "structured" ? "bg-white text-[#081C2C] shadow-2xs" : "text-[#64748B] hover:text-[#081C2C]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Questions ({structuredQuestions.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  activeTab === "preview" ? "bg-white text-[#2563EB] shadow-2xs" : "text-[#64748B] hover:text-[#081C2C]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Live Preview</span>
              </button>
            </div>

            <span className="font-mono text-[11px] text-[#64748B]">
              UTF-8: Odia (ଓଡ଼ିଆ) • Hindi (हिन्दी) • KaTeX Math
            </span>
          </div>

          {/* Quick Snippet Bar (When in Code view) */}
          {activeTab === "code" && (
            <div className="border-b border-[#E2E8F0] bg-white px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto text-[11px] font-mono">
              <span className="text-[#94A3B8] font-bold text-[10px] uppercase shrink-0">Insert:</span>

              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    `<div class="question-item" id="q-${structuredQuestions.length + 1}" itemscope itemtype="https://schema.org/Question">\n  <div class="q-meta">\n    <span class="q-num">Q.${structuredQuestions.length + 1}</span>\n    <span class="q-marks">[15 Marks]</span>\n  </div>\n  <div class="q-body" itemprop="name">\n    <p>Question statement goes here...</p>\n  </div>\n</div>`
                  )
                }
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-[#081C2C] shrink-0"
              >
                + Question
              </button>

              <button
                type="button"
                onClick={() =>
                  insertSnippet(`<div class="or-divider"><span>OR</span></div>`)
                }
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-bold text-[#2563EB] shrink-0"
              >
                OR Choice
              </button>

              <button
                type="button"
                onClick={() =>
                  insertSnippet(`<ol type="a" class="sub-questions">\n  <li>Sub-question (a) text...</li>\n  <li>Sub-question (b) text...</li>\n</ol>`)
                }
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-[#4B5563] shrink-0"
              >
                + Sub (a)/(b)
              </button>

              <button
                type="button"
                onClick={() => insertSnippet(`$\\alpha + \\beta = \\gamma$`)}
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-purple-700 shrink-0"
              >
                Math $...$
              </button>

              <button
                type="button"
                onClick={() => insertSnippet(`$$\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}$$`)}
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-purple-700 shrink-0"
              >
                Block $$...$$
              </button>

              <button
                type="button"
                onClick={() => insertSnippet(`\\ce{H2SO4 -> 2H+ + SO4^2-}`)}
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-emerald-700 shrink-0"
              >
                Chemistry \\ce{}
              </button>

              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    `<table class="my-3">\n  <thead>\n    <tr><th>Component</th><th>Description</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Item 1</td><td>Value 1</td></tr>\n  </tbody>\n</table>`
                  )
                }
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-[#4B5563] shrink-0"
              >
                Table
              </button>

              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    `<figure class="q-diagram">\n  <svg viewBox="0 0 400 220" role="img" aria-label="Diagram description">\n    <rect x="20" y="20" width="360" height="180" rx="10" fill="#F8FAFC" stroke="#2563EB" stroke-width="2"/>\n    <text x="200" y="115" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#081C2C">Diagram Reconstructed</text>\n  </svg>\n  <figcaption><strong>Figure 1:</strong> Circuit/Block Diagram</figcaption>\n</figure>`
                  )
                }
                className="px-2 py-0.5 rounded border border-[#D9DEE5] hover:bg-[#F1F5F9] font-semibold text-[#081C2C] shrink-0"
              >
                Diagram SVG
              </button>

              <button
                type="button"
                onClick={() => insertSnippet(`ନିମ୍ନଲିଖିତ ପ୍ରଶ୍ନଗୁଡ଼ିକର ସଂକ୍ଷିପ୍ତ ଉତ୍ତର ଦିଅ:`)}
                className="px-2 py-0.5 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 font-bold text-amber-900 shrink-0"
                title="Odia sample text"
              >
                ଓଡ଼ିଆ Snippet
              </button>

              <button
                type="button"
                onClick={() => insertSnippet(`निम्नलिखित प्रश्नों के संक्षिप्त उत्तर लिखिए:`)}
                className="px-2 py-0.5 rounded border border-rose-300 bg-rose-50 hover:bg-rose-100 font-bold text-rose-900 shrink-0"
                title="Hindi sample text"
              >
                हिन्दी Snippet
              </button>
            </div>
          )}

          {/* Tab 1: Code Textarea */}
          {activeTab === "code" && (
            <div className="flex-1 p-3 overflow-hidden flex flex-col">
              <textarea
                id="ocr-html-textarea"
                value={htmlContent}
                onChange={(e) => handleHtmlChange(e.target.value)}
                placeholder="Paste or write transcribed questions in semantic HTML/LaTeX..."
                className="flex-1 w-full rounded-xl border border-[#D9DEE5] bg-[#081C2C] p-4 font-mono text-xs sm:text-sm text-slate-100 leading-relaxed focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 resize-none selection:bg-[#2563EB]/40"
                style={{
                  fontFamily: '"Space Mono", "Noto Sans Oriya", "Noto Sans Devanagari", monospace',
                }}
              />
            </div>
          )}

          {/* Tab 2: Structured Questions List */}
          {activeTab === "structured" && (
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {structuredQuestions.length === 0 ? (
                <div className="p-8 text-center text-xs font-mono text-[#64748B]">
                  No structured questions detected in HTML. Add &lt;div class="question-item" ...&gt; or run Vision OCR.
                </div>
              ) : (
                structuredQuestions.map((q, idx) => (
                  <div key={idx} className="rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-4 space-y-2">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#081C2C]">{q.q_no}</span>
                        {q.marks && (
                          <span className="font-mono text-[10px] font-bold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            [{q.marks} Marks]
                          </span>
                        )}
                        {q.has_diagram && (
                          <span className="font-mono text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Diagram Included
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-[#64748B]">Item #{idx + 1}</span>
                    </div>
                    <div
                      className="text-xs text-[#1F2937] leading-relaxed font-sans"
                      dangerouslySetInnerHTML={{ __html: sanitizeQuestionArticleHtml(renderMathAndChemistry(q.question_html)) }}
                    />
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Live Preview Tab (Module 2.2b) */}
          {activeTab === "preview" && (
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-white">
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-[#1E40AF] font-mono flex items-center justify-between">
                  <span>✓ Live Preview Render with KaTeX &amp; Unicode Fonts</span>
                  <span className="font-bold">{structuredQuestions.length} Questions</span>
                </div>

                {/* Rendered Semantic Article */}
                <article
                  className="question-paper-article"
                  itemProp="text"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI OCR Modal */}
      {showOcrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB] uppercase mb-1">
                  <Sparkles className="h-3 w-3" />
                  <span>Module 1 Multimodal Vision OCR</span>
                </div>
                <h3 className="text-lg font-bold text-[#081C2C]">
                  Run AI OCR Across {pages.length} Page Scan(s)
                </h3>
              </div>
              <button
                type="button"
                disabled={ocrBusy}
                onClick={() => setShowOcrModal(false)}
                className="text-[#64748B] hover:text-[#081C2C] p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              Downloads all high-resolution scans from Cloudflare storage and executes Gemini 2.5 Flash Vision OCR with strict verbatim transcription, multi-language Unicode, math, and diagram preservation.
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-[#081C2C] uppercase">
                Gemini API Key *
              </label>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
              <p className="text-[10px] text-[#64748B] font-mono">
                Key is stored securely in your browser's localStorage for future use.
              </p>
            </div>

            {ocrProgress && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-[#1E40AF] font-mono flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>{ocrProgress}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={ocrBusy}
                onClick={() => setShowOcrModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#081C2C]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={ocrBusy || !geminiKey.trim()}
                onClick={handleRunOcr}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-50 cursor-pointer"
              >
                {ocrBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{ocrBusy ? "Extracting..." : "Start Multimodal OCR"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
