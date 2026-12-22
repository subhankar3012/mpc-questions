import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Download,
  ExternalLink,
  FileText,
  Home as HomeIcon,
  Share2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { Container, Page } from "@/components/Layout";
import { SyllabusCurriculumArticle } from "@/components/SyllabusCurriculumArticle";
import { useToast } from "@/components/Toast";
import { getCanonicalUrl } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { downloadFileFromUrl } from "@/lib/downloadFile";
import { getSyllabusBySlug, getSyllabi } from "@/services/syllabusService";
import { copyTextWithFallback } from "@/utils/copyToClipboard";

export default function CourseSyllabusPage() {
  const { slug = "", courseSlug = "" } = useParams<{ slug?: string; courseSlug?: string }>();
  const lookupKey = slug || courseSlug;
  const navigate = useNavigate();
  const toast = useToast();

  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const syllabusQuery = useQuery(() => getSyllabusBySlug(lookupKey), [lookupKey]);
  const syllabus = syllabusQuery.data;

  const relatedSyllabiQuery = useQuery(
    () =>
      syllabus?.courseId
        ? getSyllabi({ courseId: syllabus.courseId }).then((items) =>
            items.filter((x) => x.id !== syllabus.id)
          )
        : Promise.resolve([]),
    [syllabus?.id, syllabus?.courseId]
  );

  const seoTitle = syllabus
    ? `${syllabus.course?.shortName || syllabus.title} Syllabus ${syllabus.regulationYear} | MPC Questions`
    : "Syllabus | MPC Questions";
  const description = syllabus
    ? syllabus.description ||
      `Official ${syllabus.regulationYear} CBCS/NEP syllabus for ${syllabus.course?.name || "MPC Autonomous College"}.`
    : undefined;

  usePageMeta(seoTitle, description, seoTitle, {
    isLoading: syllabusQuery.loading,
    isNotFound:
      !syllabusQuery.loading &&
      ((syllabusQuery.error as any)?.kind === "not_found" ||
        (!syllabusQuery.error && !syllabus)),
  });

  useEffect(() => {
    const prev = document.getElementById("mpc-syllabus-jsonld");
    if (prev) prev.remove();
    if (!syllabus) return;

    const script = document.createElement("script");
    script.id = "mpc-syllabus-jsonld";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Course",
      name: syllabus.title,
      description: syllabus.description || "Official CBCS/NEP Curriculum Syllabus",
      url: getCanonicalUrl(`/syllabus/${syllabus.slug || syllabus.id}`),
      provider: {
        "@type": "EducationalOrganization",
        name: "Maharaja Purna Chandra (Autonomous) College, Baripada",
      },
    });
    document.head.appendChild(script);
    return () => {
      document.getElementById("mpc-syllabus-jsonld")?.remove();
    };
  }, [syllabus?.id]);

  const handleDownloadPdf = async () => {
    if (!syllabus?.fileUrl || downloading) return;
    setDownloading(true);
    try {
      await downloadFileFromUrl(
        syllabus.fileUrl,
        `${syllabus.slug || "mpc-syllabus"}.pdf`
      );
      toast("Downloaded syllabus PDF.", "success");
    } catch {
      window.open(syllabus.fileUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const ok = await copyTextWithFallback(window.location.href);
    if (ok) {
      setCopied(true);
      toast("Syllabus link copied!", "success");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast("Unable to copy link", "error");
    }
  };

  return (
    <Page className="py-6 sm:py-10">
      <Container>
        <AsyncBoundary
          loading={syllabusQuery.loading}
          error={syllabusQuery.error}
          isEmpty={!syllabusQuery.loading && !syllabus}
          onRetry={syllabusQuery.retry}
          emptyTitle="This resource is unavailable or under review"
          emptyMessage="This syllabus could not be located or is pending review. Browse all MPC Autonomous College syllabi."
          emptyActionTo="/syllabus"
          emptyActionLabel="Back to Syllabi"
          skeletonPreset="article"
        >
          {syllabus && (
            <article className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <nav
                  className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-semibold text-[#667085]"
                  aria-label="Breadcrumb"
                >
                  <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB]">
                    <HomeIcon className="h-3.5 w-3.5" />
                    <span>HOME</span>
                  </Link>
                  <span>/</span>
                  <Link to="/syllabus" className="hover:text-[#2563EB]">
                    SYLLABI
                  </Link>
                  <span>/</span>
                  <span className="font-bold text-[#081C2C]">
                    {syllabus.course?.shortName || "CURRICULUM"}
                  </span>
                </nav>

                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-1.5 font-mono text-xs font-bold text-[#081C2C] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              </div>

              <header className="rounded-[12px] border border-[rgba(8,28,44,0.08)] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="rounded-[6px] bg-[#0F172A] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                    {syllabus.course?.shortName || "MPC"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(8,28,44,0.10)] bg-[#F7F7F4] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#334155]">
                    <Calendar className="h-3 w-3 text-[#1D4ED8]" strokeWidth={1.5} />
                    {syllabus.regulationYear} Regulation
                  </span>
                  {syllabus.semester && (
                    <span className="rounded-[6px] border border-[rgba(8,28,44,0.10)] bg-[#F7F7F4] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#0F172A]">
                      Semester {syllabus.semester}
                    </span>
                  )}
                </div>

                <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#0F172A]">
                  {syllabus.title}
                </h1>
                {syllabus.description && (
                  <p className="mt-2 text-sm text-[#475569]">{syllabus.description}</p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[rgba(8,28,44,0.06)] pt-4">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloading || !syllabus.fileUrl}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#0F172A] px-4 py-2 text-xs font-medium text-white transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.5} />
                    <span>{downloading ? "Downloading..." : "Download Official PDF"}</span>
                  </button>

                  {syllabus.fileUrl && (
                    <a
                      href={syllabus.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F7F7F4]"
                    >
                      <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
                      <span>Open in New Tab</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F7F7F4] cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-600" strokeWidth={1.5} /> : <Share2 className="h-4 w-4" strokeWidth={1.5} />}
                    <span>{copied ? "Copied" : "Share"}</span>
                  </button>

                  {syllabus.course?.slug && (
                    <Link
                      to={`/questions?dept=${encodeURIComponent(syllabus.course.id)}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-[#F7F7F4] px-4 py-2 text-xs font-medium text-[#0F172A] transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                    >
                      <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                      <span>View {syllabus.course.shortName} Papers →</span>
                    </Link>
                  )}
                </div>
              </header>

              {/* Inline PDF / Curriculum Article View */}
              {syllabus.fileUrl && (
                <section className="rounded-[12px] border border-[rgba(8,28,44,0.08)] bg-[#EFECE6] p-3 sm:p-4">
                  <div className="mb-2.5 flex items-center justify-between px-1 font-mono text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                      <FileText className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.5} />
                      Syllabus Document Viewer
                    </span>
                    {syllabus.fileSize && <span>{syllabus.fileSize} · PDF</span>}
                  </div>
                  <iframe
                    src={syllabus.fileUrl}
                    title={syllabus.title}
                    className="h-[72vh] w-full rounded-[8px] border border-[rgba(8,28,44,0.10)] bg-[#FCFBF9]"
                  />
                </section>
              )}

              {syllabus.course && (
                <SyllabusCurriculumArticle
                  syllabus={syllabus}
                  course={{
                    id: syllabus.course.id,
                    name: syllabus.course.name,
                    shortName: syllabus.course.shortName,
                    slug: syllabus.course.slug,
                    semesters: syllabus.course.durationSemesters || 6,
                  }}
                  college={
                    syllabus.college || {
                      id: syllabus.collegeId,
                      name: "MPC Autonomous College, Baripada",
                      shortName: "MPC",
                      slug: "mpc-autonomous-college",
                    }
                  }
                />
              )}

              {relatedSyllabiQuery.data && relatedSyllabiQuery.data.length > 0 && (
                <section className="rounded-2xl border border-[#D9DEE5] bg-white p-5">
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    Other Syllabus Regulations for {syllabus.course?.shortName}
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {relatedSyllabiQuery.data.map((rel) => (
                      <Link
                        key={rel.id}
                        to={`/syllabus/${encodeURIComponent(rel.slug || rel.id)}`}
                        className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-sm font-bold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        {rel.title} ({rel.regulationYear})
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </AsyncBoundary>
      </Container>
    </Page>
  );
}
