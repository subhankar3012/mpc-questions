import katex from "katex"
import { displayHtml, scanNote } from './ocr-display.mjs'
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export const nav='<a href="/articles">Articles</a> <a href="/cgpa-calculator">CGPA calculator</a> <a href="/docs">Handbook</a>'
export const policies={
 'editorial-policy':['Editorial policy','MPC Questions is an independent student-run archive. Students submit scans and exam details. Listing approval and transcription verification are different steps. Check the scan when using automated text. Only a reviewer can publish study notes. Use Contact to report a wrong subject, missing page or transcription error. Include the paper link and page number.'],
 'copyright':['Copyright and takedown','Rights remain with the respective owners. Use Contact to send the affected URL, identify the work, explain your ownership or authority, and provide a reply address. Our target is to acknowledge requests within five working days. We check the submission and contact the requester if more evidence is needed.']
}
export const footer=nav+' <a href="/editorial-policy">Editorial policy</a> <a href="/copyright">Copyright and takedown</a> <a href="/contact">Contact</a>'
export const guides='<section><h2>Student guides</h2><a href="/articles/nep-2020-ug-exam-pattern-marks-passing-rules">UG exam pattern and passing rules</a> · <a href="/articles/how-to-calculate-sgpa-cgpa-percentage-mpc-college">Calculate SGPA and CGPA</a></section>'
export const plain=p=>displayHtml(p).replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim()||p.ocr_text?.trim()||''
export const hub=p=>'/courses/'+encodeURIComponent(p.department_id)+'/'+Number(p.semester)
export function context(p,papers,syllabi){
 const other=papers.filter(r=>r.slug!==p.slug&&r.department_id===p.department_id&&r.semester===p.semester&&r.exam_year!==p.exam_year)
 const sort=(a,b)=>b.exam_year-a.exam_year||(a.slug<b.slug?-1:1)
 const same=other.filter(r=>r.subject_normalized&&r.subject_normalized===p.subject_normalized&&r.exam_type===p.exam_type).sort(sort)
 return {same,related:other.sort(sort).slice(0,6),links:syllabi.filter(s=>s.department_id===p.department_id&&(s.semester==null||s.semester===p.semester)).sort((a,b)=>a.slug<b.slug?-1:1)}
}
// Rebuild only passive OCR markup. Neither raw attributes nor untrusted HTML
// enter the document. Typeset text nodes, never attributes or generated markup.
const elements = new Set('section h2 h3 h4 div span p strong figure figcaption ol ul li sub sup br hr em code u b i table thead tbody tr th td svg rect text polygon path defs marker line circle g ellipse'.split(' '))
const attrs = new Set('viewBox x y x1 y1 x2 y2 cx cy r rx ry width height points d stroke stroke-width stroke-dasharray fill transform text-anchor font-size font-weight colspan rowspan start data-page'.split(' '))
function questions(p) {
 const html = displayHtml(p) || esc(p.ocr_text)
 return html.split(/(<\/?[a-zA-Z][^<>]*>)/g).map((part,index)=>{
   if(index%2===0) return part.replaceAll('<','&lt;').replace(/(\$\$?)([^$]+?)\1/g,(raw,delimiter,formula)=>{
     if(formula.length>2000) return raw
     try {
       return katex.renderToString(formula.trim().replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>'),
         {displayMode:delimiter.length===2,output:'html',strict:false,throwOnError:false,trust:false,maxSize:20,maxExpand:500})
     } catch { return raw }
   })
   const [,close,name]=part.match(/^<(\/?)([a-zA-Z0-9]+)/)
   if(!elements.has(name)) return ''
   if(close) return '</'+name+'>'
   let tag='<'+name
   for(const [,key,,value] of part.matchAll(/\s([\w-]+)\s*=\s*(["'])(.*?)\2/g)){
     if(attrs.has(key) && !/url\s*\(|\\|&/i.test(value)) tag+=' '+key+'="'+esc(value)+'"'
   }
   return tag+(part.endsWith('/>')?'/>':'>')
 }).join('')
}
export function paperPage(p,dept,images,papers,syllabi,analysis,base){
 const text=plain(p),a=analysis?.status==='published'?analysis:null
 const thin=text.length<800||!a
 const {same,related}=context(p,papers,syllabi)
 const section=(name,items)=>items.length?'<section><h2>'+esc(name)+'</h2><ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul></section>':''
 const link=(url,title)=>'<a href="'+esc(url)+'">'+esc(title)+'</a>'
 const scans=[...images].sort((a,b)=>a.page_number-b.page_number)
 const credit=p.uploaded_by_name?.trim()
 const note=scanNote(p.slug)
 const status=p.ocr_status==='admin_verified'&&text?'Admin-verified transcription':text?'Transcription not verified against the scan':'Scan only'
 const scanFigures=scans.map((i,idx)=>{const url=esc(base+'/'+i.storage_key);const label='Page '+i.page_number;const alt=esc(p.title+' - '+label);const loading=idx===0?'eager':'lazy';return '<figure><img src="'+url+'" alt="'+alt+'" width="800" height="1060" loading="'+loading+'" /><figcaption><a href="'+url+'">'+label+'</a></figcaption></figure>'}).join('')
 return '<article data-thin="'+thin+'"><h1>'+esc(p.title)+'</h1><p>'+[dept?.name,p.subject_name,p.paper_code,'Semester '+p.semester,p.exam_type,p.exam_year,scans.length+(scans.length===1?' scanned page':' scanned pages'),status].filter(Boolean).map(esc).join(' · ')+'</p>'+
 (credit?'<p>Contributed by '+esc(credit)+'</p>':'')+
 (note?'<p>'+link(note.href,note.label)+'</p>':'')+
 (scans.length?'<section><h2>Scanned question paper pages</h2>'+scanFigures+'</section>':'')+
 (text?'<section><h2>Questions</h2><div data-paper-text style="white-space:pre-wrap">'+questions(p)+'</div><!--end-paper-text--></section>':'')+
 (a?section('Study notes',[a.overview,a.exam_pattern,a.topics,a.unit_mapping,a.preparation_notes].filter(Boolean).map(esc)):'')+
 section('Previous-year comparison',same.map(r=>link('/questions/'+r.slug,r.exam_year+' · '+r.subject_name+' · '+r.exam_type)))+
 section('Other years',related.filter(r=>!same.includes(r)).map(r=>link('/questions/'+r.slug,r.title)))+
 '</article>'
}


const escapeHtml=esc
const SITE_URL="https://mpcquestions.com"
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

export function renderHtmlPage({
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
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<','\\u003c')}</script>`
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
        <nav aria-label="Primary Navigation">${nav}
          <a href="/">MPC Questions</a>
          <a href="/questions">Question Bank</a>
          <a href="/syllabus">Syllabus</a>

          <a href="/upload">Upload</a>
        </nav>
      </header>
      <main>${bodyHtml}</main>
      <footer>${footer}
        <p>MPC Questions — Students maintain this independent archive. Scans come from student submissions. Approval lists the paper; transcription checks are separate. See our editorial policy. Archive for Maharaja Purna Chandra (Autonomous) College, Baripada.</p>
        <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a>
      </footer>
    </div>
    ${scriptTag}
  </body>
</html>`;
}


export function paperDocument(p,dept,images,papers,syllabi,analysis,R2_BASE){
    const cssTag='<link rel="stylesheet" href="/paper-entry.css">'
    const scriptTag='<script type="module" src="/paper-entry.js"></script>'
    const canonicalUrl = `${SITE_URL}/questions/${p.slug}`;
    const seoTitle = `${dept?.short_name || "MPC"} Sem ${p.semester} ${p.paper_code || p.subject_name} ${p.exam_year} | MPC Questions`;
    const desc = `${p.subject_name} (${p.paper_code || p.exam_type}) ${p.exam_year} question paper for ${dept?.name || "MPC Autonomous College"} Semester ${p.semester}, Baripada.`;

    const bodyHtml=paperPage(p,dept,images,papers,syllabi,analysis,R2_BASE)
    return renderHtmlPage({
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
            author: { "@type": "Organization", name: "MPC Questions" },
            publisher: {
              "@type": "Organization",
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
}
