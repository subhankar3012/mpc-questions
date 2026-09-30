import { ArrowLeft, Download, FileX, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, ButtonLink } from "@/components/Button";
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

  usePageMeta(
    p ? `${p.subject} (${p.year} ${p.examType})` : "Question Paper",
    p ? `${p.subject} ${p.course} Semester ${p.semester} ${p.year} previous year question paper.` : undefined,
  );

  const pages = useMemo(() => (p ? p.pages.map((u) => resolvePageSrc(u, p)) : []), [p]);

  const onDownload = async () => {
    if (!p) return;
    setDownloading(true);
    try {
      await downloadPaper(p);
      toast("Paper downloaded");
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
          title: `${p.subject} — ${p.year} (${p.college} ${p.course})`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast("Link copied to clipboard");
    }
  };

  if (paper.error) {
    const notFound = paper.error instanceof ApiError && paper.error.kind === "not_found";
    return (
      <Container className="max-w-xl py-16 text-center">
        {notFound ? (
          <div>
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded bg-black/5 text-muted">
              <FileX className="h-6 w-6" aria-hidden />
            </div>
            <h1 className="text-xl font-bold text-ink">Question Paper Not Found</h1>
            <p className="mt-1 text-sm text-muted">The requested paper might have been moved or does not exist.</p>
            <div className="mt-6 flex justify-center gap-3">
              <ButtonLink to="/questions" variant="primary">
                Back to Question Bank
              </ButtonLink>
              <ButtonLink to="/upload" variant="secondary">
                Upload Paper
              </ButtonLink>
            </div>
          </div>
        ) : (
          <ErrorState error={paper.error} onRetry={paper.retry} />
        )}
      </Container>
    );
  }

  return (
    <Page>
      <Container className="max-w-5xl py-6 sm:py-8 pb-20 sm:pb-10">
        {/* Header section matching Prompt 15:
            ← Back to Question Bank

            Database Management Systems

            MPC · BCA · Semester 4
            2025 · End Semester
        */}
        <div className="mb-6">
          <Link
            to="/questions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Question Bank
          </Link>

          {p ? (
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                  {p.subject}
                </h1>
                <p className="mt-1 text-xs sm:text-sm font-medium text-ink-soft">
                  {p.college || "MPC"} · {p.course} · Semester {p.semester}
                </p>
                <p className="text-xs text-muted">
                  {p.year} · {p.examType}
                </p>
              </div>

              {/* Desktop quick actions */}
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onShare}
                  icon={<Share2 className="h-3.5 w-3.5" />}
                >
                  Share
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onDownload}
                  loading={downloading}
                  icon={<Download className="h-3.5 w-3.5" />}
                >
                  Download Paper
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="skeleton h-6 w-2/5" />
              <div className="skeleton h-4 w-1/4" />
            </div>
          )}
        </div>

        {/* Paper Viewer Component */}
        {p && (
          <PaperViewer
            pages={pages}
            title={`${p.subject} (${p.year})`}
            onDownload={onDownload}
            downloading={downloading}
          />
        )}
      </Container>
    </Page>
  );
}
