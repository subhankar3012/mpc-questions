/**
 * MPC Questions v2: Production Static Site Generator & Discovery Asset Emitter
 *
 * Runs post-build (`node scripts/generate-static-site.js`) to emit clean, crawlable
 * static HTML snapshots for M.P.C. Autonomous College, Baripada, plus:
 * - Split XML Sitemaps (`sitemap-index.xml`, `sitemap.xml`, `sitemap-static.xml`,
 *   `sitemap-syllabus.xml`, `sitemap-questions-{1..N}.xml` @ 500 URLs/chunk)
 * - LLM & RSS Feeds (`llms.txt`, `llms-full.txt`, `rss.xml`)
 * - Custom `dist/404.html` and synced `public/` verification/manifest assets
 *
 * Enforces Bing Webmaster <= 65-char <title> hygiene, single H1, WebSite +
 * EducationalOrganization square logo JSON-LD, and zero legacy multi-college URLs.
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
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || "https://wkrdiyrtylwyhuhumcik.supabase.co").replace(/\/+$/, "");
const ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg";
const R2_BASE = (process.env.VITE_R2_PUBLIC_BASE || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev").replace(/\/+$/, "");
const SITEMAP_CHUNK_SIZE = 500;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncateSeoTitle(rawTitle, maxLen = 65) {
  const clean = String(rawTitle || "").replace(/\s+/g, " ").trim();
  if (!clean) return "MPC Questions";
  if (clean.length <= maxLen) return clean;
  const suffix = " | MPC Questions";
  const withoutBrand = clean
    .replace(/\s*[–—-]\s*MPC Autonomous College$/i, "")
    .replace(/\s*\|\s*MPC Questions$/i, "")
    .trim();
  const budget = Math.max(18, maxLen - suffix.length);
  let head = withoutBrand;
  if (head.length > budget) {
    const cut = head.slice(0, budget);
    const lastSpace = cut.lastIndexOf(" ");
    head = (lastSpace > 14 ? cut.slice(0, lastSpace) : cut).replace(/[|,:\-–—]+$/, "").trim();
  }
  return `${head}${suffix}`.slice(0, maxLen);
}

function sanitizeServerSideHtml(html) {
  if (!html) return "";
  return String(html)
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[\s\S]*?<\/embed>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'href="#"')
    .replace(/src\s*=\s*["']\s*javascript:[^"']*["']/gi, "");
}

function renderServerSideMath(html) {
  if (!html) return "";
  let rendered = String(html).replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
    try {
      return katex.renderToString(formula.trim(), { displayMode: true, output: "html", strict: false, throwOnError: false });
    } catch {
      return match;
    }
  });
  rendered = rendered.replace(/\$([^\$\n\r]+?)\$/g, (match, formula) => {
    try {
      return katex.renderToString(formula.trim(), { displayMode: false, output: "html", strict: false, throwOnError: false });
    } catch {
      return match;
    }
  });
  return rendered;
}

async function fetchFromSupabase(pathAndQuery) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase fetch failed (${res.status}): ${pathAndQuery}`);
  }
  return res.json();
}

function writeCleanRouteHtml(routePath, html) {
  const clean = routePath.replace(/^\/+|\/+$/g, "");
  if (!clean) {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), html, "utf-8");
    return;
  }
  const outPath = path.join(DIST_DIR, `${clean}.html`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, "utf-8");
}

function extractBuiltAssets() {
  const indexHtmlPath = path.join(DIST_DIR, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error("dist/index.html missing. Run `vite build` first.");
  }
  const raw = fs.readFileSync(indexHtmlPath, "utf-8");
  const cssMatches = raw.match(/<link[^>]+rel="stylesheet"[^>]+href="\/assets\/[^"]+"[^>]*>/g) || [];
  const jsMatches = raw.match(/<script[^>]+type="module"[^>]+src="\/assets\/[^"]+"[^>]*><\/script>/g) || [];
  return {
    cssTag: cssMatches.join("\n    "),
    scriptTag: jsMatches.join("\n    "),
  };
}

function renderHtmlPage({ title, description, canonicalUrl, jsonLd, bodyHtml, cssTag, scriptTag, robots = "index, follow" }) {
  const safeTitle = truncateSeoTitle(title, 65);
  const ldScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${escapeHtml(safeTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="application-name" content="MPC Questions" />
    <meta name="robots" content="${escapeHtml(robots)}" />
    <meta name="theme-color" content="#081C2C" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="alternate" type="application/rss+xml" title="MPC Questions Latest Papers" href="${SITE_URL}/rss.xml" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="MPC Questions" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(safeTitle)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE_URL}/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <link rel="icon" type="image/svg+xml" href="/logo/mpc-icon.svg?v=2" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico?v=2" />
    <link rel="icon" type="image/png" sizes="512x512" href="/pwa-512x512.png?v=2" />
    <link rel="icon" type="image/png" sizes="192x192" href="/pwa-192x192.png?v=2" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png?v=2" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png?v=2" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2" />
    <link rel="stylesheet" href="/katex/katex.min.css" />
    ${cssTag}
    ${ldScript}
  </head>
  <body>
    <div id="root">
      <header>
        <nav aria-label="Primary Navigation">
          <a href="/">MPC Questions</a>
          <a href="/questions">Question Bank</a>
          <a href="/syllabus">Syllabi</a>
          <a href="/docs">Documentation</a>
          <a href="/about">About</a>
        </nav>
      </header>
      <main>${bodyHtml}</main>
      <footer>
        <p>MPC Questions — Independent student archive for Maharaja Purna Chandra (Autonomous) College, Baripada.</p>
        <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/contact">Contact</a>
      </footer>
    </div>
    ${scriptTag}
  </body>
</html>`;
}

async function main() {
  console.log("[SSG-v2] Generating MPC Questions v2 static pages, split sitemaps & LLM feeds...");
  const { cssTag, scriptTag } = extractBuiltAssets();

  const [departments, papers, syllabi, docs] = await Promise.all([
    fetchFromSupabase("departments?select=id,name,short_name,slug,program_level&is_active=eq.true&order=display_order.asc,name.asc"),
    fetchFromSupabase("question_papers?select=id,slug,title,subject_name,paper_code,semester,exam_year,exam_type,department_id,uploaded_by_name,extracted_questions_html,ocr_text,approved_at,created_at,paper_images(page_number,storage_key)&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc"),
    fetchFromSupabase("public_syllabi?select=id,slug,title,department_id,semester,regulation_year,file_url,description,updated_at&order=regulation_year.desc"),
    fetchFromSupabase("docs?select=slug,title,description,doc_sections(slug)&status=eq.published").catch(() => []),
  ]);

  const deptMap = new Map(departments.map((d) => [d.id, d]));

  // 1. Emit individual Question Paper pages (/questions/:slug)
  for (const p of papers) {
    if (!p.slug) continue;
    const dept = deptMap.get(p.department_id);
    const canonicalUrl = `${SITE_URL}/questions/${p.slug}`;
    const seoTitle = `${dept?.short_name || "MPC"} Sem ${p.semester} ${p.paper_code || p.subject_name} ${p.exam_year} | MPC Questions`;
    const desc = `Complete ${p.subject_name} (${p.paper_code || p.exam_type}) ${p.exam_year} question paper for ${dept?.name || "MPC Autonomous College"} Semester ${p.semester} — Baripada.`;
    const images = (p.paper_images || []).sort((a, b) => a.page_number - b.page_number);
    const safeQuestionsHtml = p.extracted_questions_html
      ? renderServerSideMath(sanitizeServerSideHtml(p.extracted_questions_html))
      : `<p>${escapeHtml(p.ocr_text || "Scanned question paper pages attached below.")}</p>`;

    const bodyHtml = `
      <article>
        <h1>${escapeHtml(p.title)}</h1>
        <p>${escapeHtml(dept?.name || "")} · Semester ${escapeHtml(p.semester)} · ${escapeHtml(p.exam_type)} ${escapeHtml(p.exam_year)}</p>
        <section>${safeQuestionsHtml}</section>
        <ul>${images.map((img) => `<li><a href="${escapeHtml(`${R2_BASE}/${img.storage_key}`)}">Page ${escapeHtml(img.page_number)}</a></li>`).join("")}</ul>
      </article>`;

    const html = renderHtmlPage({
      title: seoTitle,
      description: desc,
      canonicalUrl,
      bodyHtml,
      cssTag,
      scriptTag,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Article",
            headline: p.title,
            datePublished: p.approved_at || p.created_at,
            author: { "@type": "Person", name: p.uploaded_by_name || "MPC Student Contributor" },
            publisher: {
              "@type": "EducationalOrganization",
              name: "MPC Questions",
              url: `${SITE_URL}/`,
              logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-512.png`, width: 512, height: 512 },
            },
            url: canonicalUrl,
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Question Bank", item: `${SITE_URL}/questions` },
              { "@type": "ListItem", position: 3, name: p.title, item: canonicalUrl },
            ],
          },
        ],
      },
    });
    writeCleanRouteHtml(`/questions/${p.slug}`, html);
  }

  // 2. Emit individual Syllabus pages (/syllabus/:slug)
  for (const s of syllabi) {
    if (!s.slug) continue;
    const dept = deptMap.get(s.department_id);
    const canonicalUrl = `${SITE_URL}/syllabus/${s.slug}`;
    const seoTitle = `${dept?.short_name || s.title} Syllabus ${s.regulation_year} | MPC Questions`;
    const desc = s.description || `Official ${s.regulation_year} CBCS/NEP syllabus for ${dept?.name || "MPC Autonomous College"}.`;
    const html = renderHtmlPage({
      title: seoTitle,
      description: desc,
      canonicalUrl,
      cssTag,
      scriptTag,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Course",
        name: s.title,
        provider: {
          "@type": "EducationalOrganization",
          name: "MPC Questions",
          url: `${SITE_URL}/`,
          logo: `${SITE_URL}/logo-512.png`,
        },
        url: canonicalUrl,
      },
      bodyHtml: `<article><h1>${escapeHtml(s.title)}</h1><p>${escapeHtml(dept?.name || "")} · Regulation ${escapeHtml(s.regulation_year)}</p>${s.file_url ? `<a href="${escapeHtml(s.file_url)}">Download Syllabus PDF</a>` : ""}</article>`,
    });
    writeCleanRouteHtml(`/syllabus/${s.slug}`, html);
  }

  // 3. Emit Core Static Pages & /questions Archive Graph
  const latestPapersLinks = papers
    .slice(0, 100)
    .map((p) => `<li><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`)
    .join("\n");
  const syllabiLinks = syllabi
    .slice(0, 50)
    .map((s) => `<li><a href="/syllabus/${escapeHtml(s.slug)}">${escapeHtml(s.title)}</a></li>`)
    .join("\n");

  const corePages = [
    {
      path: "/",
      title: "MPC Questions | M.P.C. Autonomous College Papers & Syllabus",
      description: "Find verified previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada across 67+ UG and PG programmes.",
      bodyHtml: `<h1>MPC Questions — M.P.C. Autonomous College Archive</h1><p>${papers.length} verified question papers and ${syllabi.length} official syllabi indexed across ${departments.length} departments.</p><section><h2>Latest Question Papers</h2><ul>${papers.slice(0, 30).map((p) => `<li><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`).join("\n")}</ul></section><section><h2>Official Syllabi</h2><ul>${syllabiLinks}</ul></section>`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            url: `${SITE_URL}/`,
            name: "MPC Questions",
            alternateName: ["MPC Autonomous College Questions", "mpcquestions.com"],
            potentialAction: {
              "@type": "SearchAction",
              target: `${SITE_URL}/questions?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@type": "EducationalOrganization",
            "@id": `${SITE_URL}/#organization`,
            name: "MPC Questions",
            url: `${SITE_URL}/`,
            logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-512.png`, width: 512, height: 512 },
          },
        ],
      },
    },
    {
      path: "/questions",
      title: "Question Bank | MPC Autonomous College | MPC Questions",
      description: "Browse verified previous-year question papers by department, semester, exam year, and exam type for MPC Autonomous College, Baripada.",
      bodyHtml: `<h1>Question Bank</h1><p>${papers.length} verified papers.</p><ul>${latestPapersLinks}</ul>`,
    },
    {
      path: "/syllabus",
      title: "Course Syllabi | MPC Autonomous College | MPC Questions",
      description: "Browse and download official CBCS and NEP syllabi for courses offered at MPC Autonomous College, Baripada.",
      bodyHtml: `<h1>Course Syllabi</h1><ul>${syllabiLinks}</ul>`,
    },
    { path: "/about", title: "About MPC Questions | MPC Autonomous College Archive", description: "A student-focused digital question-paper archive for MPC Autonomous College, Baripada.", bodyHtml: `<h1>About MPC Questions</h1>` },
    { path: "/docs", title: "Documentation & Guides | MPC Questions", description: "Step-by-step documentation for searching, downloading PDFs, and contributing question papers to MPC Questions.", bodyHtml: `<h1>Documentation</h1>` },
    { path: "/contact", title: "Contact & Support | MPC Questions", description: "Get in touch with the student maintainers of MPC Questions for support, paper requests, or takedown inquiries.", bodyHtml: `<h1>Contact & Support</h1>` },
    { path: "/privacy", title: "Privacy Policy | MPC Questions", description: "Privacy Policy and cookie disclosures for MPC Questions, the student question paper archive.", bodyHtml: `<h1>Privacy Policy</h1>` },
    { path: "/terms", title: "Terms of Service | MPC Questions", description: "Terms of Service, educational reference disclaimer, and copyright takedown guidelines for MPC Questions.", bodyHtml: `<h1>Terms of Service</h1>` },
  ];

  for (const page of corePages) {
    writeCleanRouteHtml(
      page.path,
      renderHtmlPage({
        title: page.title,
        description: page.description,
        canonicalUrl: `${SITE_URL}${page.path === "/" ? "/" : page.path}`,
        jsonLd: page.jsonLd,
        bodyHtml: page.bodyHtml,
        cssTag,
        scriptTag,
      })
    );
  }

  // 404.html
  fs.writeFileSync(
    path.join(DIST_DIR, "404.html"),
    renderHtmlPage({
      title: "Page Not Found | MPC Questions",
      description: "The requested page or question paper could not be found.",
      canonicalUrl: `${SITE_URL}/404`,
      robots: "noindex, follow",
      bodyHtml: `<h1>404 — Page Not Found</h1><p><a href="/">Return Home</a> or <a href="/questions">Browse Question Bank</a>.</p>`,
      cssTag,
      scriptTag,
    }),
    "utf-8"
  );

  // 4. Emit Split Sitemaps + llms-full.txt + rss.xml
  const today = new Date().toISOString().slice(0, 10);
  const totalQuestionChunks = Math.max(1, Math.ceil(papers.length / SITEMAP_CHUNK_SIZE));

  const sitemapStaticXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${corePages.map((p) => `  <url>\n    <loc>${SITE_URL}${p.path === "/" ? "/" : p.path}</loc>\n    <changefreq>${p.path === "/" || p.path === "/questions" ? "daily" : "monthly"}</changefreq>\n  </url>`).join("\n")}
${docs.filter((d) => d.slug && d.doc_sections?.slug).map((d) => `  <url>\n    <loc>${SITE_URL}/docs/${escapeHtml(d.doc_sections.slug)}/${escapeHtml(d.slug)}</loc>\n    <changefreq>monthly</changefreq>\n  </url>`).join("\n")}
</urlset>`;

  const sitemapSyllabusXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${syllabi.filter((s) => s.slug).map((s) => `  <url>\n    <loc>${SITE_URL}/syllabus/${escapeHtml(s.slug)}</loc>\n    <lastmod>${escapeHtml((s.updated_at || today).slice(0, 10))}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`).join("\n")}
</urlset>`;

  const writeBoth = (filename, content) => {
    fs.writeFileSync(path.join(DIST_DIR, filename), content, "utf-8");
    fs.writeFileSync(path.join(ROOT_DIR, "public", filename), content, "utf-8");
  };

  writeBoth("sitemap-static.xml", sitemapStaticXml);
  writeBoth("sitemap-syllabus.xml", sitemapSyllabusXml);

  const indexEntries = [
    `${SITE_URL}/sitemap-static.xml`,
    `${SITE_URL}/sitemap-syllabus.xml`,
  ];

  for (let i = 0; i < totalQuestionChunks; i++) {
    const chunk = papers.slice(i * SITEMAP_CHUNK_SIZE, (i + 1) * SITEMAP_CHUNK_SIZE);
    const chunkXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${chunk.filter((p) => p.slug).map((p) => `  <url>\n    <loc>${SITE_URL}/questions/${escapeHtml(p.slug)}</loc>\n    <lastmod>${escapeHtml((p.approved_at || p.created_at || today).slice(0, 10))}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`).join("\n")}
</urlset>`;
    const chunkName = `sitemap-questions-${i + 1}.xml`;
    writeBoth(chunkName, chunkXml);
    indexEntries.push(`${SITE_URL}/${chunkName}`);
  }

  const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexEntries.map((loc) => `  <sitemap>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`).join("\n")}
</sitemapindex>`;

  writeBoth("sitemap-index.xml", sitemapIndexXml);
  writeBoth("sitemap.xml", sitemapIndexXml);

  const llmsFullMd = [
    "# MPC Questions — Full Academic Discovery Catalog",
    "",
    `> Updated: ${new Date().toISOString()} | ${papers.length} papers · ${syllabi.length} syllabi · ${departments.length} departments`,
    "",
    "## Latest 100 Approved Question Papers",
    "",
    ...papers.slice(0, 100).map((p) => {
      const dept = deptMap.get(p.department_id);
      const preview = String(p.ocr_text || "").replace(/\s+/g, " ").trim().slice(0, 160);
      return `- **${p.title}**\n  - URL: ${SITE_URL}/questions/${p.slug}\n  - Metadata: ${dept?.short_name || "MPC"} | Sem ${p.semester} | ${p.exam_type} | ${p.exam_year}${p.paper_code ? ` · ${p.paper_code}` : ""}${preview ? `\n  - Preview: ${preview}...` : ""}`;
    }),
    "",
  ].join("\n");
  writeBoth("llms-full.txt", llmsFullMd);

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>MPC Questions — Latest Papers &amp; Syllabi</title>
    <link>${SITE_URL}/</link>
    <description>Latest verified previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada.</description>
    <language>en-in</language>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${papers.slice(0, 50).map((p) => `    <item>\n      <title>${escapeHtml(p.title)}</title>\n      <link>${SITE_URL}/questions/${escapeHtml(p.slug)}</link>\n      <guid isPermaLink="true">${SITE_URL}/questions/${escapeHtml(p.slug)}</guid>\n      <pubDate>${new Date(p.approved_at || p.created_at || Date.now()).toUTCString()}</pubDate>\n      <description>${escapeHtml(p.subject_name)} (${escapeHtml(p.exam_type)} ${escapeHtml(p.exam_year)})</description>\n    </item>`).join("\n")}
  </channel>
</rss>`;
  writeBoth("rss.xml", rssXml);

  // Sync public static assets into dist/
  const publicDir = path.join(ROOT_DIR, "public");
  for (const entry of fs.readdirSync(publicDir)) {
    const src = path.join(publicDir, entry);
    const dst = path.join(DIST_DIR, entry);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dst);
    }
  }

  console.log(`[SSG-v2] Complete: ${papers.length} papers, ${syllabi.length} syllabi, ${totalQuestionChunks} question sitemap chunk(s).`);
}

main().catch((err) => {
  console.error("[SSG-v2] Fatal error:", err);
  process.exit(1);
});
