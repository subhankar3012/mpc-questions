import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ExternalLink } from "lucide-react";
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { Container, Page } from "@/components/Layout";
import { getArticleBySlug, STUDENT_ARTICLES } from "@/data/articlesData";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function ArticleDetailPage() {
  const { slug = "" } = useParams();
  const article = getArticleBySlug(slug);

  usePageMeta(
    article ? article.seoTitle : "Article Not Found | MPC Questions",
    article?.description || "MPC Autonomous College student guide.",
    undefined,
    { isNotFound: !article }
  );

  useEffect(() => {
    if (!article) return;
    const scriptId = "article-structured-data";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }

    const graph: Record<string, unknown>[] = [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        datePublished: article.updatedAt,
        dateModified: article.updatedAt,
        author: { "@type": "Organization", name: "MPC Questions" },
        publisher: {
          "@type": "Organization",
          name: "MPC Questions",
          logo: { "@type": "ImageObject", url: "https://mpcquestions.com/logo-512.png" },
        },
        mainEntityOfPage: `https://mpcquestions.com/articles/${article.slug}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://mpcquestions.com/" },
          { "@type": "ListItem", position: 2, name: "Articles", item: "https://mpcquestions.com/articles" },
          { "@type": "ListItem", position: 3, name: article.title, item: `https://mpcquestions.com/articles/${article.slug}` },
        ],
      },
    ];

    if (article.faqs.length > 0) {
      graph.push({
        "@type": "FAQPage",
        mainEntity: article.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      });
    }

    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [article]);

  if (!article) {
    return (
      <Page className="py-14">
        <Container className="max-w-3xl text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#081C2C]">Article not found</h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            The requested guide could not be found. Browse all student guides below.
          </p>
          <Link
            to="/articles"
            className="mt-5 inline-flex items-center gap-2 rounded-[8px] bg-[#081C2C] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[#2563EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Articles</span>
          </Link>
        </Container>
      </Page>
    );
  }

  const related = STUDENT_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);

  return (
    <Page>
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-7 sm:py-10 bg-archive-grid">
        <Container className="max-w-4xl">
          <div className="mb-3 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#667085]">
            <Link to="/" className="hover:text-[#081C2C]">Home</Link>
            <span>/</span>
            <Link to="/articles" className="hover:text-[#081C2C]">Articles</Link>
            <span>/</span>
            <span className="text-[#2563EB]">{article.category}</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-[#081C2C] leading-snug">
            {article.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#667085]">
            <span>{article.readTime}</span>
            <span>|</span>
            <span>Updated {article.updatedAt}</span>
            <span>|</span>
            <span>Session 2027-28 Reference</span>
          </div>
        </Container>
      </section>

      <Container className="max-w-4xl py-8 sm:py-12">
        {/* Quick Answer Box */}
        <div className="rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 sm:p-5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <CheckCircle2 className="h-4 w-4" />
            <span>Quick Answer</span>
          </div>
          <p className="mt-2 text-sm sm:text-base text-[#081C2C] leading-relaxed">
            {article.quickAnswer}
          </p>
        </div>

        {/* Article Sections */}
        <div className="mt-8 space-y-8">
          {article.sections.map((sec, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#081C2C] border-b border-[#E5E7EB] pb-2">
                {sec.heading}
              </h2>

              {sec.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm sm:text-[15.5px] text-[#374151] leading-relaxed">
                  {p}
                </p>
              ))}

              {sec.bullets && (
                <ul className="list-disc space-y-2 pl-5 text-sm sm:text-[15px] text-[#374151] leading-relaxed">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}

              {sec.table && (
                <div className="overflow-x-auto rounded-[12px] border border-[#D9DEE5] bg-white">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4]">
                        {sec.table.headers.map((h, hIdx) => (
                          <th
                            key={hIdx}
                            className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#081C2C]"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {sec.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#F7F7F4]/60">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3.5 py-2.5 text-[#1F2937]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sec.ctaLink && (
                <div className="pt-2">
                  <Link
                    to={sec.ctaLink.to}
                    className="inline-flex items-center gap-2 rounded-[8px] bg-[#081C2C] px-4 py-2.5 font-mono text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
                  >
                    <span>{sec.ctaLink.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* FAQ Section */}
        {article.faqs.length > 0 && (
          <section className="mt-10 rounded-[12px] border border-[#D9DEE5] bg-white p-5 sm:p-6">
            <h2 className="font-serif text-lg sm:text-xl font-medium text-[#081C2C]">
              Frequently Asked Questions
            </h2>
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {article.faqs.map((faq, i) => (
                <div key={i} className="py-3 first:pt-0 last:pb-0">
                  <h3 className="text-sm font-semibold text-[#081C2C]">{faq.q}</h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#4B5563] leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Official College Portal Links */}
        {(article.sources ?? article.officialLinks ?? []) && (article.sources ?? article.officialLinks ?? []).length > 0 && (
          <section className="mt-6 rounded-[12px] border border-[#D9DEE5] bg-white p-4 sm:p-5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#081C2C]">
              Official College Portal (mpcautocollege.org.in)
            </h2>
            <div className="mt-3 space-y-2.5">
              {(article.sources ?? article.officialLinks ?? []).map((lnk, i) => (
                <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-[8px] border border-[#E5E7EB] bg-[#F7F7F4] p-3">
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#081C2C]">{lnk.label}</p>
                    <p className="text-xs text-[#4B5563]">{lnk.note}</p>
                  </div>
                  <a
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#2563EB] hover:border-[#2563EB]"
                  >
                    <span>Visit Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Official Handbook Link */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#D9DEE5] bg-[#F7F7F4] p-4">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#374151]">
            <BookOpen className="h-4 w-4 text-[#2563EB]" />
            <span>Need the full official clauses and tables?</span>
          </div>
          <Link
            to={article.relatedDocPath}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>{article.relatedDocLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* More Guides */}
        <div className="mt-10 border-t border-[#D9DEE5] pt-8">
          {article.author && <p>By {article.author}</p>}
          {article.reviewer && article.last_reviewed && <p>Reviewed by {article.reviewer} on {article.last_reviewed}</p>}
          <AdSlot format="horizontal" />
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#667085]">
            More Student Guides
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                to={`/articles/${r.slug}`}
                className="rounded-[12px] border border-[#D9DEE5] bg-white p-4 hover:border-[#2563EB] transition-colors"
              >
                <span className="font-mono text-[10px] text-[#2563EB]">{r.category}</span>
                <p className="mt-1 text-sm font-medium text-[#081C2C] line-clamp-2">{r.title}</p>
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </Page>
  );
}
