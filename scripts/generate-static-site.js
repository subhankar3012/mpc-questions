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

import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import katex from "katex";

if (dns && typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.resolve(ROOT_DIR, "dist");

const SITE_URL = "https://mpcquestions.com";
const SUPABASE_URL = "https://wkrdiyrtylwyhuhumcik.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg";

const R2_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

function renderServerSideMath(html) {
  if (!html) return "";
  let rendered = html.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
    try {
      const math = katex.renderToString(formula.trim(), {
        displayMode: true,
        output: "html",
        strict: false,
        throwOnError: false,
      });
      return `<div class="katex-block-wrapper overflow-x-auto my-3">${math}</div>`;
    } catch {
      return match;
    }
  });
  rendered = rendered.replace(/\$([^\$\n\r]+?)\$/g, (match, formula) => {
    try {
      return katex.renderToString(formula.trim(), {
        displayMode: false,
        output: "html",
        strict: false,
        throwOnError: false,
      });
    } catch {
      return match;
    }
  });
  return rendered;
}

function sanitizeServerSideHtml(html) {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "")
    .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'href="#"')
    .replace(/src\s*=\s*["']\s*javascript:[^"']*["']/gi, "");
}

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

async function fetchFromSupabase(endpoint, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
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
      if (attempt < retries) {
        console.warn(`[SSG] Network warning fetching ${endpoint} (attempt ${attempt}/${retries}): ${err.message}. Retrying...`);
        await new Promise((r) => setTimeout(r, 600 * attempt));
      } else {
        console.error(`[SSG] Network error fetching ${endpoint} after ${retries} attempts:`, err.message);
        return [];
      }
    }
  }
  return [];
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
  ogImage = `${SITE_URL}/og-image.png`,
  robots = "index, follow",
  jsonLd,
  metaRefresh,
  bodyContent,
  cssTag,
  scriptTag,
}) {
  const effectiveOgTitle = ogTitle || title;
  const isDefaultOgImage = ogImage.includes("og-image.png");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    ${metaRefresh ? `<meta http-equiv="refresh" content="${escapeHtml(metaRefresh)}" />` : ""}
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
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
    ${isDefaultOgImage ? `    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:alt" content="MPC Questions - Autonomous College Question Papers & Syllabi Archive" />` : ""}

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

    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-RMJ6MGDPR3"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());

      gtag('config', 'G-RMJ6MGDPR3');
    </script>

    <!-- Google AdSense -->
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6478099902530820" crossorigin="anonymous"></script>

    <!-- KaTeX Math Rendering CSS -->
    <link rel="stylesheet" href="/katex/katex.min.css" />

    <!-- Web Fonts (Latin, Odia, Devanagari, Math) -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Math&family=Noto+Sans+Oriya:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />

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
    <header class="border-b border-[#D9DEE5] bg-[#F7F7F4] sticky top-0 z-50">
      <div class="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6">
        <a href="/" class="flex items-center gap-3">
          <span class="font-extrabold text-[#081C2C] text-lg tracking-tight">MPC QUESTIONS</span>
        </a>
        <nav class="flex items-center gap-1.5 text-xs font-mono font-bold">
          <a href="/colleges" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">COLLEGES</a>
          <a href="/questions" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">QUESTION BANK</a>
          <a href="/courses" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">COURSES</a>
          <a href="/syllabus" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">SYLLABUS</a>
          <a href="/upload" class="px-3.5 py-1.5 rounded-lg text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/80 transition-all">UPLOAD</a>
        </nav>
      </div>
    </header>
  `;
}

function renderSiteFooter() {
  return `
    <footer class="border-t border-[#D9DEE5] bg-white py-8 text-center text-xs text-[#667085]">
      <div class="flex justify-center items-center gap-4 mb-3">
        <a
          href="https://www.instagram.com/mpcquestions?srtk=MXB2dGVpZmMxdDZzcA=="
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Follow MPC Questions on Instagram"
          class="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border border-[#D9DEE5] bg-white hover:border-[#d6249f]/50 shadow-2xs transition-all"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" class="inline-block shrink-0">
            <defs>
              <radialGradient id="ig-static-grad" cx="15%" cy="100%" r="125%" fx="15%" fy="100%">
                <stop offset="0%" stop-color="#fdf497" />
                <stop offset="12%" stop-color="#fdf497" />
                <stop offset="45%" stop-color="#fd5949" />
                <stop offset="65%" stop-color="#d6249f" />
                <stop offset="90%" stop-color="#285AEB" />
              </radialGradient>
            </defs>
            <rect width="24" height="24" rx="6.5" fill="url(#ig-static-grad)"></rect>
            <rect x="4.5" y="4.5" width="15" height="15" rx="4.2" stroke="#ffffff" stroke-width="1.8" fill="none"></rect>
            <circle cx="12" cy="12" r="3.7" stroke="#ffffff" stroke-width="1.8" fill="none"></circle>
            <circle cx="16.5" cy="7.5" r="1.15" fill="#ffffff"></circle>
          </svg>
          <span class="text-xs font-bold text-[#081C2C]">@mpcquestions</span>
          <span class="text-[10px] text-[#667085]">• Follow on Instagram</span>
        </a>
      </div>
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
  console.log("[SSG] Fetching public academic hierarchy from Supabase...");
  const rawColleges = await fetchFromSupabase(
    "colleges?select=id,name,short_name,slug,description,city,district,state,website,logo_url,banner_url,is_active&is_active=eq.true"
  );
  const rawCourseTypes = await fetchFromSupabase(
    "course_types?select=id,name,slug,college_id,sort_order,is_active&is_active=eq.true"
  );
  const rawSubjectTypes = await fetchFromSupabase(
    "subject_types?select=id,name,slug,college_id,course_type_id,sort_order,is_active&is_active=eq.true"
  );
  const rawCollegeDegreeTypes = await fetchFromSupabase(
    "college_degree_types?select=id,college_id,course_type_id,is_active&is_active=eq.true"
  );
  const rawCollegeDegreeSubjectTypes = await fetchFromSupabase(
    "college_degree_subject_types?select=id,college_id,course_type_id,subject_type_id,is_active&is_active=eq.true"
  );
  const rawCourses = await fetchFromSupabase(
    "courses?select=id,college_id,course_type_id,subject_type_id,name,short_name,slug,description,duration_semesters,is_active,mode,sort_order&is_active=eq.true"
  );
  const rawPapers = await fetchFromSupabase(
    "question_papers?select=id,college_id,course_id,paper_id,title,year,exam_type,semester,paper_code,extracted_questions_html,extracted_questions_json,ocr_status,created_at,uploaded_by_name,courses(id,name,short_name,slug),papers(id,name,slug,short_tag),paper_images(id,page_number,storage_key,ocr_text),paper_questions(id,question_number,sub_question,question_text,marks,page_number,topic,tags)&status=eq.approved"
  );

  console.log(`[SSG] Loaded ${rawColleges.length} colleges, ${rawCourseTypes.length} degree types, ${rawSubjectTypes.length} streams, ${rawCollegeDegreeTypes.length} degree mappings, ${rawCollegeDegreeSubjectTypes.length} stream mappings, ${rawCourses.length} active courses, ${rawPapers.length} question papers.`);

  // Fetch live syllabi from Supabase
  console.log("[SSG] Fetching official syllabi records from Supabase...");
  const rawSyllabi = await fetchFromSupabase(
    "syllabi?select=id,college_id,course_id,regulation_year,academic_session,title,semester,file_url,file_size,page_count,description,is_active,status,colleges(id,name,short_name,slug),courses(id,name,short_name,slug,duration_semesters)&is_active=eq.true&status=eq.approved"
  );
  console.log(`[SSG] Loaded ${rawSyllabi.length} live syllabus records from Supabase.`);

  // Base indexable sitemap URLs (Clean, canonical, without trailing slash except root)
  const sitemapUrls = [
    { loc: `${SITE_URL}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE_URL}/colleges`, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE_URL}/questions`, priority: "0.9", changefreq: "daily" },
    { loc: `${SITE_URL}/courses`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_URL}/syllabus`, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE_URL}/question-papers`, priority: "0.8", changefreq: "daily" },
    { loc: `${SITE_URL}/subjects`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE_URL}/years`, priority: "0.7", changefreq: "weekly" },
    { loc: `${SITE_URL}/docs`, priority: "0.7", changefreq: "weekly" },
    { loc: `${SITE_URL}/about`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/contact`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/donate`, priority: "0.6", changefreq: "monthly" },
    { loc: `${SITE_URL}/upload`, priority: "0.6", changefreq: "weekly" },
    { loc: `${SITE_URL}/syllabus/upload`, priority: "0.6", changefreq: "weekly" },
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

    const codeTag = p.paper_code || (p.papers && p.papers.short_tag) || "PYQ";
    const pageTitle = `${paperName} (${codeTag}) ${year} Question Paper: Full Questions & PDF`;
    const pageDescription = `Complete transcribed question paper for ${paperName} (${codeTag}) ${year} (${courseShort} Semester ${sem}). View full questions verbatim, equations, diagrams, and download high-resolution scanned PDF.`;
    const canonicalUrl = `${SITE_URL}/questions/${p.id}`;

    let structuredQuestionsList = [];
    if (p.extracted_questions_json) {
      try {
        const parsed = typeof p.extracted_questions_json === "string" ? JSON.parse(p.extracted_questions_json) : p.extracted_questions_json;
        if (Array.isArray(parsed) && parsed.length > 0) {
          structuredQuestionsList = parsed;
        }
      } catch (e) {}
    }

    const questionNodes = (structuredQuestionsList.length > 0 ? structuredQuestionsList : questions).map((q, idx) => ({
      "@type": "Question",
      position: idx + 1,
      name: q.q_no ? `Question ${q.q_no}` : (q.question_number ? `Question ${q.question_number}` : `Question ${idx + 1}`),
      text: q.question_html ? q.question_html.replace(/<[^>]*>?/gm, "").trim() : (q.question_text || ""),
      eduQuestionType: "Examination Problem",
      isPartOf: `${canonicalUrl}#quiz`,
    }));

    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
            { "@type": "ListItem", "position": 2, "name": "Question Papers", "item": `${SITE_URL}/question-papers` },
            { "@type": "ListItem", "position": 3, "name": `${year} Papers`, "item": `${SITE_URL}/question-papers/${year}` },
            { "@type": "ListItem", "position": 4, "name": `${year} ${paperName}`, "item": canonicalUrl },
          ],
        },
        {
          "@type": "LearningResource",
          "@id": `${canonicalUrl}#learning-resource`,
          name: pageTitle,
          description: pageDescription,
          learningResourceType: "Past Examination Question Paper",
          educationalLevel: `${courseShort} Semester ${sem}`,
          assesses: paperName,
          inLanguage: ["en", "or", "hi"],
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
        },
        {
          "@type": "Quiz",
          "@id": `${canonicalUrl}#quiz`,
          name: `${paperName} Examination Paper ${year}`,
          about: {
            "@type": "Thing",
            name: paperName,
          },
          hasPart: questionNodes,
        },
      ],
    };

    let renderedArticleHtml = "";
    if (p.extracted_questions_html && p.extracted_questions_html.trim().length > 0) {
      renderedArticleHtml = sanitizeServerSideHtml(renderServerSideMath(p.extracted_questions_html));
    } else if (questions.length > 0) {
      renderedArticleHtml = `
        <div class="paper-section">
          <h3 class="section-title">Group-A / Long &amp; Short Answer Questions</h3>
          ${questions.map((q) => {
            const topicItem = q.topic ? topicFrequency.get(q.topic.toLowerCase().trim()) : null;
            const otherYears = topicItem ? topicItem.filter(it => it.paperId !== p.id) : [];
            return `
              <div class="question-item" id="q-${escapeHtml(q.question_number)}" itemscope itemtype="https://schema.org/Question">
                <div class="q-meta">
                  <span class="q-num">Q.${escapeHtml(q.question_number)}</span>
                  ${q.marks ? `<span class="q-marks">[${escapeHtml(q.marks)} Marks]</span>` : ""}
                  ${q.page_number ? `<span class="text-xs text-[#667085]">Page ${q.page_number}</span>` : ""}
                </div>
                <div class="q-body" itemprop="name">
                  <p>${renderServerSideMath(escapeHtml(q.question_text))}</p>
                  ${otherYears.length > 0 ? `
                    <div class="mt-3 pt-2 text-xs text-amber-900 bg-amber-50/70 p-2.5 rounded-lg border border-amber-200">
                      <strong>Previously asked:</strong> in ${otherYears.map(oy => `<a href="/questions/${oy.paperId}" class="underline font-semibold font-mono">${oy.year} ${oy.examType}</a>`).join(", ")}
                    </div>
                  ` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else {
      renderedArticleHtml = `
        <div class="rounded-xl border border-dashed border-[#D9DEE5] bg-[#F7F7F4] p-6 text-center">
          <p class="text-sm text-[#667085] leading-relaxed">
            Questions for this examination paper are currently available in the high-resolution scanned pages below. OCR transcription is actively being verified by student contributors.
          </p>
        </div>
      `;
    }

    const bodyContent = `
      ${renderSiteHeader()}
      <main class="py-8 sm:py-12">
        <div class="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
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

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start mb-8">
            <!-- Left: Scanned Pages (Sticky on Desktop) -->
            <section class="lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto space-y-4 bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-sm" aria-labelledby="pages-heading">
              <div class="flex items-center justify-between border-b border-[#E5E7EB] pb-3 mb-4">
                <h2 id="pages-heading" class="text-lg font-bold text-[#081C2C]">
                  Original Examination Scans (${images.length})
                </h2>
                <span class="text-xs font-mono text-[#667085]">Verified Pages</span>
              </div>
              <div class="space-y-4">
                ${images.map((img) => `
                  <figure class="rounded-xl border border-[#D9DEE5] overflow-hidden bg-[#F7F7F4] p-2.5 text-center">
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

            <!-- Right: Extracted Questions -->
            <section class="extracted-questions-card bg-white rounded-2xl border border-[#D9DEE5] p-3.5 sm:p-5 shadow-sm space-y-4" aria-labelledby="extracted-questions-heading">
              <header class="border-b border-[#D9DEE5] pb-3">
                <h2 id="extracted-questions-heading" class="text-sm sm:text-base font-bold text-[#081C2C]">
                  ${escapeHtml(paperName)} (${escapeHtml(codeTag)}) ${year} Questions
                </h2>
                <p class="text-[11px] sm:text-xs text-[#667085] mt-0.5 leading-normal">
                  Transcribed questions for ${escapeHtml(paperName)} (${escapeHtml(courseShort)}, ${escapeHtml(examType)} ${year}) including all sections, choices, marks, equations, and diagrams.
                </p>
              </header>

              <article class="question-paper-article" itemprop="text">
                ${renderedArticleHtml}
              </article>
            </section>
          </div>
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

  // 5. Generate Multi-College Prerendered Hierarchy
  console.log("[SSG] Prerendering multi-college academic hierarchy...");

  // 5A. Prerender /colleges Directory
  const collegesDirectoryJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/colleges#webpage`,
        "url": `${SITE_URL}/colleges`,
        "name": "Participating Colleges & Institutes | MPC Questions",
        "description": "Browse participating colleges and institutes with verified previous-year question papers, degree programmes, and examination archives.",
        "breadcrumb": {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
            { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` }
          ]
        }
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/colleges#collegelist`,
        "name": "Participating Colleges Directory",
        "numberOfItems": rawColleges.length,
        "itemListElement": rawColleges.map((col, idx) => ({
          "@type": "ListItem",
          "position": idx + 1,
          "name": col.name,
          "url": `${SITE_URL}/colleges/${col.slug}`
        }))
      }
    ]
  };

  const collegesDirectoryHtml = renderHtmlPage({
    title: "Participating Colleges & Institutes | MPC Questions",
    description: "Browse participating colleges and institutes with verified previous-year question papers, degree programmes, and examination archives.",
    canonicalUrl: `${SITE_URL}/colleges`,
    jsonLd: collegesDirectoryJsonLd,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">COLLEGES</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-8 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            INSTITUTIONAL DIRECTORY
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Participating Colleges & Institutes
          </h1>
          <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
            Select a college or university to access its curated question papers, degree tracks, and semester examinations.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          ${rawColleges.map(col => {
            const colCourses = rawCourses.filter(c => c.college_id === col.id);
            const colPapers = rawPapers.filter(p => p.college_id === col.id || p.courses?.college_id === col.id);
            const isNCAC = col.slug === "nc-autonomous-college";
            const locationStr = isNCAC
              ? "Jajpur Town, Jajpur, Odisha - 755001"
              : "Takhatpur, Baripada, Mayurbhanj, Odisha - 757003";
            const enrichedDesc = isNCAC
              ? "Narasingha Choudhury (Autonomous) College, Jajpur Town, Jajpur, Odisha - 755001. Established in 1946, premier autonomous college affiliated with Utkal University offering undergraduate (BA, BSc, BCom, BCA, BBA) and postgraduate (MA, MSc, MSW) examination papers, CBCS syllabus, and semester archives."
              : "Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003. Established in 1948 by Maharaja Purna Chandra Bhanja Deo, premier NAAC 'A' Grade autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo (MSCBD) University offering undergraduate (BCA, BSc, BCom, BA) and postgraduate (MCA, MSc, MA, MCom) examination papers, CBCS syllabus, model questions, and semester archives.";
            const tags = isNCAC
              ? ["Estd. 1946", "Utkal University", "NAAC B+ Grade", "UG & PG CBCS"]
              : ["Estd. 1948", "MSCBD University", "NAAC A Grade", "UG & PG CBCS"];

            return `
              <a href="/colleges/${col.slug}" class="group relative rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-7 shadow-2xs hover:border-[#2563EB] hover:shadow-md transition-all flex flex-col justify-between cursor-pointer block select-none">
                <div>
                  <div class="flex items-center justify-between gap-3 mb-3">
                    <span class="inline-flex items-center gap-1.5 rounded-md bg-[#F1F3F5] px-2.5 py-1 font-mono text-xs font-bold text-[#081C2C] group-hover:bg-blue-50 group-hover:text-[#2563EB] transition-colors">
                      🏛️ <span>${escapeHtml(col.short_name || "COLLEGE")}</span>
                    </span>
                    <span class="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      ACTIVE ARCHIVE
                    </span>
                  </div>

                  <h2 class="text-xl sm:text-2xl font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                    ${escapeHtml(col.name)}
                  </h2>

                  <p class="mt-2 flex items-center gap-1.5 font-mono text-xs text-[#667085]">
                    📍 <span>${escapeHtml(locationStr)}</span>
                  </p>

                  <p class="mt-3.5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                    ${escapeHtml(enrichedDesc)}
                  </p>

                  <div class="mt-4 flex flex-wrap gap-1.5 font-mono text-[11px]">
                    ${tags.map(tag => `
                      <span class="rounded-md border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-semibold text-[#081C2C]">
                        ${escapeHtml(tag)}
                      </span>
                    `).join("")}
                  </div>
                </div>

                <div class="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between">
                  <span class="font-mono text-xs text-[#667085]">
                    ${colCourses.length} courses • ${colPapers.length} papers
                  </span>
                  <span class="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#2563EB]">
                    <span>VIEW COLLEGE →</span>
                  </span>
                </div>
              </a>
            `;
          }).join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("colleges", collegesDirectoryHtml);
  sitemapUrls.push({ loc: `${SITE_URL}/colleges`, priority: "0.9", changefreq: "weekly" });

  // Track legacy course redirects to prevent secondary colleges from overwriting the primary institution (VAL-008)
  const writtenLegacyCourses = new Map();

  // 5B. Prerender Academic Hierarchy for Each College
  rawColleges.forEach(col => {
    const colSlug = col.slug;
    const colCourses = rawCourses.filter(c => c.college_id === col.id);
    const colPapers = rawPapers.filter(p => p.college_id === col.id || p.courses?.college_id === col.id);

    // Collect distinct degree types used by this college (from college_degree_types and courses)
    const assocDegreeIds = new Set(
      rawCollegeDegreeTypes.filter(cdt => cdt.college_id === col.id).map(cdt => cdt.course_type_id)
    );
    colCourses.forEach(c => {
      if (c.course_type_id) assocDegreeIds.add(c.course_type_id);
    });
    const colDegrees = rawCourseTypes
      .filter(dt => assocDegreeIds.has(dt.id) || dt.college_id === col.id)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

    // Institution Knowledge & Meta Profiles
    const isNCAC = col.slug === "nc-autonomous-college";
    const legalName = isNCAC ? "Narasingha Choudhury Autonomous College" : "Maharaja Purna Chandra Autonomous College";
    const collegeAlternateNames = isNCAC
      ? [
          "NCAC",
          "N.C. Autonomous College",
          "NC College Jajpur Town",
          "Narasingha Choudhury Autonomous College",
          "NC Autonomous College, Jajpur",
          "NC College",
          "NCAC Jajpur"
        ]
      : [
          "MPCA College",
          "MPC Autonomous College, Baripada",
          "Maharaja Purna Chandra Autonomous College",
          "Takhatpur MPC College",
          "MPC College"
        ];

    const estdYear = isNCAC ? "1946" : "1948";
    const affiliationName = isNCAC
      ? "Utkal University, Bhubaneswar"
      : "Maharaja Sriram Chandra Bhanja Deo University (MSCB University / NOU)";
    const affiliationUrl = isNCAC ? "https://utkaluniversity.ac.in" : "https://nou.nic.in";
    const accreditationText = isNCAC ? "NAAC B+ Grade Accredited" : "NAAC A Grade Accredited";
    const officialSiteUrl = col.website || (isNCAC ? "https://www.ncac.in" : "http://www.mpcautocollege.org.in");
    const campusAddress = isNCAC
      ? "Abdalpur, Jajpur Town, Jajpur District, Odisha - 755001"
      : "Takhatpur, Baripada, Mayurbhanj District, Odisha - 757003";

    const collegeAddressObj = isNCAC
      ? {
          "@type": "PostalAddress",
          "streetAddress": "Abdalpur, Jajpur Town",
          "addressLocality": "Jajpur Town",
          "addressRegion": "Odisha",
          "postalCode": "755001",
          "addressCountry": "IN"
        }
      : {
          "@type": "PostalAddress",
          "streetAddress": "Takhatpur",
          "addressLocality": "Baripada",
          "addressRegion": "Odisha",
          "postalCode": "757003",
          "addressCountry": "IN"
        };

    const collegeSameAs = isNCAC
      ? [
          "https://www.ncac.in",
          "http://www.nccollege.org.in",
          "https://en.wikipedia.org/wiki/N._C._Autonomous_College"
        ]
      : [
          "http://www.mpcautocollege.org.in",
          "https://en.wikipedia.org/wiki/Maharaja_Purna_Chandra_Autonomous_College"
        ];

    const collegeFaqs = isNCAC
      ? [
          {
            q: "Where can I download NC Autonomous College previous year question papers?",
            a: "You can download authentic previous year question papers for NC Autonomous College (NCAC), Jajpur Town for free on MPC Questions across Undergraduate (BA, BSc, BCom, BCA) and Postgraduate (MA, MSc) programmes."
          },
          {
            q: "Which courses and degree programmes are offered at NC Autonomous College Jajpur?",
            a: "NC Autonomous College offers Undergraduate (UG) and Postgraduate (PG) degree programmes across Science, Arts, Commerce, and Self-Financing streams including Bachelor of Arts (B.A.), Bachelor of Science (B.Sc.), Bachelor of Commerce (B.Com.), Bachelor of Computer Applications (BCA), and Master's degrees in various disciplines."
          },
          {
            q: "Which university is NC Autonomous College affiliated with?",
            a: "NC Autonomous College, established in 1946 in Jajpur Town, is an autonomous institution under UGC affiliated with Utkal University, Bhubaneswar, Odisha."
          },
          {
            q: "What is the examination pattern at NC Autonomous College?",
            a: "NC Autonomous College follows the Choice Based Credit System (CBCS) semester examination pattern administered by its Autonomous Examination Cell, conducting Mid-Term internal assessments and End-Term semester exams from Semester 1 through Semester 6."
          },
          {
            q: "How to contribute or upload question papers for NCAC Jajpur?",
            a: "Students, alumni, and faculty can upload question papers directly to the archive via the MPC Questions upload portal at https://mpcquestions.com/upload by selecting NC Autonomous College and the relevant course and year."
          }
        ]
      : [
          {
            q: "Where can I download MPC Autonomous College previous year question papers?",
            a: "MPC Questions provides a comprehensive, searchable archive of authentic previous year question papers for MPC Autonomous College, Baripada covering BCA, MCA, B.Sc, B.Com, and B.A. programmes across all semesters."
          },
          {
            q: "Which degrees are available at MPC Autonomous College?",
            a: "MPC Autonomous College offers Undergraduate (UG), Postgraduate (PG), and Pre-Ph.D. programmes across Science, Commerce, Arts, Computer Science, and Management streams."
          },
          {
            q: "What is the official address and affiliation of MPC Autonomous College?",
            a: "MPC Autonomous College is located in Takhatpur, Baripada, Mayurbhanj, Odisha (PIN: 757003). It is an autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo University (MSCB University / North Orissa University) and accredited with NAAC A Grade."
          }
        ];

    // Structured Data Graph for College Landing Page
    const collegeLandingJsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollegeOrUniversity",
          "@id": `${SITE_URL}/colleges/${colSlug}#institution`,
          "name": col.name,
          "legalName": legalName,
          "alternateName": collegeAlternateNames,
          "url": officialSiteUrl,
          "logo": `${SITE_URL}/pwa-512x512.png`,
          "address": collegeAddressObj,
          "foundingDate": estdYear,
          "parentOrganization": {
            "@type": "EducationalOrganization",
            "name": affiliationName,
            "url": affiliationUrl
          },
          "sameAs": collegeSameAs
        },
        {
          "@type": "CollectionPage",
          "@id": `${SITE_URL}/colleges/${colSlug}#webpage`,
          "url": `${SITE_URL}/colleges/${colSlug}`,
          "name": `${col.name} Question Papers & Semester Exam Archive | MPC Questions`,
          "description": `Access authentic previous-year question papers, degree programmes, and semester examinations for ${col.name}.`,
          "breadcrumb": {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
              { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
              { "@type": "ListItem", "position": 3, "name": isNCAC ? "Utkal University (NCAC)" : "North Orissa University (NOU)", "item": `${SITE_URL}/colleges/${colSlug}` },
              { "@type": "ListItem", "position": 4, "name": col.name, "item": `${SITE_URL}/colleges/${colSlug}` }
            ]
          }
        },
        {
          "@type": "FAQPage",
          "@id": `${SITE_URL}/colleges/${colSlug}#faq`,
          "mainEntity": collegeFaqs.map(faq => ({
            "@type": "Question",
            "name": faq.q,
            "acceptedAnswer": {
              "@type": "Answer",
              "text": faq.a
            }
          }))
        }
      ]
    };

    // 1. College Landing Page: /colleges/:collegeSlug
    const collegeLandingHtml = renderHtmlPage({
      title: isNCAC
        ? `NC Autonomous College Question Papers & Syllabi`
        : `MPC Autonomous College Question Papers & Syllabi`,
      description: `Download authentic previous-year question papers, CBCS syllabi, and semester examination archives for ${col.name} (${col.short_name || "COLLEGE"}), ${col.city || "Odisha"}.`,
      canonicalUrl: `${SITE_URL}/colleges/${colSlug}`,
      jsonLd: collegeLandingJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C]">${escapeHtml(col.short_name || col.name)}</span>
          </nav>

          <div class="border-b border-[#D9DEE5] pb-8 mb-8">
            <div class="flex flex-wrap items-center gap-2 mb-3">
              <span class="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB]">
                ${escapeHtml(col.short_name || "COLLEGE")} ARCHIVE
              </span>
              ${col.city ? `<span class="rounded-full bg-[#F1F3F5] px-3 py-1 font-mono text-xs text-[#667085]">${escapeHtml(col.city)}, ${escapeHtml(col.state || "")}</span>` : ""}
              <span class="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-mono text-xs font-bold text-emerald-700">
                ${escapeHtml(accreditationText)}
              </span>
            </div>
            <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
              ${escapeHtml(col.name)}
            </h1>
            <p class="mt-2 text-base text-[#4B5563] max-w-3xl leading-relaxed">
              ${escapeHtml(isNCAC
                ? "Narasingha Choudhury (Autonomous) College, Jajpur Town, Jajpur, Odisha - 755001. Established in 1946, premier autonomous college affiliated with Utkal University offering undergraduate (BA, BSc, BCom, BCA, BBA) and postgraduate (MA, MSc, MSW) examination papers, CBCS syllabus, and semester archives."
                : "Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003. Established in 1948 by Maharaja Purna Chandra Bhanja Deo, premier NAAC 'A' Grade autonomous college affiliated with Maharaja Sriram Chandra Bhanja Deo (MSCBD) University offering undergraduate (BCA, BSc, BCom, BA) and postgraduate (MCA, MSc, MA, MCom) examination papers, CBCS syllabus, model questions, and semester archives."
              )}
            </p>

            <!-- Direct Quick-Action Links -->
            <div class="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs">
              <a href="/syllabus?college=${colSlug}" class="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-3 py-1.5 font-bold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors">
                📚 Official CBCS Syllabi Directory
              </a>
              <a href="/docs/colleges/${isNCAC ? 'nc-autonomous-college' : 'mpc-autonomous-college'}" class="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors">
                📖 Read Detailed College History in Docs
              </a>
              <a href="/upload?college=${colSlug}" class="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors">
                📤 Upload Paper for ${escapeHtml(col.short_name || "College")}
              </a>
            </div>

            <!-- Institutional Fact Box -->
            <div class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div class="bg-white rounded-xl border border-[#D9DEE5] p-3 text-xs">
                <span class="font-mono text-[10px] text-[#667085] uppercase block">Established</span>
                <span class="font-bold text-[#081C2C] mt-0.5 block">${escapeHtml(estdYear)}</span>
              </div>
              <div class="bg-white rounded-xl border border-[#D9DEE5] p-3 text-xs">
                <span class="font-mono text-[10px] text-[#667085] uppercase block">Affiliation</span>
                <span class="font-bold text-[#081C2C] mt-0.5 block line-clamp-1" title="${escapeHtml(affiliationName)}">${escapeHtml(affiliationName.split(",")[0])}</span>
              </div>
              <div class="bg-white rounded-xl border border-[#D9DEE5] p-3 text-xs">
                <span class="font-mono text-[10px] text-[#667085] uppercase block">Accreditation</span>
                <span class="font-bold text-[#081C2C] mt-0.5 block">${escapeHtml(accreditationText.replace(" Accredited", ""))}</span>
              </div>
              <div class="bg-white rounded-xl border border-[#D9DEE5] p-3 text-xs">
                <span class="font-mono text-[10px] text-[#667085] uppercase block">Catalogued</span>
                <span class="font-bold text-[#2563EB] mt-0.5 block">${colCourses.length} Courses • ${colPapers.length} Papers</span>
              </div>
            </div>
          </div>

          <!-- Degree Programmes Section -->
          <div class="mb-10">
            <h2 class="text-xl font-bold text-[#081C2C] mb-4">Academic Degree Categories</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              ${colDegrees.map(dt => {
                const dtCourseCount = colCourses.filter(c => c.course_type_id === dt.id).length;
                return `
                  <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors">
                    <span class="text-xs font-mono font-bold text-[#2563EB] uppercase tracking-wider">${escapeHtml(dt.name)} PROGRAMMES</span>
                    <h3 class="text-lg font-bold text-[#081C2C] mt-1">
                      <a href="/colleges/${colSlug}/degrees/${dt.slug}" class="hover:text-[#2563EB]">${escapeHtml(dt.name)} Degree</a>
                    </h3>
                    <p class="text-xs text-[#667085] mt-1 font-mono">${dtCourseCount} Course${dtCourseCount === 1 ? "" : "s"}</p>
                    <div class="mt-4 pt-3 border-t border-[#F1F3F5]">
                      <a href="/colleges/${colSlug}/degrees/${dt.slug}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
                        EXPLORE ${escapeHtml(dt.name)} →
                      </a>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          </div>

          <!-- Featured Courses Section -->
          <div class="mb-12">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-xl font-bold text-[#081C2C]">Featured Programmes</h2>
              <a href="/colleges/${colSlug}/courses" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
                VIEW ALL ${colCourses.length} COURSES →
              </a>
            </div>
            ${colCourses.length === 0 ? `
              <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center shadow-2xs">
                <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
                  ACADEMIC REPOSITORY INITIALIZING
                </span>
                <h3 class="text-base font-bold text-[#081C2C]">Curriculum tracks for ${escapeHtml(col.name)} are currently expanding</h3>
                <p class="mt-2 text-xs text-[#667085] max-w-lg mx-auto leading-relaxed">
                  Degree categories (Undergraduate and Postgraduate) and academic streams are registered. Have question papers for ${escapeHtml(col.short_name || col.name)}? Help your fellow students by contributing papers.
                </p>
                <div class="mt-6 flex justify-center gap-3">
                  <a href="/upload" class="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs">
                    <span>UPLOAD QUESTION PAPER</span>
                    <span>→</span>
                  </a>
                </div>
              </div>
            ` : `
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                ${colCourses.slice(0, 6).map(c => {
                  const cPapers = colPapers.filter(p => p.course_id === c.id || p.courses?.slug === c.slug);
                  return `
                    <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors flex flex-col justify-between">
                      <div>
                        <span class="text-xs font-mono font-bold text-[#667085] mb-1 block">${escapeHtml(c.short_name || c.code || "COURSE")}</span>
                        <h3 class="text-base font-bold text-[#081C2C]">
                          <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(c.name)}</a>
                        </h3>
                      </div>
                      <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono">
                        <span class="text-[#667085]">${cPapers.length} paper(s)</span>
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="font-bold text-[#2563EB] hover:underline">
                          SEMESTERS →
                        </a>
                      </div>
                    </article>
                  `;
                }).join("")}
              </div>
            `}
          </div>

          <!-- What's Available in this College Archive Section -->
          <div class="mt-14 border-t border-[#D9DEE5] pt-10">
            <div class="mb-6">
              <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-2">
                VERIFIED ACADEMIC REPOSITORY
              </span>
              <h2 class="text-2xl font-extrabold tracking-tight text-[#081C2C]">
                What's Available for ${escapeHtml(col.name)} Students
              </h2>
              <p class="mt-1 text-xs sm:text-sm text-[#667085]">
                Everything you need for semester examination preparation, syllabus tracking, and paper pattern discovery.
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
                <div class="text-2xl mb-1">📄</div>
                <h3 class="font-bold text-sm text-[#081C2C]">Previous Year Question Papers</h3>
                <p class="text-xs text-[#4B5563] leading-relaxed">
                  Mid-Semester internal tests, End-Semester autonomous exams, and Regular &amp; Back examination papers archived across academic years.
                </p>
              </div>

              <div class="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
                <div class="text-2xl mb-1">📚</div>
                <h3 class="font-bold text-sm text-[#081C2C]">Official CBCS &amp; NEP Syllabi</h3>
                <p class="text-xs text-[#4B5563] leading-relaxed">
                  Semester-by-semester curriculum guidelines, prescribed core courses (CC), generic electives (GE), and regulation year archives.
                </p>
                <a href="/syllabus?college=${colSlug}" class="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#2563EB] hover:underline">
                  View Syllabi →
                </a>
              </div>

              <div class="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
                <div class="text-2xl mb-1">🎓</div>
                <h3 class="font-bold text-sm text-[#081C2C]">UG &amp; PG Degree Hierarchy</h3>
                <p class="text-xs text-[#4B5563] leading-relaxed">
                  Structured into Undergraduate 8-Semester honours and Postgraduate 4-Semester master's degrees spanning Science, Arts, Commerce, and Self-Financing.
                </p>
              </div>

              <div class="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-2.5">
                <div class="text-2xl mb-1">📤</div>
                <h3 class="font-bold text-sm text-[#081C2C]">Student Contributor Channel</h3>
                <p class="text-xs text-[#4B5563] leading-relaxed">
                  Missing a specific year or subject? Contribute question papers directly with automatic WebP optimization to help fellow classmates.
                </p>
                <a href="/upload?college=${colSlug}" class="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#2563EB] hover:underline">
                  Upload Paper →
                </a>
              </div>
            </div>
          </div>

          <!-- Frequently Asked Questions Section (Schema-Matched for AI Crawlers) -->
          <section class="mt-12 border-t border-[#D9DEE5] pt-10" aria-label="Frequently Asked Questions">
            <div class="mb-6">
              <span class="inline-block rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-[#667085] mb-2">
                AI SEARCH & ARCHIVE GUIDANCE
              </span>
              <h2 class="text-2xl font-extrabold text-[#081C2C] tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>
            <div class="space-y-3">
              ${collegeFaqs.map(faq => `
                <details class="group bg-white rounded-xl border border-[#D9DEE5] p-4 shadow-2xs open:border-[#2563EB] transition-colors">
                  <summary class="font-bold text-sm text-[#081C2C] cursor-pointer list-none flex items-center justify-between select-none">
                    <span>${escapeHtml(faq.q)}</span>
                    <span class="text-xs font-mono text-[#667085] group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <p class="mt-3 text-xs sm:text-sm text-[#4B5563] leading-relaxed border-t border-[#F1F3F5] pt-3">
                    ${escapeHtml(faq.a)}
                  </p>
                </details>
              `).join("")}
            </div>
          </section>
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`colleges/${colSlug}`, collegeLandingHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}`, priority: "0.9", changefreq: "daily" });

    // 2. College Courses Page: /colleges/:collegeSlug/courses
    const collegeCoursesJsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "@id": `${SITE_URL}/colleges/${colSlug}/courses#webpage`,
          "url": `${SITE_URL}/colleges/${colSlug}/courses`,
          "name": `Programmes & Courses | ${col.name} | MPC Questions`,
          "description": `Browse all academic courses and degree programmes offered at ${col.name}.`,
          "breadcrumb": {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
              { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
              { "@type": "ListItem", "position": 3, "name": col.short_name || col.name, "item": `${SITE_URL}/colleges/${colSlug}` },
              { "@type": "ListItem", "position": 4, "name": "Courses", "item": `${SITE_URL}/colleges/${colSlug}/courses` }
            ]
          }
        }
      ]
    };

    const collegeCoursesHtml = renderHtmlPage({
      title: `Courses & Programmes | ${col.name}`,
      description: `Browse all ${colCourses.length} academic courses and programmes at ${col.name}.`,
      canonicalUrl: `${SITE_URL}/colleges/${colSlug}/courses`,
      jsonLd: collegeCoursesJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
            <span>/</span>
            <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C]">COURSES</span>
          </nav>
          <div class="border-b border-[#D9DEE5] pb-8 mb-8">
            <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
              Programmes at ${escapeHtml(col.name)}
            </h1>
            <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
              Select your course to view question papers organized semester-wise.
            </p>
          </div>
          ${colCourses.length === 0 ? `
            <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center">
              <p class="font-bold text-[#081C2C]">No courses catalogued for ${escapeHtml(col.name)} yet.</p>
              <p class="mt-2 text-xs text-[#667085]">Academic tracks will appear here as syllabi and papers are submitted.</p>
              <a href="/upload" class="inline-block mt-4 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB]">
                UPLOAD PAPER FOR THIS COLLEGE →
              </a>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              ${colCourses.map(c => {
                const cPapers = colPapers.filter(p => p.course_id === c.id || p.courses?.slug === c.slug);
                return `
                  <article class="bg-white rounded-2xl border border-[#D9DEE5] p-6 shadow-2xs hover:border-[#2563EB] transition-colors flex flex-col justify-between">
                    <div>
                      <span class="inline-block rounded bg-[#F1F3F5] px-2.5 py-1 text-xs font-mono font-bold text-[#081C2C] mb-3">
                        ${escapeHtml(c.short_name || c.name)}
                      </span>
                      <h2 class="text-lg font-bold text-[#081C2C]">
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(c.name)}</a>
                      </h2>
                      <p class="mt-2 text-xs text-[#667085] leading-relaxed line-clamp-3">
                        ${escapeHtml(c.description || `Examination archive for ${c.name} students.`)}
                      </p>
                    </div>
                    <div class="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono">
                      <span class="text-[#667085]">${cPapers.length} paper(s)</span>
                      <a href="/colleges/${colSlug}/courses/${c.slug}" class="font-bold text-[#2563EB] hover:underline">
                        VIEW PAPERS →
                      </a>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          `}
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`colleges/${colSlug}/courses`, collegeCoursesHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/courses`, priority: "0.8", changefreq: "weekly" });

    // 3. For each Degree Type under this College
    colDegrees.forEach(dt => {
      const dtCourses = colCourses.filter(c => c.course_type_id === dt.id);

      // Resolve streams from college_degree_subject_types and courses
      const assocStreamIds = new Set(
        rawCollegeDegreeSubjectTypes
          .filter(cdst => cdst.college_id === col.id && cdst.course_type_id === dt.id)
          .map(cdst => cdst.subject_type_id)
      );
      dtCourses.forEach(c => {
        if (c.subject_type_id) assocStreamIds.add(c.subject_type_id);
      });
      const dtStreams = rawSubjectTypes
        .filter(st => assocStreamIds.has(st.id))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

      const degreeJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}#webpage`,
            "url": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}`,
            "name": `${dt.name} Question Papers | ${col.name} | MPC Questions`,
            "description": `Browse ${dt.name} degree courses, streams, and archived examination question papers at ${col.name}.`,
            "breadcrumb": {
              "@type": "BreadcrumbList",
              "itemListElement": [
                { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
                { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
                { "@type": "ListItem", "position": 3, "name": col.short_name || col.name, "item": `${SITE_URL}/colleges/${colSlug}` },
                { "@type": "ListItem", "position": 4, "name": `${dt.name} Programmes`, "item": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}` }
              ]
            }
          }
        ]
      };

      const degreeHtml = renderHtmlPage({
        title: `${dt.name} Question Papers | ${col.name}`,
        description: `Browse ${dt.name} degree courses, streams, and archived examination question papers at ${col.name}.`,
        canonicalUrl: `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}`,
        jsonLd: degreeJsonLd,
        bodyContent: `
          ${renderSiteHeader()}
          <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
            <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
              <a href="/" class="hover:text-[#2563EB]">HOME</a>
              <span>/</span>
              <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
              <span>/</span>
              <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
              <span>/</span>
              <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(dt.name)}</span>
            </nav>
            <div class="border-b border-[#D9DEE5] pb-8 mb-8">
              <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
                DEGREE CATEGORY • ${escapeHtml(col.short_name || col.name)}
              </span>
              <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
                ${escapeHtml(dt.name)} Programmes
              </h1>
              <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
                Browse academic streams and courses under ${escapeHtml(dt.name)} at ${escapeHtml(col.name)}.
              </p>
            </div>

            <!-- Streams list -->
            ${dtStreams.length > 0 ? `
              <div class="mb-10">
                <h2 class="text-xl font-bold text-[#081C2C] mb-4">Academic Streams & Groups</h2>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${dtStreams.map(st => {
                    const stCourseCount = dtCourses.filter(c => c.subject_type_id === st.id).length;
                    return `
                      <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors">
                        <span class="text-xs font-mono font-bold text-[#2563EB] uppercase">${escapeHtml(st.name)}</span>
                        <h3 class="text-base font-bold text-[#081C2C] mt-1">
                          <a href="/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}" class="hover:text-[#2563EB]">${escapeHtml(st.name)} Stream</a>
                        </h3>
                        <p class="text-xs text-[#667085] mt-1 font-mono">${stCourseCount} Programme${stCourseCount === 1 ? "" : "s"}</p>
                        <div class="mt-3 pt-3 border-t border-[#F1F3F5]">
                          <a href="/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
                            VIEW STREAM →
                          </a>
                        </div>
                      </article>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}

            <!-- All Courses under Degree -->
            <div>
              <h2 class="text-xl font-bold text-[#081C2C] mb-4">All ${escapeHtml(dt.name)} Courses</h2>
              ${dtCourses.length === 0 ? `
                <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center text-sm text-[#4B5563]">
                  <p class="font-medium text-[#081C2C]">${escapeHtml(dt.name)} course structure & question papers for ${escapeHtml(col.name)} are currently being indexed.</p>
                  <p class="mt-2 text-xs text-[#667085]">Explore the streams above or submit an examination paper to contribute to this archive.</p>
                  <a href="/upload" class="inline-flex items-center gap-1.5 mt-4 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors">
                    CONTRIBUTE ${escapeHtml(dt.name)} PAPER →
                  </a>
                </div>
              ` : `
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${dtCourses.map(c => `
                    <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors">
                      <span class="text-xs font-mono font-bold text-[#667085] mb-1 block">${escapeHtml(c.short_name || c.code || "COURSE")}</span>
                      <h3 class="text-base font-bold text-[#081C2C]">
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(c.name)}</a>
                      </h3>
                      <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex justify-end">
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
                          SEMESTERS →
                        </a>
                      </div>
                    </article>
                  `).join("")}
                </div>
              `}
            </div>
          </main>
          ${renderSiteFooter()}
        `,
        cssTag,
        scriptTag,
      });
      writePage(`colleges/${colSlug}/degrees/${dt.slug}`, degreeHtml);
      sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}`, priority: "0.8", changefreq: "weekly" });

      // 4. For each Stream under this Degree
      dtStreams.forEach(st => {
        const streamCourses = dtCourses.filter(c => c.subject_type_id === st.id);

        const streamJsonLd = {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}#webpage`,
              "url": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}`,
              "name": `${dt.name} ${st.name} Papers | ${col.name}`,
              "description": `Access ${st.name} programmes and question papers under ${dt.name} at ${col.name}.`,
              "breadcrumb": {
                "@type": "BreadcrumbList",
                "itemListElement": [
                  { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
                  { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
                  { "@type": "ListItem", "position": 3, "name": col.short_name || col.name, "item": `${SITE_URL}/colleges/${colSlug}` },
                  { "@type": "ListItem", "position": 4, "name": `${dt.name} Programmes`, "item": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}` },
                  { "@type": "ListItem", "position": 5, "name": `${st.name} Stream`, "item": `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}` }
                ]
              }
            }
          ]
        };

        const streamHtml = renderHtmlPage({
          title: `${dt.name} ${st.name} Papers | ${col.name}`,
          description: `Access ${st.name} programmes and question papers under ${dt.name} at ${col.name}.`,
          canonicalUrl: `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}`,
          jsonLd: streamJsonLd,
          bodyContent: `
            ${renderSiteHeader()}
            <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
              <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
                <a href="/" class="hover:text-[#2563EB]">HOME</a>
                <span>/</span>
                <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
                <span>/</span>
                <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
                <span>/</span>
                <a href="/colleges/${colSlug}/degrees/${dt.slug}" class="hover:text-[#2563EB]">${escapeHtml(dt.name)}</a>
                <span>/</span>
                <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(st.name)}</span>
              </nav>
              <div class="border-b border-[#D9DEE5] pb-8 mb-8">
                <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
                  ${escapeHtml(dt.name)} ${escapeHtml(st.name)}
                </h1>
                <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
                  Programmes catalogued under ${escapeHtml(st.name)} stream at ${escapeHtml(col.name)}.
                </p>
              </div>

              ${streamCourses.length === 0 ? `
                <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center text-sm text-[#4B5563]">
                  <p class="font-medium text-[#081C2C]">${escapeHtml(st.name)} programmes under ${escapeHtml(dt.name)} at ${escapeHtml(col.name)} are currently being mapped.</p>
                  <p class="mt-2 text-xs text-[#667085]">Upload an examination question paper for this stream to help expand the repository.</p>
                  <a href="/upload" class="inline-flex items-center gap-1.5 mt-4 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors">
                    UPLOAD ${escapeHtml(st.name).toUpperCase()} PAPER →
                  </a>
                </div>
              ` : `
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${streamCourses.map(c => `
                    <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs hover:border-[#2563EB] transition-colors">
                      <span class="text-xs font-mono font-bold text-[#667085] mb-1 block">${escapeHtml(c.short_name || c.code || "COURSE")}</span>
                      <h3 class="text-base font-bold text-[#081C2C]">
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(c.name)}</a>
                      </h3>
                      <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex justify-end">
                        <a href="/colleges/${colSlug}/courses/${c.slug}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
                          SEMESTERS →
                        </a>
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
        writePage(`colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}`, streamHtml);
        sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/degrees/${dt.slug}/streams/${st.slug}`, priority: "0.8", changefreq: "weekly" });
      });
    });

    // 5. For each Course under this College
    colCourses.forEach(c => {
      const coursePapers = colPapers.filter(p => p.course_id === c.id || p.courses?.slug === c.slug || p.courses?.id === c.id);
      const courseName = c.name;
      const courseShort = c.short_name || c.name;
      const duration = c.duration_semesters || 6;
      const courseSyllabus = rawSyllabi.find(
        (s) =>
          (s.college_id === col.id || s.colleges?.slug === colSlug) &&
          (s.course_id === c.id || s.courses?.slug === c.slug)
      );

      // Canonical College Course Page: /colleges/:collegeSlug/courses/:courseSlug
      const courseTitleCandidate = `${courseName} Question Papers | ${col.name}`;
      const coursePageTitle = courseTitleCandidate.length <= 65
        ? courseTitleCandidate
        : `${courseShort} Question Papers | ${col.name}`;

      const collegeCourseHtml = renderHtmlPage({
        title: coursePageTitle,
        description: `Browse authentic ${courseName} (${courseShort}) question papers by semester, subject, year, and exam type at ${col.name}.`,
        canonicalUrl: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}`,
        bodyContent: `
          ${renderSiteHeader()}
          <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
            <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
              <a href="/" class="hover:text-[#2563EB]">HOME</a>
              <span>/</span>
              <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
              <span>/</span>
              <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
              <span>/</span>
              <a href="/colleges/${colSlug}/courses" class="hover:text-[#2563EB]">COURSES</a>
              <span>/</span>
              <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(courseShort)}</span>
            </nav>
            <div class="border-b border-[#D9DEE5] pb-8 mb-8">
              <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
                ${escapeHtml(col.short_name || "COLLEGE")} • ACADEMIC ARCHIVE
              </span>
              <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
                ${escapeHtml(courseName)} Question Papers
              </h1>
              <p class="mt-2 text-base text-[#4B5563] max-w-3xl leading-relaxed">
                ${escapeHtml(c.description || `Previous year question papers for ${courseName} (${courseShort}) at ${col.name}.`)}
              </p>
            </div>

            ${courseSyllabus ? `
              <div class="mb-8 rounded-2xl border border-blue-200 bg-blue-50/60 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span class="inline-block rounded bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-mono font-bold mb-2">OFFICIAL SYLLABUS • REGULATION ${escapeHtml(courseSyllabus.regulation_year)}</span>
                  <h3 class="text-lg font-bold text-[#081C2C]">${escapeHtml(courseName)} Syllabus &amp; Course Structure</h3>
                  <p class="text-xs text-[#4B5563] mt-1">${escapeHtml(courseSyllabus.title)} • ${escapeHtml(courseSyllabus.file_size || "Document")}</p>
                </div>
                <div class="flex items-center gap-2">
                  <a href="/colleges/${colSlug}/courses/${c.slug}/syllabus" class="rounded-xl bg-[#081C2C] px-4 py-2 text-xs font-mono font-bold text-white hover:bg-[#2563EB] transition-colors">
                    VIEW SYLLABUS →
                  </a>
                  <a href="${courseSyllabus.file_url}" download class="rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-mono font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors">
                    DOWNLOAD PDF
                  </a>
                </div>
              </div>
            ` : `
              <div class="mb-8 rounded-2xl border border-dashed border-[#D9DEE5] bg-[#F7F7F4] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 class="text-sm font-bold text-[#081C2C]">Syllabus for ${escapeHtml(courseName)}</h3>
                  <p class="text-xs text-[#667085] mt-0.5">Explore curriculum outlines or upload a syllabus document for ${escapeHtml(col.short_name || col.name)}.</p>
                </div>
                <a href="/colleges/${colSlug}/courses/${c.slug}/syllabus" class="rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-mono font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors">
                  SYLLABUS PORTAL →
                </a>
              </div>
            `}

            <!-- Semesters Navigation Grid -->
            <h2 class="text-xl font-bold text-[#081C2C] mb-4">Semesters Breakdown</h2>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
              ${Array.from({ length: duration }, (_, i) => i + 1).map(semNum => {
                const semPapers = coursePapers.filter(p => p.semester === semNum);
                return `
                  <a href="/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}" class="bg-white rounded-xl border border-[#D9DEE5] p-3 text-center shadow-2xs hover:border-[#2563EB] hover:text-[#2563EB] transition-colors">
                    <span class="block font-bold text-sm text-[#081C2C]">Semester ${semNum}</span>
                    <span class="block text-xs font-mono text-[#667085] mt-1">${semPapers.length} paper(s)</span>
                  </a>
                `;
              }).join("")}
            </div>

            <h2 class="text-xl font-bold text-[#081C2C] mb-4">Catalogued Papers (${coursePapers.length})</h2>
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
      writePage(`colleges/${colSlug}/courses/${c.slug}`, collegeCourseHtml);
      sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}`, priority: "0.8", changefreq: "weekly" });

      // Legacy Route Backwards Compatibility: /courses/:courseSlug -> client redirect + canonical to /colleges/:collegeSlug/courses/:courseSlug
      // Disambiguation rule (VAL-008): MPC Autonomous College is the founding/primary institution (DEFAULT_PUBLIC_COLLEGE_SLUG).
      // If a legacy route already belongs to mpc-autonomous-college, subsequent colleges must not overwrite it.
      const shouldWriteLegacy = !writtenLegacyCourses.has(c.slug) || (colSlug === "mpc-autonomous-college" && writtenLegacyCourses.get(c.slug) !== "mpc-autonomous-college");
      if (shouldWriteLegacy) {
        writtenLegacyCourses.set(c.slug, colSlug);
        const legacyCourseHtml = renderHtmlPage({
          title: coursePageTitle,
          description: `Browse authentic ${courseName} question papers at ${col.name}.`,
          canonicalUrl: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}`,
          metaRefresh: `0; url=/colleges/${colSlug}/courses/${c.slug}`,
          bodyContent: `
            ${renderSiteHeader()}
            <main class="py-16 text-center max-w-xl mx-auto px-4">
              <h1 class="text-2xl font-bold text-[#081C2C]">Redirecting to canonical academic page...</h1>
              <p class="text-sm text-[#667085] mt-2">
                Viewing <a href="/colleges/${colSlug}/courses/${c.slug}" class="text-[#2563EB] underline font-bold">${escapeHtml(courseName)} at ${escapeHtml(col.name)}</a>
              </p>
            </main>
            ${renderSiteFooter()}
          `,
          cssTag,
          scriptTag,
        });
        writePage(`courses/${c.slug}`, legacyCourseHtml);
      }

      // 6. For each Semester (1..duration) of this Course
      for (let semNum = 1; semNum <= duration; semNum++) {
        const semPapers = coursePapers.filter(p => p.semester === semNum);
        
        // Distinct subjects in this semester
        const semSubjectsMap = new Map();
        semPapers.forEach(p => {
          const pName = p.papers?.name || p.paper_code || "Subject";
          const pSlug = p.papers?.slug || slugify(pName);
          const list = semSubjectsMap.get(pSlug) || [];
          list.push(p);
          semSubjectsMap.set(pSlug, list);
        });

        const semTitleCandidate = `${courseShort} Semester ${semNum} Papers | ${col.name}`;
        const semPageTitle = semTitleCandidate.length <= 65
          ? semTitleCandidate
          : `${courseShort} Sem ${semNum} Papers | ${col.name}`;

        const hasSemesterPapers = semPapers.length > 0;
        const semRobots = hasSemesterPapers ? "index, follow" : "noindex, follow";

        const semHtml = renderHtmlPage({
          title: semPageTitle,
          description: `Previous year question papers for ${courseName} (${courseShort}) Semester ${semNum} at ${col.name}.`,
          canonicalUrl: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}`,
          robots: semRobots,
          bodyContent: `
            ${renderSiteHeader()}
            <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
              <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
                <a href="/" class="hover:text-[#2563EB]">HOME</a>
                <span>/</span>
                <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
                <span>/</span>
                <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
                <span>/</span>
                <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(courseShort)}</a>
                <span>/</span>
                <span class="font-bold text-[#081C2C]">SEMESTER ${semNum}</span>
              </nav>
              <div class="border-b border-[#D9DEE5] pb-8 mb-8">
                <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
                  SEMESTER ${semNum} EXAMINATION PAPERS
                </span>
                <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
                  ${escapeHtml(courseName)} Semester ${semNum}
                </h1>
                <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
                  Subject-wise previous-year question papers for Semester ${semNum} students at ${escapeHtml(col.name)}.
                </p>
              </div>

              ${semPapers.length === 0 ? `
                <div class="bg-white rounded-2xl border border-[#D9DEE5] p-8 text-center text-sm text-[#667085]">
                  <p>No question papers catalogued for Semester ${semNum} yet.</p>
                  <a href="/upload" class="inline-block mt-3 text-xs font-mono font-bold text-[#2563EB] underline">Upload a Semester ${semNum} paper →</a>
                </div>
              ` : `
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${semPapers.map(p => {
                    const pName = p.papers?.name || "Subject";
                    const pSlug = p.papers?.slug || slugify(pName);
                    return `
                      <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs flex flex-col justify-between">
                        <div>
                          <div class="text-xs font-mono text-[#667085] mb-2 flex justify-between">
                            <span class="text-[#2563EB] font-bold">${escapeHtml(p.paper_code || "Paper")}</span>
                            <span>${p.year} • ${escapeHtml(p.exam_type || "Regular")}</span>
                          </div>
                          <h3 class="text-base font-bold text-[#081C2C]">
                            <a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a>
                          </h3>
                        </div>
                        <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono">
                          <a href="/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}/papers/${pSlug}" class="text-[#667085] hover:text-[#2563EB]">
                            ALL YEARS
                          </a>
                          <a href="/questions/${p.id}" class="font-bold text-[#2563EB] hover:underline">
                            VIEW PAPER →
                          </a>
                        </div>
                      </article>
                    `;
                  }).join("")}
                </div>
              `}
            </main>
            ${renderSiteFooter()}
          `,
          cssTag,
          scriptTag,
        });
        writePage(`colleges/${colSlug}/courses/${c.slug}/semester/${semNum}`, semHtml);
        if (hasSemesterPapers) {
          sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}`, priority: "0.8", changefreq: "weekly" });
        }

        // 7. For each distinct Subject in this Semester
        semSubjectsMap.forEach((pList, pSlug) => {
          const firstPaper = pList[0];
          const paperName = firstPaper.papers?.name || firstPaper.paper_code || "Subject";
          const paperCode = firstPaper.paper_code || "";

          const subTitleCandidate = `${paperName} | ${courseShort} Sem ${semNum} | ${col.name}`;
          const subPageTitle = subTitleCandidate.length <= 65
            ? subTitleCandidate
            : `${paperName} | ${courseShort} Sem ${semNum} | ${col.short_name || 'MPC College'}`;

          const subjectPaperHtml = renderHtmlPage({
            title: subPageTitle,
            description: `Download previous-year question papers for ${paperName} in ${courseName} Semester ${semNum} at ${col.name}.`,
            canonicalUrl: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}/papers/${pSlug}`,
            bodyContent: `
              ${renderSiteHeader()}
              <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
                <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
                  <a href="/" class="hover:text-[#2563EB]">HOME</a>
                  <span>/</span>
                  <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
                  <span>/</span>
                  <a href="/colleges/${colSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || col.name)}</a>
                  <span>/</span>
                  <a href="/colleges/${colSlug}/courses/${c.slug}" class="hover:text-[#2563EB]">${escapeHtml(courseShort)}</a>
                  <span>/</span>
                  <a href="/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}" class="hover:text-[#2563EB]">SEM ${semNum}</a>
                  <span>/</span>
                  <span class="font-bold text-[#081C2C] uppercase">${escapeHtml(paperName)}</span>
                </nav>
                <div class="border-b border-[#D9DEE5] pb-8 mb-8">
                  <div class="flex items-center gap-2 mb-3">
                    ${paperCode ? `<span class="rounded bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-bold text-[#2563EB]">${escapeHtml(paperCode)}</span>` : ""}
                    <span class="rounded bg-[#F1F3F5] px-2.5 py-0.5 font-mono text-xs text-[#667085]">${escapeHtml(courseShort)} Semester ${semNum}</span>
                  </div>
                  <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
                    ${escapeHtml(paperName)} Question Papers
                  </h1>
                  <p class="mt-2 text-base text-[#4B5563] max-w-3xl">
                    Archived examination papers for ${escapeHtml(paperName)} at ${escapeHtml(col.name)}.
                  </p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${pList.map(p => `
                    <article class="bg-white rounded-2xl border border-[#D9DEE5] p-5 shadow-2xs flex flex-col justify-between">
                      <div>
                        <div class="text-xs font-mono text-[#667085] mb-2 flex justify-between">
                          <span class="text-[#2563EB] font-bold">Year ${p.year}</span>
                          <span>${escapeHtml(p.exam_type || "Regular")}</span>
                        </div>
                        <h3 class="text-base font-bold text-[#081C2C]">
                          <a href="/questions/${p.id}" class="hover:text-[#2563EB]">${escapeHtml(p.title)}</a>
                        </h3>
                      </div>
                      <div class="mt-4 pt-3 border-t border-[#F1F3F5] flex justify-end">
                        <a href="/questions/${p.id}" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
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
          writePage(`colleges/${colSlug}/courses/${c.slug}/semester/${semNum}/papers/${pSlug}`, subjectPaperHtml);
          sitemapUrls.push({ loc: `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}/semester/${semNum}/papers/${pSlug}`, priority: "0.8", changefreq: "weekly" });
        });
      }
    });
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
      title: `${year} Question Papers | MPC Autonomous College`,
      description: `Authentic examination papers for the year ${year} from Maharaja Purna Chandra Autonomous College, Baripada.`,
      canonicalUrl: `${SITE_URL}/question-papers/${year}`,
      bodyContent: yearBodyContent,
      cssTag,
      scriptTag,
    });
    writePage(`question-papers/${year}`, yearHtml);
    sitemapUrls.push({ loc: `${SITE_URL}/question-papers/${year}`, priority: "0.8", changefreq: "weekly" });

    const yearsSpecificHtml = renderHtmlPage({
      title: `${year} Question Papers | MPC Autonomous College`,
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

  // 9. Generate Prerendered HTML for /docs directory and all individual doc pages
  console.log("[SSG] Prerendering /docs knowledge base and all documentation articles...");
  let docsData = null;
  const docsJsonPath = path.join(ROOT_DIR, "src", "data", "docsContent.json");
  if (fs.existsSync(docsJsonPath)) {
    try {
      docsData = JSON.parse(fs.readFileSync(docsJsonPath, "utf-8"));
    } catch (e) {
      console.warn("[SSG] Failed to parse docsContent.json:", e.message);
    }
  }

  const docSections = docsData?.sections || [];
  const docEnhancements = docsData?.enhancements || {};

  function renderDocBlocksToHtml(blocks) {
    if (!Array.isArray(blocks) || blocks.length === 0) return "";
    return blocks
      .map((b) => {
        switch (b.type) {
          case "heading": {
            const id = b.id || slugify(b.text);
            if (b.level === 3) {
              return `<h3 id="${escapeHtml(id)}" class="pt-4 text-base sm:text-lg font-bold text-[#081C2C]">${escapeHtml(b.text)}</h3>`;
            }
            return `<h2 id="${escapeHtml(id)}" class="pt-6 pb-2 text-xl sm:text-2xl font-extrabold text-[#081C2C] border-b border-[#E5E7EB]">${escapeHtml(b.text)}</h2>`;
          }
          case "paragraph": {
            return `<div class="text-sm sm:text-[15px] text-[#374151] leading-relaxed my-3">${b.text}</div>`;
          }
          case "list": {
            const Tag = b.listType === "ordered" ? "ol" : "ul";
            const cls = b.listType === "ordered" ? "list-decimal" : "list-disc";
            return `<${Tag} class="space-y-2 text-sm sm:text-[15px] text-[#374151] pl-6 my-3 ${cls}">${(b.items || [])
              .map((it) => `<li class="leading-relaxed">${it}</li>`)
              .join("")}</${Tag}>`;
          }
          case "checklist": {
            return `<div class="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm sm:text-[15px] my-4">${(b.items || [])
              .map(
                (it) =>
                  `<div class="flex items-start gap-2.5"><span class="text-[#2563EB] font-bold">✓</span><span class="text-[#1F2937]">${it.text}</span></div>`
              )
              .join("")}</div>`;
          }
          case "quote": {
            return `<blockquote class="my-5 rounded-xl border-l-4 border-[#2563EB] bg-[#F7F7F4] p-4 sm:p-5 italic text-[#1F2937]"><p class="text-sm sm:text-base leading-relaxed">"${escapeHtml(b.text)}"</p>${b.author ? `<footer class="mt-2 text-xs font-semibold not-italic text-[#667085]">(${escapeHtml(b.author)})</footer>` : ""}</blockquote>`;
          }
          case "callout": {
            const border =
              b.calloutType === "warning"
                ? "border-amber-200 bg-amber-50/70 text-amber-900"
                : b.calloutType === "tip"
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : "border-blue-200 bg-blue-50/70 text-blue-900";
            return `<div class="my-4 rounded-xl border p-4 text-xs sm:text-sm ${border}"><div class="font-bold uppercase tracking-wider text-xs mb-1">${escapeHtml(b.title || "Note")}</div><div class="leading-relaxed">${b.text}</div></div>`;
          }
          case "related": {
            if (!b.items || b.items.length === 0) return "";
            return `<div class="mt-10 pt-6 border-t border-[#E5E7EB] space-y-3"><h4 class="text-xs font-bold uppercase tracking-wider text-[#667085]">Related Guides & Articles</h4><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${b.items
              .map(
                (it) =>
                  `<a href="${it.path}" class="block p-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#2563EB] transition-colors"><span class="text-sm font-bold text-[#081C2C]">${escapeHtml(it.title)}</span><p class="mt-1 text-xs text-[#667085] line-clamp-2">${escapeHtml(it.description || "")}</p></a>`
              )
              .join("")}</div></div>`;
          }
          default:
            return "";
        }
      })
      .join("\n");
  }

  // 9a. /docs Root Directory Page
  const docsJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/docs#collection`,
        name: "Documentation & Academic Guide | MPC Questions",
        description: "Everything you need to know about finding, downloading, uploading, and using previous-year question papers on MPC Questions.",
        url: `${SITE_URL}/docs`,
        publisher: {
          "@type": "Organization",
          name: "MPC Questions Community",
          url: SITE_URL,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Documentation",
            item: `${SITE_URL}/docs`,
          },
        ],
      },
    ],
  };

  const docsHtml = renderHtmlPage({
    title: "Documentation & Academic Guide | MPC Questions",
    description: "Everything you need to know about finding, downloading, uploading, and using previous-year question papers on MPC Questions.",
    canonicalUrl: `${SITE_URL}/docs`,
    jsonLd: docsJsonLd,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-5xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">DOCS</span>
        </nav>
        <div class="max-w-3xl mb-12">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            ARCHIVE KNOWLEDGE BASE
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Documentation
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            Everything you need to know about finding, uploading, and using previous-year question papers on MPC Questions.
          </p>

          <div class="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4B5563]">
            <span class="text-[#6B7280] font-mono text-[11px]">Popular Guides:</span>
            <a href="/docs/uploading-papers/how-to-upload-a-question-paper" class="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 hover:border-[#2563EB] hover:text-[#2563EB]">
              <span>How to Upload</span>
            </a>
            <a href="/docs/finding-question-papers/searching-question-papers" class="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 hover:border-[#2563EB] hover:text-[#2563EB]">
              <span>Searching Papers</span>
            </a>
            <a href="/docs/downloading-papers/zip-downloads" class="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 hover:border-[#2563EB] hover:text-[#2563EB]">
              <span>ZIP Downloads</span>
            </a>
            <a href="/docs/help-and-community/faq" class="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 hover:border-[#2563EB] hover:text-[#2563EB]">
              <span>FAQ</span>
            </a>
          </div>
        </div>

        <div class="space-y-12 border-t border-[#D9DEE5] pt-10">
          ${docSections
            .map((sec) => {
              const docsInSec = sec.docs || [];
              if (docsInSec.length === 0) return "";
              return `
                <section class="scroll-mt-24">
                  <div class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-[#E5E7EB] pb-3 mb-4">
                    <div>
                      <h2 class="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                        ${escapeHtml(sec.title)}
                      </h2>
                      ${sec.description ? `<p class="mt-1 text-xs sm:text-sm text-[#4B5563]">${escapeHtml(sec.description)}</p>` : ""}
                    </div>
                    <span class="font-mono text-[11px] text-[#9CA3AF] shrink-0">
                      ${docsInSec.length} ${docsInSec.length === 1 ? "article" : "articles"}
                    </span>
                  </div>
                  <div class="divide-y divide-[#F1F3F5]">
                    ${docsInSec
                      .map(
                        (d) => `
                        <article class="py-3 px-2 rounded-xl hover:bg-white transition-colors">
                          <h3 class="text-sm sm:text-base font-bold text-[#081C2C]">
                            <a href="/docs/${sec.slug}/${d.slug}" class="hover:text-[#2563EB] transition-colors">${escapeHtml(d.title)}</a>
                          </h3>
                          ${d.description ? `<p class="text-xs text-[#6B7280] mt-1">${escapeHtml(d.description)}</p>` : ""}
                        </article>
                      `
                      )
                      .join("")}
                  </div>
                </section>
              `;
            })
            .join("")}
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("docs", docsHtml);

  // 9b. All Individual /docs/:sectionSlug/:docSlug Pages
  const flattenedDocs = [];
  for (const s of docSections) {
    for (const d of s.docs || []) {
      flattenedDocs.push({ doc: d, section: s });
    }
  }

  flattenedDocs.forEach(({ doc, section }, index) => {
    const prev = index > 0 ? flattenedDocs[index - 1] : null;
    const next = index < flattenedDocs.length - 1 ? flattenedDocs[index + 1] : null;
    const blocks = docEnhancements[doc.slug] || [];
    const articleHtml = renderDocBlocksToHtml(blocks);

    const docJsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "TechArticle",
          "@id": `${SITE_URL}/docs/${section.slug}/${doc.slug}#article`,
          headline: doc.title,
          description: doc.description || `Comprehensive guide on ${doc.title} for MPC Questions.`,
          url: `${SITE_URL}/docs/${section.slug}/${doc.slug}`,
          dateModified: doc.updated_at || "2026-10-25T00:00:00Z",
          inLanguage: "en-IN",
          isPartOf: {
            "@type": "WebSite",
            name: "MPC Questions",
            url: SITE_URL,
          },
          publisher: {
            "@type": "Organization",
            name: "MPC Questions Community",
            url: SITE_URL,
          },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: SITE_URL,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Documentation",
              item: `${SITE_URL}/docs`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: section.title,
              item: `${SITE_URL}/docs/${section.slug}/${doc.slug}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: doc.title,
              item: `${SITE_URL}/docs/${section.slug}/${doc.slug}`,
            },
          ],
        },
      ],
    };

    const docTitleCandidate = `${doc.title} | Documentation | MPC Questions`;
    let docPageTitle = docTitleCandidate.length <= 65 ? docTitleCandidate : `${doc.title} | MPC Questions`;
    if (doc.title.includes("MPC Autonomous College") || doc.title.includes("NC Autonomous College")) {
      docPageTitle = doc.title;
    }

    const docDetailHtml = renderHtmlPage({
      title: docPageTitle,
      description: doc.description || `Comprehensive guide on ${doc.title} for MPC Questions.`,
      canonicalUrl: `${SITE_URL}/docs/${section.slug}/${doc.slug}`,
      jsonLd: docJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-8 sm:py-12 max-w-6xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/docs" class="hover:text-[#2563EB]">DOCS</a>
            <span>/</span>
            <span class="text-[#2563EB] uppercase font-bold">${escapeHtml(section.title)}</span>
          </nav>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <!-- Sidebar Navigation (Desktop) -->
            <aside class="hidden lg:block lg:col-span-3 space-y-6">
              <div class="p-4 rounded-2xl bg-white border border-[#D9DEE5] space-y-5">
                <div class="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C]">
                  Documentation Guides
                </div>
                ${docSections
                  .map(
                    (sec) => `
                    <div class="space-y-1.5">
                      <div class="font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        ${escapeHtml(sec.title)}
                      </div>
                      <ul class="space-y-1 pl-2 border-l border-[#E5E7EB] text-xs">
                        ${(sec.docs || [])
                          .map(
                            (item) => `
                            <li>
                              <a href="/docs/${sec.slug}/${item.slug}" class="block py-1 px-1.5 rounded-md leading-snug ${
                              item.slug === doc.slug && sec.slug === section.slug
                                ? "bg-blue-50 text-[#2563EB] font-bold"
                                : "text-[#4B5563] hover:text-[#081C2C]"
                            }">
                                ${escapeHtml(item.title)}
                              </a>
                            </li>
                          `
                          )
                          .join("")}
                      </ul>
                    </div>
                  `
                  )
                  .join("")}
              </div>
            </aside>

            <!-- Main Article -->
            <article class="lg:col-span-9 min-w-0 bg-white p-6 sm:p-8 rounded-2xl border border-[#D9DEE5]">
              <div class="border-b border-[#E5E7EB] pb-5 mb-6">
                <span class="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-md">
                  ${escapeHtml(section.title)}
                </span>
                <h1 class="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C] leading-snug">
                  ${escapeHtml(doc.title)}
                </h1>
                ${doc.description ? `<p class="mt-2 text-sm sm:text-base text-[#4B5563] leading-relaxed">${escapeHtml(doc.description)}</p>` : ""}
              </div>

              <div class="space-y-6 text-[#1F2937] leading-relaxed">
                ${articleHtml}
              </div>

              <!-- Bottom Prev / Next Navigation -->
              <div class="mt-12 pt-8 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 gap-4">
                ${
                  prev
                    ? `
                  <a href="/docs/${prev.section.slug}/${prev.doc.slug}" class="p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] transition-colors block text-left">
                    <span class="text-[11px] font-mono text-[#6B7280]">← Previous Guide</span>
                    <span class="block mt-1 text-sm font-bold text-[#081C2C] hover:text-[#2563EB]">${escapeHtml(prev.doc.title)}</span>
                  </a>
                `
                    : "<div></div>"
                }
                ${
                  next
                    ? `
                  <a href="/docs/${next.section.slug}/${next.doc.slug}" class="p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#2563EB] transition-colors block text-right">
                    <span class="text-[11px] font-mono text-[#6B7280]">Next Guide →</span>
                    <span class="block mt-1 text-sm font-bold text-[#081C2C] hover:text-[#2563EB]">${escapeHtml(next.doc.title)}</span>
                  </a>
                `
                    : ""
                }
              </div>
            </article>
          </div>
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });

    writePage(`docs/${section.slug}/${doc.slug}`, docDetailHtml);
    sitemapUrls.push({
      loc: `${SITE_URL}/docs/${section.slug}/${doc.slug}`,
      priority: "0.7",
      changefreq: "monthly",
    });
  });

  // 9c. Prerender redirect pages for section shortcuts and topic aliases
  const docRedirects = docsData?.redirects || {};
  for (const [aliasPath, target] of Object.entries(docRedirects)) {
    if (aliasPath === `${target.sectionSlug}/${target.docSlug}`) {
      continue;
    }
    const targetUrl = `${SITE_URL}/docs/${target.sectionSlug}/${target.docSlug}`;
    const redirectHtml = renderHtmlPage({
      title: "Redirecting to Documentation Guide | MPC Questions",
      description: "Redirecting to the official MPC Questions documentation guide.",
      canonicalUrl: targetUrl,
      metaRefresh: `0; url=/docs/${target.sectionSlug}/${target.docSlug}`,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-16 text-center max-w-xl mx-auto px-4">
          <h1 class="text-2xl font-bold text-[#081C2C]">Redirecting to Documentation...</h1>
          <p class="text-sm text-[#667085] mt-2">
            Viewing <a href="/docs/${target.sectionSlug}/${target.docSlug}" class="text-[#2563EB] underline font-bold">/docs/${target.sectionSlug}/${target.docSlug}</a>
          </p>
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`docs/${aliasPath}`, redirectHtml);
  }

  // 9d. Prerender Official CBCS Syllabus Hub (/syllabus, /colleges/:slug/syllabus, and all course syllabus pages)
  console.log(`[SSG] Prerendering /syllabus directory, college syllabus directories, and course syllabus pages...`);

  // 1. Global /syllabus Directory
  const globalSyllabusJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/syllabus#webpage`,
        "url": `${SITE_URL}/syllabus`,
        "name": "Academic Syllabus Directory | Official Course Curricula & Regulations | MPC Questions",
        "description": "Download official Choice Based Credit System (CBCS) and NEP course syllabi, semester paper structures, credits, and admission regulations across autonomous colleges in Odisha.",
        "breadcrumb": {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
            { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
            { "@type": "ListItem", "position": 3, "name": "Syllabus Directory", "item": `${SITE_URL}/syllabus` }
          ]
        }
      }
    ]
  };

  const globalSyllabusHtml = renderHtmlPage({
    title: "Academic Syllabus Directory | MPC Questions",
    description: "Browse and download official Choice Based Credit System (CBCS) and NEP course syllabi, semester paper structures, credits, and evaluation schemes across affiliated colleges and autonomous institutions.",
    canonicalUrl: `${SITE_URL}/syllabus`,
    jsonLd: globalSyllabusJsonLd,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-8 sm:py-12 bg-archive-grid border-b border-[#D9DEE5]">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
          <!-- Breadcrumb Navigation & Back to Home -->
          <div class="flex items-center justify-between gap-4 mb-6">
            <nav class="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <a href="/" class="hover:text-[#2563EB]">HOME</a>
              <span>/</span>
              <span class="text-[#081C2C] font-bold">ACADEMIC SYLLABUS</span>
            </nav>

            <a href="/" class="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all">
              <span>← BACK TO HOME</span>
            </a>
          </div>

          <div class="max-w-3xl">
            <!-- Top Insignia Tag -->
            <div class="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
              <span class="text-[#2563EB]">●</span>
              <span>ARCHIVE / ALL SYLLABI</span>
              <span class="text-[#CBD5E1]">|</span>
              <span class="text-[#667085]">OFFICIAL CURRICULUM</span>
            </div>

            <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Academic Syllabus
            </h1>
            <p class="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Explore catalogued official course syllabi. Use the filters to narrow down by academic course, semester, regulation year, or specific subject.
            </p>

            <!-- Search Bar -->
            <div class="relative mt-6">
              <input type="text" placeholder="Search by course (BCA, MCA, B.Sc), subject, or regulation year..." class="h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-4 pr-10 font-sans text-sm text-[#081C2C] shadow-paper" />
            </div>

            <!-- View Mode Switcher Pill -->
            <div class="mt-6 flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-xs font-bold bg-[#081C2C] text-white shadow-2xs">
                ALL SYLLABI
              </span>
            </div>
          </div>
        </div>
      </main>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <!-- Results Metadata Bar: Count + Sorting -->
        <div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
          <div class="font-mono font-bold text-[#081C2C]">
            <span>${rawSyllabi.length} ${rawSyllabi.length === 1 ? "SYLLABUS" : "SYLLABI"} CATALOGUED</span>
          </div>
          <div class="flex items-center gap-2 text-[#667085] font-mono text-xs">
            <span>SORT: Newest First</span>
          </div>
        </div>

        ${rawSyllabi.length > 0 ? `
          <!-- Editorial Document Rows (Question Bank Style) -->
          <div class="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
            ${rawSyllabi.map(s => {
              const col = rawColleges.find(cl => cl.id === s.college_id) || s.colleges;
              const course = rawCourses.find(cr => cr.id === s.course_id) || s.courses;
              const colSlug = col?.slug || "mpc-autonomous-college";
              const courseSlug = course?.slug || s.course_id;
              return `
                <div class="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4]">
                  <div class="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0">
                    <div class="shrink-0 text-left sm:text-center w-16">
                      <span class="font-mono text-base font-extrabold text-[#081C2C] block">
                        ${escapeHtml(s.regulation_year)}
                      </span>
                      <span class="font-mono text-[10px] uppercase tracking-wider text-[#667085] block">
                        CBCS
                      </span>
                    </div>
                    <div class="hidden sm:block h-9 w-px bg-[#D9DEE5]"></div>
                    <div class="min-w-0">
                      <h2 class="truncate font-sans text-base sm:text-lg font-bold text-[#081C2C]">
                        <a href="/colleges/${colSlug}/courses/${courseSlug}/syllabus" class="hover:text-[#2563EB]">
                          ${escapeHtml(s.title)}
                        </a>
                      </h2>
                      <div class="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                        <span class="font-bold text-[#081C2C]">${escapeHtml(course?.name || course?.short_name || "Course")}</span>
                        <span>·</span>
                        <span>${s.semester ? `Semester ${s.semester}` : `${course?.duration_semesters || 6} Semesters`}</span>
                        <span>·</span>
                        <span>${escapeHtml(s.regulation_year)}</span>
                        <span>·</span>
                        <span class="text-[#2563EB] font-medium">${escapeHtml(col?.name || "Autonomous College")}</span>
                        ${s.file_size ? `<span>·</span><span class="font-medium text-[#4B5563]">${escapeHtml(s.file_size)}</span>` : ""}
                      </div>
                      ${s.uploaded_by_name ? `
                        <div class="mt-1 text-xs text-[#667085]">
                          <span>Uploaded by: </span>
                          <span class="font-medium text-[#4B5563]">${escapeHtml(s.uploaded_by_name)}</span>
                        </div>
                      ` : ""}
                    </div>
                  </div>
                  <div class="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                    <a href="/colleges/${colSlug}/courses/${courseSlug}/syllabus" class="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors">
                      <span>VIEW →</span>
                    </a>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <!-- Question Bank Standard EmptyState -->
          <div class="rounded-2xl border border-dashed border-[#D9DEE5] bg-white p-12 text-center">
            <h2 class="text-xl font-bold text-[#081C2C]">No course syllabi found</h2>
            <p class="mt-2 text-sm text-[#4B5563] max-w-md mx-auto">
              Try broadening your search criteria or be the first to upload this syllabus to help other students.
            </p>
            <div class="mt-6 flex justify-center gap-3">
              <a href="/syllabus/upload" class="rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs">
                Upload Missing Syllabus
              </a>
            </div>
          </div>
        `}
      </div>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("syllabus", globalSyllabusHtml);

  // 2. College-Scoped Syllabus Directories (/colleges/:collegeSlug/syllabus)
  rawColleges.forEach(col => {
    const cSlug = col.slug;
    const colName = col.name;
    const colCourses = rawCourses.filter(c => c.college_id === col.id);
    const colSyllabi = rawSyllabi.filter(s => s.college_id === col.id || s.colleges?.slug === cSlug);

    const colSyllabusJsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "@id": `${SITE_URL}/colleges/${cSlug}/syllabus#webpage`,
          "url": `${SITE_URL}/colleges/${cSlug}/syllabus`,
          "name": `Official CBCS Syllabi | ${colName} | MPC Questions`,
          "description": `Download official Choice Based Credit System (CBCS) and NEP course syllabi, semester paper structures, and marks schemes for ${colName}.`,
          "breadcrumb": {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
              { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
              { "@type": "ListItem", "position": 3, "name": col.short_name || colName, "item": `${SITE_URL}/colleges/${cSlug}` },
              { "@type": "ListItem", "position": 4, "name": "Syllabus Archive", "item": `${SITE_URL}/colleges/${cSlug}/syllabus` }
            ]
          }
        }
      ]
    };

    const colSyllabusHtml = renderHtmlPage({
      title: `Official CBCS Syllabi | ${colName}`,
      description: `Download official CBCS course syllabi for ${colName}. Access course structures, semester papers, credits, marks distribution and PDFs.`,
      canonicalUrl: `${SITE_URL}/colleges/${cSlug}/syllabus`,
      jsonLd: colSyllabusJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
          <div class="flex items-center justify-between gap-4 mb-6">
            <nav class="flex items-center gap-2 text-xs font-mono text-[#667085]" aria-label="Breadcrumb">
              <a href="/" class="hover:text-[#2563EB]">HOME</a>
              <span>/</span>
              <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
              <span>/</span>
              <a href="/colleges/${cSlug}" class="hover:text-[#2563EB]">${escapeHtml(col.short_name || colName)}</a>
              <span>/</span>
              <span class="font-bold text-[#081C2C]">SYLLABUS</span>
            </nav>
            <a href="/colleges/${cSlug}" class="text-xs font-mono text-[#667085] hover:text-[#081C2C] flex items-center gap-1 transition-colors">
              <span>&lt; BACK TO COLLEGE</span>
            </a>
          </div>

          <div class="border-b border-[#D9DEE5] pb-8 mb-8">
            <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
              ${escapeHtml(col.short_name || colName).toUpperCase()} • OFFICIAL SYLLABUS
            </span>
            <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
              ${escapeHtml(colName)} Course Syllabi
            </h1>
            <p class="mt-2 text-base text-[#4B5563] max-w-3xl leading-relaxed">
              Official Choice Based Credit System (CBCS) and NEP curriculum documents, semester subjects, credits, and PDF downloads for students of ${escapeHtml(colName)}.
            </p>
          </div>

          <div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
            <div class="font-mono font-bold text-[#081C2C]">
              <span>${colSyllabi.length} ${colSyllabi.length === 1 ? "SYLLABUS" : "SYLLABI"} CATALOGUED</span>
            </div>
            <div class="flex items-center gap-2 text-[#667085] font-mono text-xs">
              <span>SORT: Newest First</span>
            </div>
          </div>

          ${colSyllabi.length > 0 ? `
            <!-- Question Bank Style Rows -->
            <div class="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
              ${colSyllabi.map(s => {
                const course = rawCourses.find(cr => cr.id === s.course_id) || s.courses;
                const courseSlug = course?.slug || s.course_id;
                return `
                  <div class="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4]">
                    <div class="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0">
                      <div class="shrink-0 text-left sm:text-center w-16">
                        <span class="font-mono text-base font-extrabold text-[#081C2C] block">
                          ${escapeHtml(s.regulation_year)}
                        </span>
                        <span class="font-mono text-[10px] uppercase tracking-wider text-[#667085] block">
                          CBCS
                        </span>
                      </div>
                      <div class="hidden sm:block h-9 w-px bg-[#D9DEE5]"></div>
                      <div class="min-w-0">
                        <h2 class="truncate font-sans text-base sm:text-lg font-bold text-[#081C2C]">
                          <a href="/colleges/${cSlug}/courses/${courseSlug}/syllabus" class="hover:text-[#2563EB]">
                            ${escapeHtml(s.title)}
                          </a>
                        </h2>
                        <div class="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                          <span class="font-bold text-[#081C2C]">${escapeHtml(course?.name || course?.short_name || "Course")}</span>
                          <span>·</span>
                          <span>${s.semester ? `Semester ${s.semester}` : `${course?.duration_semesters || 6} Semesters`}</span>
                          <span>·</span>
                          <span>${escapeHtml(s.regulation_year)}</span>
                          ${s.file_size ? `<span>·</span><span class="font-medium text-[#4B5563]">${escapeHtml(s.file_size)}</span>` : ""}
                        </div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                      <a href="/colleges/${cSlug}/courses/${courseSlug}/syllabus" class="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors">
                        <span>VIEW →</span>
                      </a>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `
            <!-- Question Bank Standard EmptyState -->
            <div class="rounded-2xl border border-dashed border-[#D9DEE5] bg-white p-12 text-center">
              <h2 class="text-xl font-bold text-[#081C2C]">No course syllabi found for ${escapeHtml(colName)}</h2>
              <p class="mt-2 text-sm text-[#4B5563] max-w-md mx-auto">
                No official curriculum documents have been catalogued for this college yet.
              </p>
              <div class="mt-6 flex justify-center gap-3">
                <a href="/syllabus/upload?college=${cSlug}" class="rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs">
                  Upload Missing Syllabus
                </a>
              </div>
            </div>
          `}
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });
    writePage(`colleges/${cSlug}/syllabus`, colSyllabusHtml);
    sitemapUrls.push({
      loc: `${SITE_URL}/colleges/${cSlug}/syllabus`,
      priority: "0.8",
      changefreq: "weekly"
    });
  });

  // 3. Individual Course Syllabus Pages (/colleges/:collegeSlug/courses/:courseSlug/syllabus)
  const writtenLegacySyllabus = new Map();
  rawCourses.forEach(c => {
    const col = rawColleges.find(cl => cl.id === c.college_id);
    if (!col) return;
    const colSlug = col.slug;
    const colName = col.name;
    const courseCode = c.short_name || c.slug.toUpperCase();
    const courseSyllabusUrl = `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}/syllabus`;
    const canonicalCourseUrl = `${SITE_URL}/colleges/${colSlug}/courses/${c.slug}`;
    const courseSyllabi = rawSyllabi.filter(
      s => (s.college_id === col.id || s.colleges?.slug === colSlug) && (s.course_id === c.id || s.courses?.slug === c.slug)
    );
    const activeSyllabus = courseSyllabi[0];

    const syllabusItemJsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Course",
          "@id": `${courseSyllabusUrl}#course`,
          "name": c.name,
          "courseCode": courseCode,
          "description": c.description || `Official academic curriculum for ${c.name} at ${colName}.`,
          "provider": {
            "@type": "CollegeOrUniversity",
            "name": colName
          },
          "educationalCredentialAwarded": `${courseCode} Degree`,
          "occupationalCredentialAwarded": `${courseCode} Qualification`
        },
        ...(activeSyllabus ? [
          {
            "@type": ["DigitalDocument", "LearningResource"],
            "@id": `${courseSyllabusUrl}#document`,
            "name": activeSyllabus.title,
            "description": activeSyllabus.description || `Official CBCS syllabus document for ${c.name}.`,
            "encodingFormat": "application/pdf",
            "url": activeSyllabus.file_url,
            "isAccessibleForFree": true,
            "inLanguage": "en",
            "about": c.name
          }
        ] : []),
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
            { "@type": "ListItem", "position": 2, "name": "Colleges", "item": `${SITE_URL}/colleges` },
            { "@type": "ListItem", "position": 3, "name": col.short_name || colName, "item": `${SITE_URL}/colleges/${colSlug}` },
            { "@type": "ListItem", "position": 4, "name": c.name, "item": canonicalCourseUrl },
            { "@type": "ListItem", "position": 5, "name": "Syllabus", "item": courseSyllabusUrl }
          ]
        }
      ]
    };

    const courseSyllabusHtml = renderHtmlPage({
      title: `${courseCode} Official Syllabus | ${colName}`,
      description: `Download official CBCS/NEP syllabus for ${c.name} (${courseCode}) at ${colName}. View semester subjects, credits, regulations, and course curriculum.`,
      canonicalUrl: courseSyllabusUrl,
      jsonLd: syllabusItemJsonLd,
      bodyContent: `
        ${renderSiteHeader()}
        <main class="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6">
          <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
            <a href="/" class="hover:text-[#2563EB]">HOME</a>
            <span>/</span>
            <a href="/colleges" class="hover:text-[#2563EB]">COLLEGES</a>
            <span>/</span>
            <a href="/colleges/${colSlug}" class="hover:text-[#2563EB] uppercase">${escapeHtml(col.short_name || colName)}</a>
            <span>/</span>
            <a href="${canonicalCourseUrl}" class="hover:text-[#2563EB] uppercase">${escapeHtml(courseCode)}</a>
            <span>/</span>
            <span class="font-bold text-[#081C2C]">SYLLABUS</span>
          </nav>

          <div class="border-b border-[#D9DEE5] pb-8 mb-8">
            <div class="flex flex-wrap items-center gap-2 mb-3">
              <span class="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB]">
                ${escapeHtml(activeSyllabus ? `REGULATION ${activeSyllabus.regulation_year}` : "CBCS / NEP CURRICULUM")}
              </span>
              <span class="rounded-full bg-[#F1F3F5] px-3 py-1 font-mono text-xs text-[#667085]">
                ${c.duration_semesters || 6} SEMESTERS
              </span>
            </div>
            <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
              ${escapeHtml(c.name)} Syllabus
            </h1>
            <p class="mt-2 text-lg font-bold text-[#2563EB] font-mono">
              ${escapeHtml(courseCode)} • ${escapeHtml(colName)}
            </p>
            <p class="mt-3 text-base text-[#4B5563] max-w-3xl leading-relaxed">
              ${escapeHtml(c.description || `Official curriculum, semester paper roadmap, and prescribed marks scheme for ${c.name} at ${colName}.`)}
            </p>

            <!-- Action Buttons -->
            <div class="mt-6 flex flex-wrap items-center gap-3">
              ${activeSyllabus ? `
                <a href="${activeSyllabus.file_url}" download class="rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs">
                  DOWNLOAD OFFICIAL PDF (${escapeHtml(activeSyllabus.file_size || "Document")}) →
                </a>
              ` : `
                <a href="/syllabus/upload?college=${colSlug}&course=${c.slug}" class="rounded-xl bg-[#2563EB] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-2xs">
                  + UPLOAD SYLLABUS PDF →
                </a>
              `}
              <a href="${canonicalCourseUrl}" class="rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors">
                BROWSE QUESTION PAPERS
              </a>
            </div>
          </div>

          ${activeSyllabus ? `
            <div class="bg-white rounded-2xl border border-[#D9DEE5] p-6 shadow-2xs mb-8">
              <h2 class="text-xl font-bold text-[#081C2C] mb-4">${escapeHtml(activeSyllabus.title)}</h2>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                <div class="p-3 bg-[#F7F7F4] rounded-xl border border-[#D9DEE5]">
                  <span class="text-[#667085] block">Regulation Year</span>
                  <span class="font-bold text-[#081C2C] text-sm mt-0.5 block">${escapeHtml(activeSyllabus.regulation_year)}</span>
                </div>
                <div class="p-3 bg-[#F7F7F4] rounded-xl border border-[#D9DEE5]">
                  <span class="text-[#667085] block">Duration</span>
                  <span class="font-bold text-[#081C2C] text-sm mt-0.5 block">${c.duration_semesters || 6} Semesters</span>
                </div>
                <div class="p-3 bg-[#F7F7F4] rounded-xl border border-[#D9DEE5]">
                  <span class="text-[#667085] block">Status</span>
                  <span class="font-bold text-emerald-600 text-sm mt-0.5 block">Verified Official</span>
                </div>
                <div class="p-3 bg-[#F7F7F4] rounded-xl border border-[#D9DEE5]">
                  <span class="text-[#667085] block">File Size</span>
                  <span class="font-bold text-[#081C2C] text-sm mt-0.5 block">${escapeHtml(activeSyllabus.file_size || "PDF")}</span>
                </div>
              </div>
              ${activeSyllabus.description ? `
                <p class="mt-4 text-sm text-[#4B5563] leading-relaxed border-t border-[#F1F3F5] pt-4">
                  ${escapeHtml(activeSyllabus.description)}
                </p>
              ` : ""}
            </div>
          ` : `
            <div class="bg-white rounded-2xl border border-dashed border-[#D9DEE5] p-8 text-center max-w-2xl mx-auto my-8">
              <div class="w-12 h-12 mx-auto rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              </div>
              <h3 class="text-lg font-bold text-[#081C2C]">No Syllabus Uploaded Yet for ${escapeHtml(c.name)}</h3>
              <p class="mt-2 text-xs sm:text-sm text-[#667085] leading-relaxed">
                The official curriculum document for this program under ${escapeHtml(colName)} has not been added to the public repository yet. Have a copy? Upload it to help other students!
              </p>
              <div class="mt-6 flex flex-wrap justify-center gap-3">
                <a href="/syllabus/upload?college=${colSlug}&course=${c.slug}" class="rounded-xl bg-[#2563EB] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-2xs">
                  + Upload Syllabus for ${escapeHtml(courseCode)}
                </a>
                <a href="${canonicalCourseUrl}" class="rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors">
                  View Question Papers →
                </a>
              </div>
            </div>
          `}
        </main>
        ${renderSiteFooter()}
      `,
      cssTag,
      scriptTag,
    });

    writePage(`colleges/${colSlug}/courses/${c.slug}/syllabus`, courseSyllabusHtml);
    sitemapUrls.push({
      loc: courseSyllabusUrl,
      priority: "0.8",
      changefreq: "weekly"
    });

    // Also support direct course syllabus legacy alias: /courses/:courseSlug/syllabus
    // Disambiguation rule (VAL-008): MPC Autonomous College takes precedence for legacy course syllabus aliases
    const shouldWriteLegacySyllabus = !writtenLegacySyllabus.has(c.slug) || (colSlug === "mpc-autonomous-college" && writtenLegacySyllabus.get(c.slug) !== "mpc-autonomous-college");
    if (shouldWriteLegacySyllabus) {
      writtenLegacySyllabus.set(c.slug, colSlug);
      const legacySyllabusHtml = renderHtmlPage({
        title: `${courseCode} Syllabus | ${colName}`,
        description: `Official CBCS syllabus for ${c.name}.`,
        canonicalUrl: courseSyllabusUrl,
        metaRefresh: `0; url=/colleges/${colSlug}/courses/${c.slug}/syllabus`,
        bodyContent: `
          ${renderSiteHeader()}
          <main class="py-16 text-center max-w-xl mx-auto px-4">
            <h1 class="text-2xl font-bold text-[#081C2C]">Redirecting to official syllabus...</h1>
            <p class="text-sm text-[#667085] mt-2">
              Viewing <a href="/colleges/${colSlug}/courses/${c.slug}/syllabus" class="text-[#2563EB] underline font-bold">${escapeHtml(c.name)} Syllabus</a>
            </p>
          </main>
          ${renderSiteFooter()}
        `,
        cssTag,
        scriptTag,
      });
      writePage(`courses/${c.slug}/syllabus`, legacySyllabusHtml);
    }
  });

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
    title: "Support the Archive | MPC Questions",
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

  // 13.1. Generate Prerendered HTML for /syllabus/upload
  console.log("[SSG] Prerendering /syllabus/upload...");
  const syllabusUploadHtml = renderHtmlPage({
    title: "Upload Course Syllabus | MPC Questions",
    description: "Contribute official CBCS and NEP course syllabi, curriculum documents, and semester subject schemes to the archive.",
    canonicalUrl: `${SITE_URL}/syllabus/upload`,
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-10 sm:py-14 max-w-4xl mx-auto px-4 sm:px-6">
        <nav class="flex items-center gap-2 text-xs font-mono text-[#667085] mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:text-[#2563EB]">HOME</a>
          <span>/</span>
          <a href="/syllabus" class="hover:text-[#2563EB]">ACADEMIC SYLLABUS</a>
          <span>/</span>
          <span class="font-bold text-[#081C2C]">UPLOAD SYLLABUS</span>
        </nav>
        <div class="border-b border-[#D9DEE5] pb-6 mb-8">
          <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
            OFFICIAL CURRICULUM UPLOAD
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#081C2C] tracking-tight">
            Upload Course Syllabus
          </h1>
          <p class="mt-3 text-base text-[#4B5563] leading-relaxed">
            Contribute official CBCS and NEP curriculum documents, semester structures, and prescribed syllabi for your college.
          </p>
        </div>

        <div class="bg-white p-8 rounded-2xl border border-[#D9DEE5] text-center">
          <p class="text-sm text-[#4B5563]">Loading syllabus upload wizard...</p>
        </div>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("syllabus/upload", syllabusUploadHtml);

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

  // 15B. Generate Prerendered Shell for /reset-password
  console.log("[SSG] Prerendering /reset-password portal shell...");
  const resetPasswordHtml = renderHtmlPage({
    title: "Reset Admin Password | MPC Questions",
    description: "Secure administrator password recovery portal for MPC Questions.",
    canonicalUrl: `${SITE_URL}/reset-password`,
    robots: "noindex, nofollow",
    bodyContent: `
      ${renderSiteHeader()}
      <main class="py-20 text-center max-w-md mx-auto px-4">
        <div class="h-8 w-8 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent mx-auto"></div>
        <p class="mt-4 font-mono text-xs text-[#6B7280]">Initializing password recovery portal...</p>
      </main>
      ${renderSiteFooter()}
    `,
    cssTag,
    scriptTag,
  });
  writePage("reset-password", resetPasswordHtml);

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
          <div class="grid grid-cols-2 md:grid-cols-4 gap-6 text-center font-mono">
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${rawPapers.length > 0 ? `${rawPapers.length}+` : "250+"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Question Papers Catalogued</span>
            </div>
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${rawCourses.length > 0 ? `${rawCourses.length}+` : "24+"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Academic Degree Tracks</span>
            </div>
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#081C2C]">${new Set(rawPapers.map(p => p.year).filter(Boolean)).size > 0 ? `${new Set(rawPapers.map(p => p.year).filter(Boolean)).size}+` : "8+"}</span>
              <span class="text-xs text-[#667085] mt-1 block">Examination Sessions</span>
            </div>
            <div class="p-6 rounded-2xl bg-[#F7F7F4] border border-[#E5E7EB]">
              <span class="block text-3xl font-black text-[#2563EB]">100%</span>
              <span class="text-xs text-[#667085] mt-1 block">Free &amp; Open Access</span>
            </div>
          </div>
        </div>
      </section>

      <section class="py-12 max-w-5xl mx-auto px-4 sm:px-6">
        <div class="flex items-center justify-between mb-6">
          <div>
            <h2 class="text-xl font-bold text-[#081C2C]">Popular Academic Programmes</h2>
            <p class="text-xs text-[#667085] mt-1">Explore previous-year question papers by degree and department</p>
          </div>
          <a href="/courses" class="text-xs font-mono font-bold text-[#2563EB] hover:underline">
            VIEW ALL COURSES →
          </a>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          ${(rawCourses.length > 0
            ? rawCourses.slice(0, 12)
            : [
                { name: "Bachelor of Computer Application", short_name: "BCA", slug: "bca" },
                { name: "Master of Computer Application", short_name: "MCA", slug: "mca" },
                { name: "B.Sc Computer Science", short_name: "B.Sc CS", slug: "bsc-computer-science" },
                { name: "B.Sc Physics", short_name: "B.Sc Physics", slug: "bsc-physics" },
                { name: "B.Sc Chemistry", short_name: "B.Sc Chem", slug: "bsc-chemistry" },
                { name: "B.Sc Mathematics", short_name: "B.Sc Math", slug: "bsc-mathematics" },
                { name: "B.Sc Botany", short_name: "B.Sc Botany", slug: "bsc-botany" },
                { name: "B.Sc Zoology", short_name: "B.Sc Zoology", slug: "bsc-zoology" },
                { name: "Bachelor of Commerce", short_name: "B.Com", slug: "bcom" },
                { name: "M.Sc Zoology", short_name: "M.Sc Zoology", slug: "msc-zoology" },
                { name: "M.Sc Physics", short_name: "M.Sc Physics", slug: "msc-physics" },
                { name: "M.Sc Chemistry", short_name: "M.Sc Chemistry", slug: "msc-chemistry" },
              ]
          ).map(c => `
            <a href="/courses/${c.slug}" class="p-3.5 rounded-xl border border-[#D9DEE5] bg-white hover:border-[#2563EB] hover:shadow-2xs transition-all block group">
              <span class="font-mono text-xs font-bold text-[#2563EB] block group-hover:underline">${escapeHtml(c.short_name || c.name)}</span>
              <span class="text-xs text-[#4B5563] line-clamp-1 mt-0.5">${escapeHtml(c.name)}</span>
            </a>
          `).join("")}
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
        alternateName: ["MPCQuestions", "MPC Questions Baripada", "mpcquestions.com", "mpc questions"],
        description: "Student-built academic archive of previous-year question papers and CBCS syllabi across Odisha colleges."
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
    title: "MPC Questions: Previous Year Question Papers & CBCS Syllabi",
    ogTitle: "MPC Questions: Previous Year Question Papers & CBCS Syllabi",
    description: "Download free previous year question papers & official CBCS syllabus PDFs for MPC Autonomous College, NC Autonomous College, and colleges across Odisha.",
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

  // Sync critical public files to dist (headers, redirects, IndexNow verification keys)
  const publicDir = path.join(ROOT_DIR, "public");
  if (fs.existsSync(publicDir) && fs.existsSync(DIST_DIR)) {
    const filesToSync = fs.readdirSync(publicDir);
    filesToSync.forEach(f => {
      const srcPath = path.join(publicDir, f);
      const destPath = path.join(DIST_DIR, f);
      if (fs.statSync(srcPath).isFile()) {
        fs.copyFileSync(srcPath, destPath);
      }
    });
  }

  console.log("==================================================");
  console.log(`✓ SSG Complete! Generated static HTML for:`);
  console.log(`  - Root /index.html with pre-rendered semantic layout`);
  console.log(`  - Core sections: /colleges, /questions, /courses, /about, /contact, /donate, /upload, /privacy, /terms, /docs, /search`);
  console.log(`  - ${rawColleges.length} participating colleges (/colleges/:collegeSlug)`);
  console.log(`  - Multi-college academic degrees, streams, courses, semesters, and subjects`);
  console.log(`  - ${rawCourses.length} academic courses (canonical /colleges/:collegeSlug/courses/:slug & legacy /courses/:slug redirect)`);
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
