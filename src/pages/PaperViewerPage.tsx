import { ArrowLeft, Check, Download, FileText, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { PaperViewer } from "@/components/PaperViewer";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { resolvePageSrc } from "@/lib/paperImage";
import { ApiError, downloadPaper, getQuestion, getQuestions } from "@/services/api";

export default function PaperViewerPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const paper = useQuery(() => getQuestion(id), [id]);
  const p = paper.data;
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch sibling papers for same course & subject
  const siblingsQuery = useQuery(
    () =>
      p
        ? getQuestions({ course: p.courseId, subject: p.subjectId })
        : Promise.resolve([]),
    [p?.courseId, p?.subjectId],
  );

  usePageMeta(
    p ? `${p.subject} (${p.year} ${p.examType})` : "Question Paper",
    p ? `${p.subject} — ${p.course} Semester ${p.semester} ${p.year} examination paper for MPC Autonomous College.` : undefined,
  );

  const pages = useMemo(() => (p ? p.pages.map((u) => resolvePageSrc(u, p)) : []), [p]);

  const onDownload = async () => {
    if (!p) return;
    setDownloading(true);
    try {
      await downloadPaper(p);
      toast("Paper downloaded successfully");
    } catch {
      toast("Download failed. Please try again.", "error");
    } finally {
      setDownloading(false);
    }
  };

  const onShare = async () => {
    if (!p) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${p.subject} — ${p.year} (${p.course} Sem ${p.semester})`,
          text: `View ${p.subject} (${p.year} ${p.examType}) question paper on MPC Questions`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast("Link copied to clipboard");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard");
      }
    }
  };

  if (paper.error) {
    const notFound = paper.error instanceof ApiError && paper.error.kind === "not_found";
    return (
      <Container className="max-w-xl py-16 text-center">
        {notFound ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <FileText className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Question Paper Not Found</h1>
            <p className="mt-1 text-xs text-[#667085] leading-relaxed">
              The requested paper might have been moved or does not exist in the current repository.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/questions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors"
              >
                Browse Question Bank
              </Link>
            </div>
          </div>
        ) : (
          <ErrorState error={paper.error} onRetry={paper.retry} />
        )}
      </Container>
    );
  }

  if (paper.loading || !p) {
    return (
      <Container className="max-w-5xl py-8">
        <PaperRowSkeleton count={3} />
      </Container>
    );
  }

  const otherYears = (siblingsQuery.data ?? []).filter((x) => x.id !== p.id);

  return (
    <Page>
      {/* 14. Document Header: Academic Archive Header */}
      <div className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-10 bg-archive-grid">
        <Container className="max-w-6xl">
          {/* Back link */}
          <Link
            to={`/questions?course=${p.courseId}`}
            className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#667085] hover:text-[#081C2C] transition-colors mb-4"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span>BACK TO QUESTION BANK</span>
          </Link>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div>
              {/* Top Tag: QUESTION PAPER / 2025 / BCA */}
              <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
                <span className="text-[#2563EB]">●</span>
                <span>QUESTION PAPER / {p.year} / {p.course}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">BARIPADA ARCHIVE</span>
              </div>

              {/* Large Title */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {p.subject}
              </h1>

              {/* Metadata underneath */}
              <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-xs text-[#667085]">
                <span className="font-bold text-[#081C2C]">{p.course}</span>
                <span>·</span>
                <span>Semester {p.semester}</span>
                <span>·</span>
                <span>{p.year}</span>
                <span>·</span>
                <span className="text-[#2563EB] font-semibold">{p.examType}</span>
                <span>·</span>
                <span className="text-[#98A2B3]">MPC Autonomous College</span>
              </div>
            </div>

            {/* Actions: Download PDF & Share */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:border-[#081C2C] transition-colors shadow-2xs"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
                <span>{copied ? "COPIED" : "SHARE"}</span>
              </button>

              <button
                type="button"
                onClick={onDownload}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{downloading ? "DOWNLOADING..." : "DOWNLOAD PDF"}</span>
              </button>
            </div>
          </div>
        </Container>
      </div>

      {/* Main Document Viewer Canvas: Large paper sitting on off-white workspace */}
      <section className="bg-[#F7F7F4] py-8 sm:py-12 border-b border-[#D9DEE5]">
        <Container className="max-w-5xl">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-3 sm:p-6 shadow-paper-elevated">
            <PaperViewer
              pages={pages}
              title={`${p.subject} (${p.year} ${p.examType})`}
              onDownload={onDownload}
              downloading={downloading}
            />
          </div>

          {/* Sibling Examination Years for Same Subject */}
          {otherYears.length > 0 && (
            <div className="mt-10 rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper">
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Examination History
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#081C2C] mb-4">
                Other Catalogued Years for {p.subjectShort}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {otherYears.map((other) => (
                  <Link
                    key={other.id}
                    to={`/questions/${other.id}`}
                    className="group flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3 text-xs transition-colors hover:border-[#2563EB] hover:bg-white"
                  >
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[#081C2C] group-hover:text-[#2563EB]">
                        {other.year}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-[#667085]">{other.examType}</span>
                    </div>
                    <span className="font-mono font-bold text-[#2563EB]">VIEW →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>
    </Page>
  );
}
