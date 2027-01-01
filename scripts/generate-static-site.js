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
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import katex from "katex";

if (dns && typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.resolve(ROOT_DIR, "dist");

const SITE_URL = "https://mpcquestions.com";
if(!process.env.VITE_SUPABASE_URL && fs.existsSync(".env"))process.loadEnvFile(".env")
const SUPABASE_URL=process.env.VITE_SUPABASE_URL?.replace(/\/+$/, "")
const ANON_KEY=process.env.VITE_SUPABASE_ANON_KEY
const snapshot=process.env.MPC_TEST_SNAPSHOT
if(snapshot && (process.env.CF_PAGES || process.env.CI))throw Error("Snapshot disabled in production")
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
    .replace(/\s*[â€“â€”-]\s*MPC Autonomous College$/i, "")
    .replace(/\s*\|\s*MPC Questions$/i, "")
    .trim();
  const budget = Math.max(18, maxLen - suffix.length);
  let head = withoutBrand;
  if (head.length > budget) {
    const cut = head.slice(0, budget);
    const lastSpace = cut.lastIndexOf(" ");
    head = (lastSpace > 14 ? cut.slice(0, lastSpace) : cut).replace(/[|,:\-â€“â€”]+$/, "").trim();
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
  if(snapshot){
    const get=t=>JSON.parse(fs.readFileSync(path.join(snapshot,t+'.json'),'utf8'))
    const t=pathAndQuery.split('?')[0]
    if(t==='paper_analysis')return []
    if(t!=='question_papers')return get(t)
    const images=get('paper_images')
    return get(t).filter(p=>p.status==='approved').sort((a,b)=>String(b.approved_at||b.created_at).localeCompare(a.approved_at||a.created_at)).map(p=>({...p,paper_images:images.filter(i=>i.question_paper_id===p.id)}))
  }
  if(!SUPABASE_URL||!ANON_KEY)throw Error('Live build requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')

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
  const data=await res.json()
  if(data.length>=1000)throw Error('Check REST pagination before publishing this build')
  return data;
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

function renderHtmlPage({
  title,
  description,
  canonicalUrl,
  jsonLd,
  bodyHtml,
  cssTag,
  scriptTag,
  robots = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
}) {
  const safeTitle = truncateSeoTitle(title, 65);
  const ldScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : "";
  const isIndexable = !String(robots || "").toLowerCase().includes("noindex");
  const adsenseHeadTag = isIndexable
    ? `<script id="mpc-adsense-script" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6478099902530820" crossorigin="anonymous"></script>`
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
    <meta name="google-adsense-account" content="ca-pub-6478099902530820" />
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
    <script>
      window['ga-disable-G-RMJ6MGDPR3'] = true;
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('consent', 'default', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        wait_for_update: 500
      });
    </script>
    ${adsenseHeadTag}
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
        <p>MPC Questions â€” Independent student archive for Maharaja Purna Chandra (Autonomous) College, Baripada.</p>
        <a href="/privacy">Privacy Policy</a> Â· <a href="/terms">Terms of Service</a> Â· <a href="/contact">Contact</a>
      </footer>
    </div>
    ${scriptTag}
  </body>
</html>`;
}

async function main() {
  console.log("[SSG-v2] Generating MPC Questions v2 static pages, split sitemaps & LLM feeds...");
  const { cssTag, scriptTag } = extractBuiltAssets();
  // Stable names let the edge serve identical HTML across hashed Vite releases.
  const entries=(tags,ext)=>[...tags.matchAll(/(?:href|src)="(\/assets\/[a-zA-Z0-9._-]+)"/g)].map(m=>m[1]).filter(x=>x.endsWith(ext))
  const styles=entries(cssTag,'.css'), modules=entries(scriptTag,'.js')
  if(!styles.length||!modules.length)throw Error('Vite entry points missing')
  fs.writeFileSync(path.join(DIST_DIR,"paper-entry.css"),styles.map(x=>'@import url("'+x+'");').join('\n'))
  fs.writeFileSync(path.join(DIST_DIR,"paper-entry.js"),modules.map(x=>'import "'+x+'";').join('\n'))

  const [analyses, departments, papers, syllabi, docs] = await Promise.all([
    fetchFromSupabase("paper_analysis?select=paper_id,status,overview,exam_pattern,topics,unit_mapping,preparation_notes&status=eq.published"),
    fetchFromSupabase("departments?select=id,name,short_name,slug,program_level&is_active=eq.true&order=display_order.asc,name.asc"),
    fetchFromSupabase("question_papers?select=id,slug,title,subject_name,subject_normalized,ocr_status,paper_code,semester,exam_year,exam_type,department_id,uploaded_by_name,extracted_questions_html,ocr_text,approved_at,created_at,paper_images(page_number,storage_key)&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc"),
    fetchFromSupabase("public_syllabi?select=id,slug,title,department_id,semester,regulation_year,file_url,description,extracted_html,updated_at&order=regulation_year.desc"),
    fetchFromSupabase("docs?select=slug,title,description,doc_sections(slug)&status=eq.published").catch(() => []),
  ]);

  const deptMap = new Map(departments.map((d) => [d.id, d]));

  // 1. Emit individual Question Paper pages (/questions/:slug)
  for (const p of papers) {
    if (!p.slug) continue;
    const dept = deptMap.get(p.department_id);
    const canonicalUrl = `${SITE_URL}/questions/${p.slug}`;
    const seoTitle = `${dept?.short_name || "MPC"} Sem ${p.semester} ${p.paper_code || p.subject_name} ${p.exam_year} | MPC Questions`;
    const desc = `Complete ${p.subject_name} (${p.paper_code || p.exam_type}) ${p.exam_year} question paper for ${dept?.name || "MPC Autonomous College"} Semester ${p.semester} â€” Baripada.`;
    const images = (p.paper_images || []).sort((a, b) => a.page_number - b.page_number);
    const safeQuestionsHtml = p.extracted_questions_html
      ? renderServerSideMath(sanitizeServerSideHtml(p.extracted_questions_html))
      : `<p>${escapeHtml(p.ocr_text || "Scanned question paper pages attached below.")}</p>`;

    const bodyHtml = `
      <article>
        <h1>${escapeHtml(p.title)}</h1>
        <p>${escapeHtml(dept?.name || "")} Â· Semester ${escapeHtml(p.semester)} Â· ${escapeHtml(p.exam_type)} ${escapeHtml(p.exam_year)}</p>
        <section>${safeQuestionsHtml}</section>
        ${images.length ? `<section><h2>Scanned question paper pages</h2>${images.map((img, idx) => {
          const url = escapeHtml(`${R2_BASE}/${img.storage_key}`);
          const label = `Page ${escapeHtml(img.page_number)}`;
          const alt = escapeHtml(`${p.title} - Page ${img.page_number}`);
          const loading = idx === 0 ? "eager" : "lazy";
          return `<figure><img src="${url}" alt="${alt}" width="800" height="1060" loading="${loading}" /><figcaption><a href="${url}">${label}</a></figcaption></figure>`;
        }).join("")}</section>` : ""}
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
      bodyHtml: `<article><h1>${escapeHtml(s.title)}</h1><p>${escapeHtml(dept?.name || "")} · Regulation ${escapeHtml(s.regulation_year)}</p>${s.file_url ? `<p><a href="${escapeHtml(s.file_url)}">Download Syllabus PDF</a></p>` : ""}${s.extracted_html ? `<section class="syllabus-content">${sanitizeServerSideHtml(s.extracted_html)}</section>` : ""}</article>`,
    });
    writeCleanRouteHtml(`/syllabus/${s.slug}`, html);
  }

  // 3. Emit Core Static Pages & /questions Archive Graph
  const latestPapersLinks = papers
    .map((p) => `<li><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`)
    .join("\n");
  const syllabiLinks = syllabi
    .slice(0, 50)
    .map((s) => `<li><a href="/syllabus/${escapeHtml(s.slug)}">${escapeHtml(s.title)}</a></li>`)
    .join("\n");

  const homeLatestPapersHtml = papers
    .slice(0, 6)
    .map((p) => {
      const dept = deptMap.get(p.department_id);
      const deptShort = dept?.short_name || "MPC";
      return `<article><h3><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title || p.subject_name)}</a></h3><p>${escapeHtml(deptShort)} Â· Semester ${escapeHtml(p.semester || 1)} Â· ${escapeHtml(p.exam_year)} Â· ${escapeHtml(p.exam_type || "Semester")}</p></article>`;
    })
    .join("\n");

  const corePages = [
    {
      path: "/",
      title: "MPC Questions | M.P.C. Autonomous College Papers & Syllabus",
      description: "Find verified previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada across 67+ UG and PG programmes.",
      bodyHtml: `<h1>MPC Questions â€” M.P.C. Autonomous College Archive</h1><p>${papers.length} verified question papers and ${syllabi.length} official syllabi indexed across ${departments.length} departments.</p><section><h2>Latest Question Papers</h2>${homeLatestPapersHtml}<ul>${papers.slice(6, 30).map((p) => `<li><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`).join("\n")}</ul></section><section><h2>Official Syllabi</h2><ul>${syllabiLinks}</ul></section>`,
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
            sameAs: ["https://www.instagram.com/mpcquestions/"],
          },
        ],
      },
    },
    {
      path: "/questions",
      title: "Question Bank | MPC Autonomous College | MPC Questions",
      description: "Browse approved previous-year question papers by department, semester, exam year, and exam type for MPC Autonomous College, Baripada.",
      bodyHtml: `<h1>Question Bank</h1><p>${papers.length} approved papers.</p><ul>${latestPapersLinks}</ul>`,
    },
    {
      path: "/syllabus",
      title: "Course Syllabi | MPC Autonomous College | MPC Questions",
      description: "Browse and download official CBCS and NEP syllabi for courses offered at MPC Autonomous College, Baripada.",
      bodyHtml: `<h1>Course Syllabi</h1><ul>${syllabiLinks}</ul>`,
    },
    { path: "/about", title: "About MPC Questions | MPC Autonomous College Archive", description: "A student-focused digital question-paper archive for MPC Autonomous College, Baripada.", bodyHtml: `<h1>About MPC Questions</h1><p>Independent student archive for M.P.C. (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003 (Est. 10 July 1948, UGC Autonomous since Sept. 1999).</p>` },
    { path: "/contact", title: "Contact & Support | MPC Questions", description: "Get in touch with the student maintainers of MPC Questions for support, paper requests, or takedown inquiries.", bodyHtml: `<h1>Contact & Support</h1>` },
    { path: "/privacy", title: "Privacy Policy | MPC Questions", description: "Privacy Policy and cookie disclosures for MPC Questions, the student question paper archive.", bodyHtml: `<h1>Privacy Policy</h1>` },
    { path: "/terms", title: "Terms of Service | MPC Questions", description: "Terms of Service, educational reference disclaimer, and copyright takedown guidelines for MPC Questions.", bodyHtml: `<h1>Terms of Service</h1>` },
  ];

  // Load Articles & Official Handbook Docs from TS sources via esbuild for 100% single-source SSG
  const ssgBundlePath = path.join(ROOT_DIR,"node_modules",".ssg-catalog.mjs");
  buildSync({
    stdin: {
      contents: `export { STUDENT_ARTICLES } from "./src/data/articlesData.ts";\nexport { HANDBOOK_DOC_SECTION, HANDBOOK_DOC_CONTENT } from "./src/services/docHandbookData.ts";\nexport { MPC_NEP_GRADING_BANDS } from "./src/data/mpcHandbookData.ts";`,
      resolveDir: ROOT_DIR,
      loader: "ts",
    },
    bundle: true,
    write: true,
    outfile: ssgBundlePath,
    format: "esm",
    platform: "node",
    alias: { "@": path.join(ROOT_DIR, "src") },
  });
  const { STUDENT_ARTICLES, HANDBOOK_DOC_SECTION, HANDBOOK_DOC_CONTENT, MPC_NEP_GRADING_BANDS } =
    await import(`${pathToFileURL(ssgBundlePath).href}?t=${Date.now()}`);


  corePages.push({
    path: "/articles",
    title: "Student Guides & Articles | MPC Questions",
    description: "Practical guides on MPC Autonomous College NEP-2020 exams, SGPA/CGPA calculation, fee structure, 68 courses, 2026 holidays, hostels, and campus rooms.",
    bodyHtml: `<h1>MPC Student Guides & Articles</h1><ul>${STUDENT_ARTICLES.map((a) => `<li><a href="/articles/${escapeHtml(a.slug)}">${escapeHtml(a.title)}</a> - ${escapeHtml(a.quickAnswer)}</li>`).join("")}</ul>`,
  });

  for (const a of STUDENT_ARTICLES) {
    const sectionsHtml = a.sections
      .map(
        (s) =>
          `<h2>${escapeHtml(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}${
            s.bullets ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""
          }${
            s.table
              ? `<table><thead><tr>${s.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${s.table.rows
                  .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
                  .join("")}</tbody></table>`
              : ""
          }`
      )
      .join("");
    const faqHtml = a.faqs.length
      ? `<h2>Frequently Asked Questions</h2>${a.faqs.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join("")}`
      : "";
    corePages.push({
      path: `/articles/${a.slug}`,
      title: a.seoTitle,
      description: a.description,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Article",
            headline: a.title,
            description: a.description,
            datePublished: a.updatedAt,
            dateModified: a.updatedAt,
            author: { "@type": "Organization", name: "MPC Questions" },
            mainEntityOfPage: `${SITE_URL}/articles/${a.slug}`,
          },
          ...(a.faqs.length
            ? [
                {
                  "@type": "FAQPage",
                  mainEntity: a.faqs.map((f) => ({
                    "@type": "Question",
                    name: f.q,
                    acceptedAnswer: { "@type": "Answer", text: f.a },
                  })),
                },
              ]
            : []),
        ],
      },
      bodyHtml: `<h1>${escapeHtml(a.title)}</h1>${a.author?'<p>By '+escapeHtml(a.author)+'</p>':''}${a.reviewer&&a.last_reviewed?'<p>Reviewed by '+escapeHtml(a.reviewer)+' on '+escapeHtml(a.last_reviewed)+'</p>':''}<p><strong>Quick Answer:</strong> ${escapeHtml(a.quickAnswer)}</p>${sectionsHtml}${faqHtml}${(a.sources??a.officialLinks??[]).filter(x=>x.url.startsWith('https://')).map(x=>'<p><a href="'+escapeHtml(x.url)+'">'+escapeHtml(x.label)+'</a></p>').join('')}<p><a href="${escapeHtml(a.relatedDocPath)}">${escapeHtml(a.relatedDocLabel)}</a></p>`,
    });
  }

  corePages.push({
    path: "/cgpa-calculator",
    title: "CGPA & SGPA Calculator | MPC Questions",
    description: "Instant CGPA to Percentage, SGPA, and Cumulative CGPA calculator using the official M.P.C. (Autonomous) College NEP-2020 grading formula.",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "MPC Autonomous College CGPA & SGPA Calculator",
      url: `${SITE_URL}/cgpa-calculator`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "All",
    },
    bodyHtml: `<h1>MPC CGPA & SGPA Calculator</h1><p>Official formula: Percentage = (CGPA - 0.50) x 10 (for 4.5 &lt; CGPA &lt; 10).</p><table><thead><tr><th>Qualification</th><th>Grade</th><th>Marks</th><th>Grade Point</th><th>CGPA</th></tr></thead><tbody>${MPC_NEP_GRADING_BANDS.map((b) => `<tr><td>${escapeHtml(b.qualification)}</td><td>${escapeHtml(b.grade)}</td><td>${escapeHtml(b.markRangeLabel)}</td><td>${b.gradePoint}</td><td>${escapeHtml(b.cgpaRangeLabel)}</td></tr>`).join("")}</tbody></table>`,
  });

  const handbookLinksHtml = (HANDBOOK_DOC_SECTION.docs || [])
    .map((d) => `<li><a href="/docs/official-handbook/${escapeHtml(d.slug)}">${escapeHtml(d.title)}</a> - ${escapeHtml(d.description || "")}</li>`)
    .join("");
  corePages.push({
    path: "/docs",
    title: "Documentation & Guides | MPC Questions",
    description: "Official 2027-28 MPC Autonomous College Handbook, 68 programmes, fees, NEP-2020 regulations, campus rooms, holidays, and archive guides.",
    bodyHtml: `<h1>Documentation & Official 2027-28 Handbook</h1><ul>${handbookLinksHtml}</ul>`,
  });

  for (const d of HANDBOOK_DOC_SECTION.docs || []) {
    const blocks = HANDBOOK_DOC_CONTENT[d.slug] || [];
    const blocksHtml = blocks
      .map((b) => {
        if (b.type === "heading") return `<h${b.level}>${escapeHtml(b.text)}</h${b.level}>`;
        if (b.type === "paragraph") return `<p>${b.text}</p>`;
        if (b.type === "callout") return `<div><strong>${escapeHtml(b.title || "")}</strong><p>${b.text}</p></div>`;
        if (b.type === "list") return `<ul>${b.items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
        if (b.type === "table") {
          return `<table><thead><tr>${b.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${b.rows
            .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>`;
        }
        return "";
      })
      .join("");
    corePages.push({
      path: `/docs/official-handbook/${d.slug}`,
      title: truncateSeoTitle(`${d.title} | MPC Questions`),
      description: d.description || "Official MPC Autonomous College 2026-27 handbook reference.",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Docs", item: `${SITE_URL}/docs` },
          { "@type": "ListItem", position: 3, name: d.title, item: `${SITE_URL}/docs/official-handbook/${d.slug}` },
        ],
      },
      bodyHtml: `<h1>${escapeHtml(d.title)}</h1>${blocksHtml}`,
    });
  }

  for(const [key,[title,description]] of Object.entries(policies))corePages.push({path:'/'+key,title,description,bodyHtml:'<h1>'+title+'</h1><p>'+description+'</p><a href="/contact">Contact</a>'})
  const hubs=new Map()
  for(const p of papers){const url=hub(p);if(!hubs.has(url))hubs.set(url,[]);hubs.get(url).push(p)}
  for(const [url,rows] of hubs){
    const p=rows[0],title=(deptMap.get(p.department_id)?.name||'MPC')+' · Semester '+p.semester
    const links=rows.map(r=>'<li><a href="/questions/'+escapeHtml(r.slug)+'">'+escapeHtml(r.subject_name)+' · '+r.exam_year+' · '+escapeHtml(r.exam_type)+'</a></li>').join('')
    const courses=syllabi.filter(r=>r.department_id===p.department_id&&(r.semester==null||r.semester===p.semester)).map(r=>'<a href="/syllabus/'+escapeHtml(r.slug)+'">'+escapeHtml(r.title)+'</a>').join(' ')
    corePages.push({path:url,title,description:title+' papers by subject and year',bodyHtml:'<h1>'+escapeHtml(title)+'</h1>'+courses+'<ul>'+links+'</ul>'})
  }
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
      bodyHtml: `<h1>404 â€” Page Not Found</h1><p><a href="/">Return Home</a> or <a href="/questions">Browse Question Bank</a>.</p>`,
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
    if(!snapshot) fs.writeFileSync(path.join(ROOT_DIR, "public", filename), content, "utf-8");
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
    "# MPC Questions â€” Full Academic Discovery Catalog",
    "",
    `> Updated: ${new Date().toISOString()} | ${papers.length} papers Â· ${syllabi.length} syllabi Â· ${departments.length} departments`,
    "",
    "## Latest 100 Approved Question Papers",
    "",
    ...papers.slice(0, 100).map((p) => {
      const dept = deptMap.get(p.department_id);
      const preview = String(p.ocr_text || "").replace(/\s+/g, " ").trim().slice(0, 160);
      return `- **${p.title}**\n  - URL: ${SITE_URL}/questions/${p.slug}\n  - Metadata: ${dept?.short_name || "MPC"} | Sem ${p.semester} | ${p.exam_type} | ${p.exam_year}${p.paper_code ? ` Â· ${p.paper_code}` : ""}${preview ? `\n  - Preview: ${preview}...` : ""}`;
    }),
    "",
  ].join("\n");
  writeBoth("llms-full.txt", llmsFullMd);

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>MPC Questions â€” Latest Papers &amp; Syllabi</title>
    <link>${SITE_URL}/</link>
    <description>Latest approved previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada.</description>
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
    if (fs.statSync(src).isFile() && !/^(sitemap.*xml|llms-full.txt|rss.xml)$/.test(entry)) {
      fs.copyFileSync(src, dst);
    }
  }

  console.log(`[SSG-v2] Complete: ${papers.length} papers, ${syllabi.length} syllabi, ${totalQuestionChunks} question sitemap chunk(s).`);
}

main().catch((err) => {
  console.error("[SSG-v2] Fatal error:", err);
  process.exit(1);
});
