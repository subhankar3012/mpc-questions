/**
 * MPC Questions: Production Static Site Generator & Prerenderer (SSG)
 *
 * Runs post-build (npm run build) to generate static, crawlable, AI-readable
 * HTML pages for all public routes, question papers, courses, subjects, years, docs, and sitemap.
 *
 * Enforces clean URL standard without trailing slash:
 * - Writes cleanPath.html so Cloudflare Pages serves /cleanPath directly as HTTP 200 OK without 308 redirect
 * - Sitemap URL = Canonical URL = Internal Link URL = Final HTTP 200 URL
 * - Prerenders separate HTML for /questions, /courses, /about, /contact, /donate, /upload, /courses/:slug
 * - Emits custom dist/404.html to eliminate Soft 404s
 * - Primary question paper canonical format: /questions/:id
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.resolve(ROOT_DIR, "dist");

const SITE_URL = "https://mpcquestions.com";
const SUPABASE_URL = "https://wkrdiyrtylwyhuhumcik.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg";

const R2_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function fetchFromSupabase(endpoint) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
      },
    });
    if (!res.ok) {
      console.warn(`[SSG] Supabase fetch failed for ${endpoint}: HTTP ${res.status}`);
      return [];
    }
    return await res.json();
  } catch (err) {
    console.warn(`[SSG] Network error fetching ${endpoint}:`, err.message);
    return [];
  }
}

function extractAssetTags(indexHtml) {
  let cssTag = "";
  let scriptTag = "";

  const assetsDir = path.join(DIST_DIR, "assets");
  if (fs.existsSync(assetsDir)) {
    const assetFiles = fs.readdirSync(assetsDir);
    const cssFiles = assetFiles.filter((f) => f.endsWith(".css"));
    if (cssFiles.length > 0) {
      cssTag = cssFiles
        .map((f) => `<link rel="stylesheet" crossorigin href="/assets/${f}">`)
        .join("\n    ");
    }

    const jsFiles = assetFiles.filter((f) => f.endsWith(".js") && f.startsWith("index-"));
    if (jsFiles.length > 0) {
      scriptTag = `<script type="module" crossorigin src="/assets/${jsFiles[0]}"></script>`;
    }
  }

  if (!cssTag) {
    const cssMatches = indexHtml.match(/<link[^>]+href=["'][^"']*\/assets\/[^"']+\.css["'][^>]*>/gi);
    if (cssMatches && cssMatches.length > 0) {
      cssTag = cssMatches.join("\n    ");
    }
  }

  if (!scriptTag) {
    const scriptMatch = indexHtml.match(/<script[^>]+type=["']module["'][^>]*src=["'][^"']+["'][^>]*><\/script>/i);
    if (scriptMatch) {
      scriptTag = scriptMatch[0];
    }
  }

  return { cssTag, scriptTag };
}

function renderHtmlPage({
  title,
  ogTitle,
  description,
  canonicalUrl,
  ogImage = `${SITE_URL}/pwa-512x512.png`,
  robots = "index, follow",
  jsonLd,
  bodyContent,
  cssTag,
  scriptTag,
}) {
  const effectiveOgTitle = ogTitle || title;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${escapeHtml(robots)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta name="theme-color" content="#081C2C" />

    <!-- Open Graph / Social Sharing -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="MPC Questions" />
    <meta property="og:title" content="${escapeHtml(effectiveOgTitle)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(effectiveOgTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

    <!-- Favicon & Icons -->
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />

    <!-- Web Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />

    ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
    ${cssTag}
  </head>
  <body class="bg-[#F7F7F4] text-[#081C2C] antialiased">
    <div id="root">
      ${bodyContent}
    </div>
    ${scriptTag}
  </body>
</html>`;
}

/**
 * Writes an individual static HTML file to dist.
 * Emits cleanPath.html so Cloudflare Pages Clean URLs serves /cleanPath directly as HTTP 200 without trailing-slash redirects.
 * Root "/" is written to dist/index.html.
 */
function writePage(subPath, html) {
  const cleanPath = subPath.replace(/^\/+|\/+$/g, "");
  if (!cleanPath) {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), html, "utf-8");
    return;
  }
  const targetFile = path.join(DIST_DIR, `${cleanPath}.html`);
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, "utf-8");
}

function renderSiteHeader() {
  return `
    <header class="border-b border-[#D9DEE5] bg-[#F7F7F4] sticky top-0 z-40">
      <div class="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6">
        <a href="/" class="flex items-center gap-3">
          <span class="font-extrabold text-[#081C2C] text-lg tracking-tight">MPC QUESTIONS</span>
        </a>
        <nav class="flex items-center gap-1.5 text-xs font-mono font-bold">
          <a href="/questions" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">QUESTION BANK</a>
          <a href="/courses" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">COURSES</a>
          <a href="/upload" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">UPLOAD</a>
        </nav>
      </div>
    </header>
  `;
}

function renderSiteFooter() {
  return `
    <footer class="border-t border-[#D9DEE5] bg-white py-8 text-center text-xs text-[#667085]">
      <p>© ${new Date().getFullYear()} MPC Questions: Free academic resource for students of MPC Autonomous College, Baripada.</p>
    </footer>
  `;
}

async function main() {
  console.log("==================================================");
  console.log("MPC Questions: Starting Static Site Prerenderer (SSG)");
  console.log("==================================================");

  if (!fs.existsSync(DIST_DIR)) {
    console.error("Error: dist/ directory not found. Please run 'vite build' first.");
    process.exit(1);
  }

  const baseIndexHtml = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf-8");
  const { cssTag, scriptTag } = extractAssetTags(baseIndexHtml);

  // 1. Fetch live public data
  console.log("[SSG] Fetching public question papers and courses from Supabase...");
  const rawPapers = await fetchFromSupabase(
    "question_papers?select=id,title,year,exam_type,semester,paper_code,created_at,uploaded_by_name,courses(id,name,short_name,slug),papers(id,name,slug,short_tag),paper_images(id,page_number,storage_key,ocr_text),paper_questions(id,question_number,sub_question,question_text,marks,page_number,topic,tags)&status=eq.approved"
  );

  const rawCourses = await fetchFromSupabase("courses?select=id,name,short_name,slug,description,is_active&is_active=eq.true");

  console.log(`[SSG] Loaded ${rawPapers.length} question papers, ${rawCourses.length} active courses.`);

  // Base indexable sitemap URLs (Clean, canonical, without trailing slash except root)
  const sitemapUrls = [
    { loc: `${SITE_URL}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE_URL}/questions`, priority: "0.9", changefreq: "daily" },
    { loc: `${SITE_URL}/courses`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_URL}/question-papers`, priority: "0.8", changefreq: "daily" },
    { loc: `${SITE_URL}/subjects`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_URL}/years`, priority: "0.7", changefreq: "weekly" },
    { loc: `${SITE_URL}/docs`, priority: "0.7", changefreq: "weekly" },
    { loc: `${SITE_URL}/about`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/contact`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/donate`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/upload`, priority: "0.6", changefreq: "weekly" },
    { loc: `${SITE_URL}/privacy`, priority: "0.4", changefreq: "monthly" },
    { loc: `${SITE_URL}/terms`, priority: "0.4", changefreq: "monthly" },
  ];

  // Map of question topics to discover repeated questions
  const topicFrequency = new Map();
  rawPapers.forEach((p) => {
    (p.paper_questions || []).forEach((q) => {
      if (q.topic) {
        const top = q.topic.toLowerCase().trim();
        const list = topicFrequency.get(top) || [];
        list.push({
          paperId: p.id,
          paperTitle: p.title,
          year: p.year,
          examType: p.exam_type,
          qNum: q.question_number,
        });
        topicFrequency.set(top, list);
      }
    });
  });

  // 2. Generate Prerendered HTML for Each Question Paper (PRIMARY CANONICAL: /questions/:id)
  console.log("[SSG] Prerendering individual question paper pages (/questions/:id)...");
  rawPapers.forEach((p) => {
    const courseShort = p.courses?.short_name || p.courses?.name || "Degree";
    const courseSlug = p.courses?.slug || "general";
    const paperName = p.papers?.name || "Subject";
    const paperSlug = p.papers?.slug || slugify(paperName);
    const shortTag = p.papers?.short_tag || "";
    const year = p.year;
    const sem = p.semester || 1;
    const examType = p.exam_type || "Regular";

    const questions = (p.paper_questions || []).sort(
      (a, b) => (a.page_number || 1) - (b.page_number || 1)
    );

    const images = (p.paper_images || []).sort(
      (a, b) => a.page_number - b.page_number
    );

    // Phase 9 title format: {Paper Name} | {Course Name} | MPC Questions
    const pageTitle = `${paperName} | ${courseShort} | MPC Questions`;
    const pageDescription = `Download the ${year} ${examType} ${paperName} question paper for ${courseShort} Semester ${sem} at MPC Autonomous College, Baripada.`;
    const canonicalUrl = `${SITE_URL}/questions/${p.id}`;

    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CreativeWork",
          name: p.title,
          headline: `${paperName} Question Paper, ${courseShort} Semester ${sem}, ${year}`,
          about: paperName,
          educationalLevel: `${courseShort} Semester ${sem}`,
          provider: {
            "@type": "EducationalOrganization",
            name: "MPC Autonomous College, Baripada",
          },
          publisher: {
            "@type": "Organization",
            name: "MPC Questions",
            url: SITE_URL,
          },
          datePublished: p.created_at,
          hasPart: questions.map((q) => ({
            "@type": "Question",
            name: `Question ${q.question_number}`,
            text: q.question_text,
            eduQuestionType: "Examination Question",
          })),
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
            { "@type": "ListItem", "position": 2, "name": "Question Papers", "item": `${SITE_URL}/question-papers` },
            { "@type": "ListItem", "position": 3, "name": `${year} Papers`, "item": `${SITE_URL}/question-papers/${year}` },
            { "@type": "ListItem", "position": 4, "name": `${year} ${paperName}`, "item": canonicalUrl },
          ],
        },
      ],
    };

    const bodyContent = `
      ${renderSiteHeader()}
      <main class="py-8 sm:py-12">
        <div class="mx-auto max-w-5xl px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/question-papers" class="hover:text-[#2563EB]">QUESTION PAPERS</a>
            <span>/</span>
            <a href="/question-papers/${year}" class="hover:text-[#2563EB]">${year}</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(paperName)}</span>
          </nav>

          <article class="bg-white rounded-2xl border border-[#D9DEE5] p-6 sm:p-8 shadow-sm mb-8">
            <div class="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-[11px] font-bold text-[#2563EB] uppercase mb-4">
              <span>AUTHENTIC EXAMINATION ARCHIVE</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold text-[#081C2C] tracking-tight">
              ${escapeHtml(year)} ${escapeHtml(paperName)} Question Paper
            </h1>
            <p class="mt-2 text-sm text-[#4B5563]">
              ${escapeHtml(p.title)} • MPC Autonomous College, Takhatpur, Baripada
            </p>

            <dl class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div class="bg-[#F7F7F4] p-3 rounded-xl border border-[#E5E7EB]">
                <dt class="text-[#667085] text-[10px] uppercase">Course</dt>
                <dd class="font-bold text-[#081C2C] mt-0.5">${escapeHtml(courseShort)}</dd>
              </div>
              <div class="bg-[#F7F7F4] p-3 rounded-xl border border-[#E5E7EB]">
                <dt class="text-[#667085] text-[10px] uppercase">Semester</dt>
                <dd class="font-bold text-[#081C2C] mt-0.5">Semester ${sem}</dd>
              </div>
              <div class="bg-[#F7F7F4] p-3 rounded-xl border border-[#E5E7EB]">
                <dt class="text-[#667085] text-[10px] uppercase">Year</dt>
                <dd class="font-bold text-[#081C2C] mt-0.5">${year}</dd>
              </div>
              <div class="bg-[#F7F7F4] p-3 rounded-xl border border-[#E5E7EB]">
                <dt class="text-[#667085] text-[10px] uppercase">Exam Type</dt>
                <dd class="font-bold text-[#2563EB] mt-0.5">${escapeHtml(examType)}</dd>
              </div>
            </dl>
          </article>

          <section class="bg-white rounded-2xl border border-[#D9DEE5] p-6 sm:p-8 shadow-sm mb-8" aria-labelledby="questions-heading">
            <div class="border-b border-[#E5E7EB] pb-4 mb-6 flex items-center justify-between">
              <div>
                <h2 id="questions-heading" class="text-xl font-bold text-[#081C2C]">
                  Extracted Questions (${questions.length})
                </h2>
                <p class="text-xs text-[#667085] mt-1">
                  Full transcript of questions from the examination paper. OCR verified & crawlable text.
                </p>
              </div>
              <span class="rounded bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 text-[11px] font-mono font-bold">
                CRAWLABLE TEXT
              </span>
            </div>

            <div class="space-y-4">
              ${questions.length === 0 ? `
                <p class="text-xs text-[#667085]">Questions for this paper are transcribed in the document pages below.</p>
              ` : questions.map((q) => {
                const topicItem = q.topic ? topicFrequency.get(q.topic.toLowerCase().trim()) : null;
                const otherYears = topicItem ? topicItem.filter(it => it.paperId !== p.id) : [];

                return `
                  <article class="bg-[#F7F7F4] rounded-xl border border-[#D9DEE5] p-4 sm:p-5">
                    <div class="flex items-center justify-between border-b border-[#E5E7EB] pb-2 mb-3">
                      <div class="flex items-center gap-2">
                        <h3 class="font-mono text-sm font-bold text-[#081C2C]">Question ${escapeHtml(q.question_number)}</h3>
                        ${q.marks ? `<span class="bg-white border border-[#D9DEE5] px-2 py-0.5 rounded font-mono text-[10px] font-bold text-[#2563EB]">[${q.marks} Marks]</span>` : ""}
                        ${q.topic ? `<span class="bg-blue-50 border border-blue-100 text-[#1E40AF] px-2 py-0.5 rounded text-[10px] font-semibold">${escapeHtml(q.topic)}</span>` : ""}
                      </div>
                      ${q.page_number ? `<span class="font-mono text-[11px] text-[#667085]">Page ${q.page_number}</span>` : ""}
                    </div>
                    <p class="text-sm text-[#1F2937] leading-relaxed">${escapeHtml(q.question_text)}</p>

                    ${otherYears.length > 0 ? `
                      <div class="mt-3 pt-2.5 border-t border-[#E5E7EB] text-xs text-amber-900 bg-amber-50/70 p-2.5 rounded-lg border border-amber-200">
                        <span class="font-bold">Appeared in previous papers:</span>
                        <span>Previously asked in ${otherYears.map(oy => `<a href="/questions/${oy.paperId}" class="underline font-semibold font-mono">${oy.year} ${oy.examType}</a>`).join(", ")}</span>
                      </div>
                    ` : ""}
                  </article>
                `;
              }).join("")}
            </div>
          </section>

          <section class="bg-white rounded-2xl border border-[#D9DEE5] p-6 sm:p-8 shadow-sm mb-8" aria-labelledby="pages-heading">
            <h2 id="pages-heading" class="text-xl font-bold text-[#081C2C] mb-4">
              Scanned Question Paper Pages (${images.length})
            </h2>
            <div class="space-y-6">
              ${images.map((img) => `
                <figure class="rounded-xl border border-[#D9DEE5] overflow-hidden bg-[#F7F7F4] p-3 text-center">
                  <img
                    src="${R2_BASE}/${escapeHtml(img.storage_key)}"
                    alt="${escapeHtml(year)} ${escapeHtml(paperName)} question paper page ${img.page_number}, MPC Autonomous College, Baripada"
                    loading="lazy"
                    class="mx-auto rounded-lg shadow-sm max-w-full"
                  />
                  <figcaption class="mt-2 text-xs font-mono text-[#667085]">
                    Page ${img.page_number}: ${escapeHtml(paperName)} (${year})
                  </figcaption>
                </figure>
              `).join("")}
            </div>
          </section>
        </div>
      </main>
      ${renderSiteFooter()}
    `;

    const html = renderHtmlPage({
      title: pageTitle,
      description: pageDescription,
      canonicalUrl,
      jsonLd,
      bodyContent,
      cssTag,
      scriptTag,
    });

    // Write primary canonical file: /questions/:id
    writePage(`questions/${p.id}`, html);
    sitemapUrls.push({ loc: `${SITE_URL}/questions/${p.id}`, priority: "0.8", changefreq: "monthly" });

    // Write permanent human-readable route for backwards compatibility (canonical strictly points to primary /questions/:id)
    writePage(`question-papers/${year}/${paperSlug}`, html);
    // Note: Do NOT push alias into sitemapUrls. Only primary canonical URL is submitted.
  });

  // 3. Generate Prerendered HTML for /questions (Question Bank Catalog)
  console.log("[SSG] Prerendering /questions (Question Bank catalog)...");
  const questionsPageHtml = renderHtmlPage({
    title: "Previous Year Question Papers | MPC Questions",
    description: "Browse and search previous-year question papers from MPC Autonomous College, Baripada across all courses, semesters, and subjects.",
    canonicalUrl: `${SITE_URL}/questions`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">QUESTION BANK</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-8 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            VERIFIED EXAMINATION REPOSITORY
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Previous Year Question Papers
          </h1>
          <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
            Browse authentic question papers from MPC Autonomous College, Baripada. Filter by course, semester, academic year, and exam type.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${rawPapers.map(p => `
            <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between gap-2 text-xs font-mono text-[#667085] mb-2">
                  <span class="font-bold text-[#2563EB]">${escapeHtml(p.courses?.short_name || "Course")} Sem ${p.semester || 1}</span>
                  <span>${p.year} • ${escapeHtml(p.exam_type || "Regular")}</span>
                </div>
                <h2 class="text-base font-bold text-[#081C2C] line-clamp-2">
                  <a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a>
                </h2>
              </div>
              <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between">
                <span class="text-xs text-[#667085] font-mono">${(p.paper_questions || []).length} questions</span>
                <a href="/questions/${p.id}" class="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#2563EB] hover:underline">
                  VIEW PAPER →
                </a>
              </div>
            </article>
          `).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("questions", questionsPageHtml);

  // 4. Generate Prerendered HTML for /courses (Academic Degree Programmes)
  console.log("[SSG] Prerendering /courses (Academic Degree Programmes)...");
  const coursesCatalogHtml = renderHtmlPage({
    title: "Courses | MPC Questions",
    description: "Explore academic degree programmes and courses at MPC Autonomous College, Baripada. Access archived examination question papers for BCA, MCA, B.Sc, B.Com, and BA programmes.",
    canonicalUrl: `${SITE_URL}/courses`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">COURSES</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-8 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            ACADEMIC CURRICULUM
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Academic Courses & Tracks
          </h1>
          <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
            Select your degree track to explore previous-year question papers organized semester-wise for MPC Autonomous College, Baripada.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${rawCourses.map(c => {
            const coursePapers = rawPapers.filter(p => p.courses?.slug === c.slug || p.courses?.id === c.id || p.course_id === c.id);
            return `
              <article class="bg-white rounded-2xl border border-[#D9DEE5] p-6 shadow-2xs hover:border-[#2563EB] transition-colors flex flex-col justify-between">
                <div>
                  <span class="inline-block rounded bg-[#F1F3F5] px-2.5 py-1 text-xs font-mono font-bold text-[#081C2C] mb-3">
                    ${escapeHtml(c.short_name || c.name)}
                  </span>
                  <h2 class="text-lg font-bold text-[#081C2C]">
                    <a href="/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(c.name)}</a>
                  </h2>
                  <p class="mt-2 text-xs text-[#667085] leading-relaxed line-clamp-3">
                    ${escapeHtml(c.description || `Examination archive for ${c.name} students at MPC Autonomous College.`)}
                  </p>
                </div>
                <div class="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono">
                  <span class="text-[#667085]">${coursePapers.length} paper(s) catalogued</span>
                  <a href="/courses/${c.slug}" class="font-bold text-[#2563EB] hover:underline">
                    VIEW PAPERS →
                  </a>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("courses", coursesCatalogHtml);

  // 5. Generate Prerendered HTML for each /courses/:courseSlug
  console.log(`[SSG] Prerendering ${rawCourses.length} course detail pages...`);
  rawCourses.forEach(c => {
    const coursePapers = rawPapers.filter(p => p.courses?.slug === c.slug || p.courses?.id === c.id || p.course_id === c.id);
    const courseName = c.name;
    const courseShort = c.short_name || c.name;

    const courseJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
        { "@type": "ListItem", "position": 2, "name": "Courses", "item": `${SITE_URL}/courses` },
        { "@type": "ListItem", "position": 3, "name": `${courseShort} Question Papers`, "item": `${SITE_URL}/courses/${c.slug}` }
      ]
    };

    const courseHtml = renderHtmlPage({
      title: `${courseName} Question Papers | MPC Questions`,
      description: `Browse authentic ${courseName} (${courseShort}) question papers by semester, subject, year, and exam type at MPC Autonomous College, Baripada.`,
      canonicalUrl: `${SITE_URL}/courses/${c.slug}`,
      jsonLd: courseJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/courses" class="hover:text-[#2563EB]">COURSES</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(courseShort)}</span>
          </nav>
          <div class="border-b border-[#D9DEE5] pb-8 mb-8">
            <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
              MPC AUTONOMOUS COLLEGE • ARCHIVE
            </span>
            <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
              ${escapeHtml(courseName)} Question Papers
            </h1>
            <p class="mt-2 text-base text-[#4B5563] max-w-3xl leading-relaxed">
              ${escapeHtml(c.description || `Previous year question papers for ${courseName} (${courseShort}) at MPC Autonomous College, Baripada.`)}
            </p>
          </div>

          <h2 class="text-xl font-bold text-[#081C2C] mb-4">Available Papers (${coursePapers.length})</h2>
          ${coursePapers.length === 0 ? `
            <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center text-sm text-[#667085]">
              <p>No question papers catalogued for this course yet.</p>
              <a href="/upload" class="inline-block mt-3 text-xs font-mono font-bold text-[#2563EB] underline">Upload a paper for this course →</a>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${coursePapers.map(p => `
                <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div class="text-xs font-mono text-[#667085] mb-2 flex justify-between">
                      <span class="text-[#2563EB] font-bold">Semester ${p.semester || 1}</span>
                      <span>${p.year} • ${escapeHtml(p.exam_type || "Regular")}</span>
                    </div>
                    <h3 class="text-base font-bold text-[#081C2C]">
                      <a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a>
                    </h3>
                  </div>
                  <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex justify-end">
                    <a href="/questions/${p.id}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">VIEW PAPER →</a>
                  </div>
                </article>
              `).join("")}
            </div>
          `}
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`courses/${c.slug}`, courseHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/courses/${c.slug}`, priority: "0.8", changefreq: "weekly" });
  });

  // 6. Generate Prerendered HTML for /question-papers and /question-papers/:year
  console.log("[SSG] Prerendering question-papers directory pages...");
  const distinctYears = Array.from(new Set(rawPapers.map((p) => p.year))).sort((a, b) => b - a);

  const allPapersCatalogHtml = renderHtmlPage({
    title: "Previous Year Question Papers Catalog | MPC Questions",
    description: "Browse all authentic previous-year question papers for MPC Autonomous College, Baripada across BCA, MCA, B.Sc ITM, B.Com, BA, and M.Sc programmes.",
    canonicalUrl: `${SITE_URL}/question-papers`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <h1 class="text-3xl font-extrabold text-[#081C2C] mb-4">Question Papers Archive</h1>
        <p class="text-sm text-[#4B5563] mb-6">Explore catalogued previous-year examination papers for MPC Autonomous College, Baripada.</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${rawPapers.map(p => `
            <article class="bg-white rounded-xl border border-[#D9DEE5] p-5 shadow-sm">
              <h2 class="text-base font-bold text-[#081C2C]"><a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a></h2>
              <p class="text-xs text-[#667085] mt-1">${p.year} • ${escapeHtml(p.courses?.short_name || "Course")} • Semester ${p.semester || 1}</p>
            </article>
          `).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("question-papers", allPapersCatalogHtml);

  distinctYears.forEach((year) => {
    const yearPapers = rawPapers.filter((p) => p.year === year);
    const yearBodyContent = `
        ${renderSiteHeader()}
        <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/question-papers" class="hover:text-[#2563EB]">QUESTION PAPERS</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C]">${year}</span>
          </nav>
          <h1 class="text-3xl font-extrabold text-[#081C2C] mb-2">${year} Question Papers Archive</h1>
          <p class="text-sm text-[#4B5563] mb-8">Archived semester examination papers conducted during academic year ${year}.</p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${yearPapers.map(p => `
              <article class="bg-white rounded-xl border border-[#D9DEE5] p-5 shadow-sm">
                <h2 class="text-base font-bold text-[#081C2C]"><a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a></h2>
                <p class="text-xs text-[#667085] mt-1">${escapeHtml(p.courses?.short_name || "Course")} • Semester ${p.semester || 1} • ${escapeHtml(p.exam_type || "Regular")}</p>
              </article>
            `).join("")}
          </div>
        </main>
        ${renderSiteFooter()}
      `;

    const yearHtml = renderHtmlPage({
      title: `${year} Question Papers | MPC Autonomous College | MPC Questions`,
      description: `Authentic examination papers for the year ${year} from Maharaja Purna Chandra Autonomous College, Baripada.`,
      canonicalUrl: `${SITE_URL}/question-papers/${year}`,
      bodyContent: yearBodyContent,
      cssTag,
      scriptTag,
    });
    writePage(`question-papers/${year}`, yearHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/question-papers/${year}`, priority: "0.8", changefreq: "weekly" });

    const yearsSpecificHtml = renderHtmlPage({
      title: `${year} Question Papers | MPC Autonomous College | MPC Questions`,
      description: `Browse all examination papers for academic year ${year} at MPC Autonomous College, Baripada.`,
      canonicalUrl: `${SITE_URL}/years/${year}`,
      bodyContent: yearBodyContent,
      cssTag,
      scriptTag,
    });
    writePage(`years/${year}`, yearsSpecificHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/years/${year}`, priority: "0.7", changefreq: "weekly" });
  });

  // 7. Generate Prerendered HTML for Subjects
  console.log("[SSG] Prerendering subjects directory and subject pages...");
  const subjectsMap = new Map();
  rawPapers.forEach((p) => {
    const name = p.papers?.name || "Subject";
    const slug = p.papers?.slug || slugify(name);
    const existing = subjectsMap.get(slug) || { name, slug, papers: [] };
    existing.papers.push(p);
    subjectsMap.set(slug, existing);
  });

  const subjectsIndexHtml = renderHtmlPage({
    title: "Subjects & Topics Archive | MPC Questions",
    description: "Browse all examination subjects and syllabus topics for MPC Autonomous College, Baripada.",
    canonicalUrl: `${SITE_URL}/subjects`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <h1 class="text-3xl font-extrabold text-[#081C2C] mb-4">Academic Subjects Directory</h1>
        <p class="text-sm text-[#4B5563] mb-6">Select a subject to view available question papers across all examination years.</p>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${Array.from(subjectsMap.values()).map(sub => `
            <article class="bg-white rounded-xl border border-[#D9DEE5] p-5 shadow-sm">
              <h2 class="text-base font-bold text-[#081C2C]"><a href="/subjects/${sub.slug}" class="hover:text-[#2563EB]">${escapeHtml(sub.name)}</a></h2>
              <p class="text-xs text-[#667085] mt-1">${sub.papers.length} question paper(s) catalogued</p>
            </article>
          `).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("subjects", subjectsIndexHtml);

  subjectsMap.forEach((sub) => {
    const subHtml = renderHtmlPage({
      title: `${sub.name} Question Papers | MPC Questions`,
      description: `View all previous-year examination papers for ${sub.name} at MPC Autonomous College, Baripada.`,
      canonicalUrl: `${SITE_URL}/subjects/${sub.slug}`,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/subjects" class="hover:text-[#2563EB]">SUBJECTS</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C]">${escapeHtml(sub.name.toUpperCase())}</span>
          </nav>
          <h1 class="text-3xl font-extrabold text-[#081C2C] mb-4">${escapeHtml(sub.name)} Question Papers</h1>
          <p class="text-sm text-[#4B5563] mb-6">${sub.papers.length} question papers available for this subject across catalogued years.</p>
          <div class="space-y-4">
            ${sub.papers.map(p => `
              <article class="bg-white rounded-xl border border-[#D9DEE5] p-5 shadow-sm flex items-center justify-between">
                <div>
                  <h2 class="text-base font-bold text-[#081C2C]"><a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a></h2>
                  <p class="text-xs text-[#667085] mt-1">${p.year} • ${escapeHtml(p.exam_type || "Regular")} • ${escapeHtml(p.courses?.short_name || "Course")}</p>
                </div>
                <a href="/questions/${p.id}" class="rounded-lg bg-[#081C2C] text-white px-3.5 py-2 font-mono text-xs font-bold hover:bg-[#2563EB]">VIEW</a>
              </article>
            `).join("")}
          </div>
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`subjects/${sub.slug}`, subHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/subjects/${sub.slug}`, priority: "0.8", changefreq: "weekly" });
  });

  // 8. Generate /years index
  const yearsIndexHtml = renderHtmlPage({
    title: "Examination Years Archive | MPC Questions",
    description: "Browse question papers by examination year for MPC Autonomous College, Baripada.",
    canonicalUrl: `${SITE_URL}/years`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <h1 class="text-3xl font-extrabold text-[#081C2C] mb-4">Examination Years Archive</h1>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${distinctYears.map(yr => `
            <article class="bg-white rounded-xl border border-[#D9DEE5] p-6 shadow-sm text-center">
              <h2 class="text-3xl font-mono font-black text-[#081C2C] mb-2"><a href="/years/${yr}" class="hover:text-[#2563EB]">${yr}</a></h2>
              <a href="/years/${yr}" class="font-mono text-xs font-bold text-[#2563EB]">VIEW ${yr} PAPERS →</a>
            </article>
          `).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("years", yearsIndexHtml);

  // 9. Generate Prerendered HTML for /docs
  console.log("[SSG] Prerendering /docs knowledge base...");
  const docsHtml = renderHtmlPage({
    title: "Documentation & Academic Guide | MPC Questions",
    description: "Comprehensive guide to finding, downloading, uploading, and OCR transcribing previous-year question papers for MPC Autonomous College, Baripada.",
    canonicalUrl: `${SITE_URL}/docs`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <h1 class="text-3xl font-extrabold text-[#081C2C] mb-4">Documentation & Archive Knowledge Base</h1>
        <p class="text-base text-[#4B5563] leading-relaxed mb-8">
          Welcome to the official documentation for MPC Questions. This archive provides authentic, free, and unrestricted access to examination papers of MPC Autonomous College, Baripada.
        </p>

        <section class="space-y-6">
          <article class="bg-white p-6 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C]">1. How Question Papers Are Collected</h2>
            <p class="mt-2 text-sm text-[#4B5563] leading-relaxed">
              Examination question papers are contributed by students, alumni, and faculty members of MPC Autonomous College after semester examinations conclude. Submissions undergo validation to ensure correct semester, year, and subject attribution.
            </p>
          </article>

          <article class="bg-white p-6 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C]">2. Multi-Page High-Definition Scans & Cloudflare R2</h2>
            <p class="mt-2 text-sm text-[#4B5563] leading-relaxed">
              All question papers are converted to high-clarity WebP format and served directly via Cloudflare R2 content delivery networks. Students can zoom, pan, view full-screen, or download all pages bundled in a high-speed ZIP file.
            </p>
          </article>

          <article class="bg-white p-6 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C]">3. OCR Text Extraction & AI Readability</h2>
            <p class="mt-2 text-sm text-[#4B5563] leading-relaxed">
              Each examination paper is transcribed using optical character recognition (OCR) and catalogued into structured question items. This enables full-text search, topic categorization, and allows accessibility tools and AI crawlers to parse questions directly from HTML text.
            </p>
          </article>
        </section>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("docs", docsHtml);

  // 10. Generate Prerendered HTML for /about
  console.log("[SSG] Prerendering /about...");
  const aboutHtml = renderHtmlPage({
    title: "About | MPC Questions",
    description: "About MPC Questions: an independent, student-built question paper archive for MPC Autonomous College, Baripada.",
    canonicalUrl: `${SITE_URL}/about`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">ABOUT</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            ARCHIVE MISSION
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            About MPC Questions
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            A digital academic repository built specifically for students of MPC Autonomous College, Baripada.
          </p>
        </div>

        <article class="space-y-6 text-base text-[#4B5563] leading-relaxed">
          <section class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C] mb-3">The Problem We Solve</h2>
            <p>
              For years, students preparing for semester examinations at MPC Autonomous College faced difficulties finding past question papers. Papers were scattered across WhatsApp groups, physical Xerox shops, or lost after senior batches graduated. MPC Questions was built to create a single, reliable, free digital home for all exam papers.
            </p>
          </section>

          <section class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C] mb-3">Independent & Student-Run</h2>
            <p>
              MPC Questions is an independent, non-profit academic resource maintained by students and alumni. It is not officially operated or administered by the MPC Autonomous College administration, but exists as a student initiative to support learning and examination preparation across all departments.
            </p>
          </section>

          <section class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5]">
            <h2 class="text-xl font-bold text-[#081C2C] mb-3">Campus Location</h2>
            <p class="font-mono text-sm">
              Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha 757003.
            </p>
          </section>
        </article>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("about", aboutHtml);

  // 11. Generate Prerendered HTML for /contact
  console.log("[SSG] Prerendering /contact...");
  const contactHtml = renderHtmlPage({
    title: "Contact | MPC Questions",
    description: "Get in touch with the student maintainers of MPC Questions for support, paper requests, or takedown inquiries.",
    canonicalUrl: `${SITE_URL}/contact`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">CONTACT</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            COMMUNICATION
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Contact & Support
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            Have questions, feedback, or missing question papers to report? Reach out to the student team.
          </p>
        </div>

        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5] space-y-6">
          <div>
            <h2 class="text-lg font-bold text-[#081C2C]">Support Email</h2>
            <p class="mt-1 text-sm text-[#4B5563]">
              For general inquiries, corrections, or contributor questions, email us at:
            </p>
            <p class="mt-2 font-mono text-sm font-bold text-[#2563EB]">
              contact@mpcquestions.com
            </p>
          </div>
          <div class="pt-4 border-t border-[#F1F3F5]">
            <h2 class="text-lg font-bold text-[#081C2C]">Contribute Question Papers</h2>
            <p class="mt-1 text-sm text-[#4B5563]">
              If you have question papers that are not yet in the archive, you can upload them directly via the <a href="/upload" class="text-[#2563EB] underline font-semibold">Upload Portal</a>.
            </p>
          </div>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("contact", contactHtml);

  // 12. Generate Prerendered HTML for /donate
  console.log("[SSG] Prerendering /donate...");
  const donateHtml = renderHtmlPage({
    title: "Support MPC Questions | MPC Questions",
    description: "Support the MPC Questions server hosting, Cloudflare R2 storage, and scanning infrastructure for MPC Autonomous College students.",
    canonicalUrl: `${SITE_URL}/donate`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">DONATE</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            COMMUNITY SUPPORT
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Support MPC Questions
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            Help cover Cloudflare R2 storage, server hosting, and domain costs to keep previous-year papers 100% free for all students.
          </p>
        </div>

        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5] space-y-6">
          <h2 class="text-lg font-bold text-[#081C2C]">Why Your Contribution Matters</h2>
          <p class="text-sm text-[#4B5563] leading-relaxed">
            MPC Questions hosts high-resolution, multi-page document scans for dozens of academic tracks. Every rupee donated goes directly towards cloud storage bandwidth, OCR compute resources, and domain renewal fees.
          </p>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("donate", donateHtml);

  // 13. Generate Prerendered HTML for /upload
  console.log("[SSG] Prerendering /upload...");
  const uploadHtml = renderHtmlPage({
    title: "Upload Question Paper | MPC Questions",
    description: "Contribute previous-year question papers to the MPC Autonomous College student archive. Fast image upload with verified page scanning.",
    canonicalUrl: `${SITE_URL}/upload`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">UPLOAD</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            COMMUNITY CONTRIBUTION
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Contribute a Question Paper
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            Upload clear photo scans of examination papers from MPC Autonomous College, Baripada. Help future batches prepare better.
          </p>
        </div>

        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5] space-y-4 text-sm text-[#4B5563]">
          <h2 class="text-lg font-bold text-[#081C2C]">Submission Guidelines</h2>
          <ul class="list-disc pl-5 space-y-2">
            <li>Ensure all pages are well-lit, fully flat, and text is readable.</li>
            <li>Select the correct degree course, semester, and examination year.</li>
            <li>Double-check paper title and subject code matching the question sheet.</li>
          </ul>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("upload", uploadHtml);

  // 14. Generate Prerendered HTML for /privacy and /terms
  console.log("[SSG] Prerendering /privacy and /terms...");
  const privacyHtml = renderHtmlPage({
    title: "Privacy Policy | MPC Questions",
    description: "Privacy policy and cookie disclosures for MPC Questions, the student question paper archive.",
    canonicalUrl: `${SITE_URL}/privacy`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">PRIVACY</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">Privacy Policy</h1>
          <p class="mt-2 text-sm text-[#4B5563]">MPC Questions respects user privacy and limits data collection strictly to what is necessary for repository operation.</p>
        </div>
        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5] text-sm text-[#4B5563]">
          <p>This digital repository does not require personal student accounts or login credentials to view, search, or download examination question papers.</p>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("privacy", privacyHtml);

  const termsHtml = renderHtmlPage({
    title: "Terms of Service | MPC Questions",
    description: "Terms of service and usage guidelines for the MPC Questions examination archive.",
    canonicalUrl: `${SITE_URL}/terms`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">TERMS</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">Terms of Service</h1>
          <p class="mt-2 text-sm text-[#4B5563]">Guidelines for accessing, sharing, and contributing materials to MPC Questions.</p>
        </div>
        <div class="bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5] text-sm text-[#4B5563]">
          <p>MPC Questions is an independent educational question paper repository created by and for students of MPC Autonomous College, Baripada.</p>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("terms", termsHtml);

  // 15. Generate /search page
  console.log("[SSG] Prerendering /search...");
  const searchHtml = renderHtmlPage({
    title: "Search Question Papers | MPC Questions",
    description: "Search through examination questions and past papers for MPC Autonomous College, Baripada.",
    canonicalUrl: `${SITE_URL}/search`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-5xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">SEARCH</span>
        </nav>
        <h1 class="text-3xl font-extrabold text-[#081C2C] tracking-tight mb-4">Search Question Papers</h1>
        <p class="text-base text-[#4B5563]">Type a subject, topic, or question keywords to find matching papers.</p>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("search", searchHtml);

  // 16. Generate 404.html for Cloudflare Pages native 404 handling
  console.log("[SSG] Generating 404.html...");
  const notFoundHtml = renderHtmlPage({
    title: "Page Not Found | MPC Questions",
    description: "The requested question paper or page could not be found in the MPC Questions archive.",
    canonicalUrl: `${SITE_URL}/404`,
    robots: "noindex, nofollow",
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-20 text-center max-w-xl mx-auto px-4">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 mb-6 font-mono text-2xl font-bold">
          404
        </div>
        <h1 class="text-3xl font-extrabold text-[#081C2C] tracking-tight">
          Page Not Found
        </h1>
        <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
          The examination paper, course, or page you requested does not exist or may have been relocated.
        </p>
        <div class="mt-8 flex flex-wrap justify-center gap-3 font-mono text-xs font-bold">
          <a href="/" class="rounded-xl bg-[#081C2C] text-white px-5 py-2.5 hover:bg-[#2563EB] transition-colors">
            RETURN TO HOME
          </a>
          <a href="/questions" class="rounded-xl bg-white border border-[#D9DEE5] text-[#081C2C] px-5 py-2.5 hover:border-[#081C2C] transition-colors">
            BROWSE QUESTION BANK
          </a>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("404", notFoundHtml);

  // 17. Inject Prerendered Semantic HTML into root index.html (Home Page)
  console.log("[SSG] Prerendering root Homepage (index.html)...");
  const homeBodyContent = `
    ${renderSiteHeader()}
    <main>
      <section class="py-16 sm:py-20 text-center max-w-4xl mx-auto px-4 sm:px-6">
        <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-4">
          MPC AUTONOMOUS COLLEGE, BARIPADA
        </span>
        <h1 class="text-4xl sm:text-5xl font-extrabold text-[#081C2C] tracking-tight leading-tight">
          MPC Questions
        </h1>
        <p class="mt-3 text-xl font-bold text-[#2563EB] sm:text-2xl">
          Previous-year question papers from MPC Autonomous College, Baripada
        </p>
        <p class="mt-4 text-base sm:text-lg text-[#4B5563] max-w-2xl mx-auto leading-relaxed">
          Find question papers by course, semester, subject, year, and exam type. A student-built archive to find and download previous-year examination papers.
        </p>

        <div class="mt-8 flex flex-wrap justify-center gap-4">
          <a href="/questions" class="rounded-xl bg-[#081C2C] text-white px-6 py-3 font-mono text-xs font-bold hover:bg-[#2563EB] transition-colors shadow-sm">
            BROWSE QUESTION BANK →
          </a>
          <a href="/courses" class="rounded-xl bg-white border border-[#D9DEE5] text-[#081C2C] px-6 py-3 font-mono text-xs font-bold hover:border-[#081C2C] transition-colors shadow-sm">
            EXPLORE COURSES
          </a>
        </div>
      </section>

      <section class="py-12 bg-white border-y border-[#D9DEE5]">
        <div class="max-w-5xl mx-auto px-4 sm:px-6">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center font-mono">
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${rawPapers.length > 0 ? `${rawPapers.length}+` : "0"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Question Papers Catalogued</span>
            </div>
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${rawCourses.length > 0 ? `${rawCourses.length}+` : "0"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Academic Degree Tracks</span>
            </div>
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${new Set(rawPapers.map(p => p.year).filter(Boolean)).size > 0 ? `${new Set(rawPapers.map(p => p.year).filter(Boolean)).size}+` : "0"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Examination Sessions</span>
            </div>
          </div>
        </div>
      </section>

      <section class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <h2 class="text-xl font-bold text-[#081C2C] mb-6">Latest Question Papers</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${rawPapers.slice(0, 6).map(p => `
            <article class="bg-white rounded-xl border border-[#D9DEE5] p-5 shadow-sm">
              <h3 class="text-base font-bold text-[#081C2C]"><a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a></h3>
              <p class="text-xs text-[#667085] mt-1">${p.year} • ${escapeHtml(p.exam_type || "Regular")} • ${escapeHtml(p.courses?.short_name || "Course")} Sem ${p.semester || 1}</p>
            </article>
          `).join("")}
        </div>
      </section>

      <section class="py-12 max-w-5xl mx-auto px-4 sm:px-6 border-t border-[#D9DEE5]">
        <h2 class="text-xl font-bold text-[#081C2C] mb-3">About MPC Questions</h2>
        <p class="text-sm text-[#4B5563] leading-relaxed">
          MPC Questions is an independent, student-built archive created to help students of Maharaja Purna Chandra (Autonomous) College, Baripada find previous-year examination papers quickly. Papers are contributed by students, reviewed for legibility, and organized by degree course, semester, subject, exam type, and year.
        </p>
        <p class="text-xs text-[#667085] mt-3 font-mono">
          Campus Location: Takhatpur, Baripada, Mayurbhanj, Odisha 757003
        </p>
      </section>
    </main>
    ${renderSiteFooter()}
  `;

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "MPC Questions",
        alternateName: "MPC Questions",
        description: "Student-built archive of previous-year question papers for MPC Autonomous College, Baripada."
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "MPC Questions",
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/pwa-512x512.png`,
        description: "Student-built archive of previous-year examination question papers for Maharaja Purna Chandra (Autonomous) College, Baripada, Odisha."
      }
    ]
  };

  const updatedIndexHtml = renderHtmlPage({
    title: "MPC Questions | Previous Year Papers | MPC Autonomous College",
    ogTitle: "MPC Questions: Previous Year Question Papers | MPC Autonomous College, Baripada",
    description: "Find previous-year question papers from MPC Autonomous College, Baripada. Search by course, semester, subject, year, and exam type.",
    canonicalUrl: `${SITE_URL}/`,
    jsonLd: homeJsonLd,
    bodyContent: homeBodyContent,
    cssTag,
    scriptTag,
  });

  fs.writeFileSync(path.join(DIST_DIR, "index.html"), updatedIndexHtml, "utf-8");

  // 18. Generate Dynamic sitemap.xml with 100% clean canonical URLs
  const uniqueSitemapMap = new Map();
  sitemapUrls.forEach(u => {
    if (!uniqueSitemapMap.has(u.loc)) {
      uniqueSitemapMap.set(u.loc, u);
    }
  });
  const uniqueSitemapUrls = Array.from(uniqueSitemapMap.values());
  console.log(`[SSG] Generating sitemap.xml with ${uniqueSitemapUrls.length} crawlable canonical URLs...`);
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniqueSitemapUrls.map(u => `  <url>
    <loc>${u.loc}</loc>
    <changefreq>${u.changefreq || "weekly"}</changefreq>
    <priority>${u.priority || "0.7"}</priority>
  </url>`).join("\n")}
</urlset>`;

  fs.writeFileSync(path.join(DIST_DIR, "sitemap.xml"), sitemapXml, "utf-8");
  fs.writeFileSync(path.join(ROOT_DIR, "public", "sitemap.xml"), sitemapXml, "utf-8");

  console.log("==================================================");
  console.log(`✓ SSG Complete! Generated static HTML for:`);
  console.log(`  - Root /index.html with pre-rendered semantic layout`);
  console.log(`  - Core sections: /questions, /courses, /about, /contact, /donate, /upload, /privacy, /terms, /docs, /search`);
  console.log(`  - ${rawCourses.length} academic courses (/courses/:slug)`);
  console.log(`  - ${rawPapers.length} question papers (/questions/:id)`);
  console.log(`  - ${distinctYears.length} examination years (/years/:year & /question-papers/:year)`);
  console.log(`  - ${subjectsMap.size} academic subjects (/subjects/:slug)`);
  console.log(`  - Custom /404.html for clean not-found response`);
  console.log(`  - /sitemap.xml with ${uniqueSitemapUrls.length} verified canonical URLs`);
  console.log("==================================================");
}

main().catch((err) => {
  console.error("[SSG] Fatal error generating static site:", err);
  process.exit(1);
});
