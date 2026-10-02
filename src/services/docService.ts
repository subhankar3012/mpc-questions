/**
 * MPC Questions — Documentation Service
 * Manages documentation sections, documents, blocks, and assets.
 */

import { supabase } from "@/lib/supabase";

export type DocStatus = "draft" | "published" | "archived";

export interface DocSection {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  sort_order: number;
  status: DocStatus;
  created_at?: string;
  updated_at?: string;
  docs?: DocSummary[];
}

export interface DocSummary {
  id: string;
  section_id: string;
  title: string;
  slug: string;
  description?: string | null;
  status: DocStatus;
  sort_order: number;
  published_at?: string | null;
  updated_at?: string;
}

export type CalloutType = "info" | "tip" | "warning" | "important";

export type DocBlock =
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; listType: "bullet" | "ordered"; items: string[] }
  | { type: "checklist"; items: { text: string; checked: boolean }[] }
  | { type: "quote"; text: string; author?: string }
  | { type: "callout"; calloutType: CalloutType; title?: string; text: string }
  | { type: "image"; url: string; caption?: string; alt?: string; storageKey?: string }
  | { type: "divider" }
  | {
      type: "related";
      items: { title: string; description: string; path: string }[];
    };

export interface Doc {
  id: string;
  section_id: string;
  title: string;
  slug: string;
  description?: string | null;
  content: DocBlock[];
  status: DocStatus;
  sort_order: number;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
  section?: DocSection;
}

const WORKER_URL =
  (import.meta as any).env?.VITE_R2_WORKER_URL ||
  "https://mpc-r2-upload.subhankardas1534.workers.dev";

const UPLOAD_TOKEN =
  (import.meta as any).env?.VITE_R2_UPLOAD_TOKEN || "mpc-upload-2025-secure-token";

/**
 * Client-side WebP image optimization for documentation assets.
 */
export async function convertDocImageToWebP(file: File, maxDimension = 1400): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return reject(new Error("Canvas context initialization failed."));
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("WebP conversion failed."));
          },
          "image/webp",
          0.85
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads documentation illustration/image to Cloudflare R2 under docs/{docId}/
 */
export async function uploadDocImageToR2(
  docId: string,
  file: File
): Promise<{ publicUrl: string; storageKey: string }> {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, "");
  const webpBlob = await convertDocImageToWebP(file);
  const timestamp = Date.now();
  const storageKey = `docs/${safeId}/image-${timestamp}.webp`;

  const response = await fetch(`${WORKER_URL}/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "image/webp",
      "X-Paper-Id": safeId,
      "X-Storage-Key": storageKey,
      "X-Upload-Token": UPLOAD_TOKEN,
    },
    body: webpBlob,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Docs image upload failed (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  return {
    publicUrl: result.publicUrl,
    storageKey: result.storageKey || storageKey,
  };
}

// ==========================================
// PUBLIC QUERIES
// ==========================================

/**
 * Public Query: Fetches all published sections and published docs for directory & navigation.
 */
export async function getPublicDocSectionsWithDocs(): Promise<DocSection[]> {
  const { data: sections, error: secErr } = await supabase
    .from("doc_sections")
    .select("id, title, slug, description, sort_order, status")
    .eq("status", "published")
    .order("sort_order", { ascending: true });

  if (secErr || !sections) {
    console.warn("[DocService] getPublicDocSectionsWithDocs error:", secErr);
    return [];
  }

  const { data: docs, error: docErr } = await supabase
    .from("docs")
    .select("id, section_id, title, slug, description, status, sort_order, published_at, updated_at")
    .eq("status", "published")
    .order("sort_order", { ascending: true });

  if (docErr || !docs) {
    console.warn("[DocService] getPublicDocs error:", docErr);
    return sections.map((s) => ({ ...s, docs: [] }));
  }

  const docsBySection: Record<string, DocSummary[]> = {};
  for (const d of docs) {
    if (!docsBySection[d.section_id]) docsBySection[d.section_id] = [];
    docsBySection[d.section_id].push(d as DocSummary);
  }

  return sections.map((s) => ({
    ...s,
    docs: docsBySection[s.id] || [],
  }));
}

// ==========================================
// LEGACY REDIRECTS & ENHANCEMENTS
// ==========================================

export const DOC_SLUG_REDIRECTS: Record<string, { sectionSlug: string; docSlug: string }> = {
  "contributing/verification-process": {
    sectionSlug: "contributing",
    docSlug: "contributing-to-mpc-questions",
  },
  "academic-structure/paper-codes-and-nomenclature": {
    sectionSlug: "academic-structure",
    docSlug: "courses",
  },
};

export const DOC_CONTENT_ENHANCEMENTS: Record<string, DocBlock[]> = {
  "how-to-upload-a-question-paper": [
    {
      type: "paragraph",
      text: "If you just wrapped up a semester exam or have a folder of past question papers stored on your phone, you can make a huge impact on your college community. Uploading takes less than 60 seconds and requires no account registration.",
    },
    {
      type: "heading",
      level: 2,
      id: "steps",
      text: "Step-by-Step Upload Walkthrough",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>1. Open the Uploader:</b> Go to the <a href=\"/upload\">Upload Question Paper portal at /upload</a>.",
        "<b>2. Choose Your Degree:</b> Select your course from the dropdown (e.g., <i>MCA</i>, <i>BCA</i>, <i>B.Sc Computer Science</i>). See all options on the <a href=\"/courses\">Courses directory</a>.",
        "<b>3. Select Semester:</b> Choose the semester when this exam was held (Semester 1 through Semester 6).",
        "<b>4. Select or Type Paper Name:</b> Pick the subject from the registered list. If it's a newly introduced elective or special paper, choose <i>'Other / Add New Subject'</i> and type the title.",
        "<b>5. Specify Exam Year & Type:</b> Enter the year printed on the question booklet (e.g., <i>2024</i>) and choose whether it was <i>Regular</i>, <i>Back</i>, or <i>Mid Sem</i>.",
        "<b>6. Add Paper Code (Optional):</b> If visible on the top corner of the paper (e.g., <code>CS-204</code>), enter it to help students find it faster.",
        "<b>7. Attach Clear Photos:</b> Select all pages in sequential order (Page 1, Page 2, Page 3...). You can upload directly from your phone camera or gallery.",
        "<b>8. Tap Submit:</b> Hit <b>Submit Question Paper</b>. That's it!",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Client-Side Compression",
      text: "You don't need to resize or compress your images before uploading. Our uploader automatically optimizes your photos to lightweight WebP format right in your browser before transmitting them to Cloudflare R2.",
    },
    {
      type: "heading",
      level: 2,
      id: "after-submission",
      text: "What Happens After Submission?",
    },
    {
      type: "paragraph",
      text: "Your submission enters our verification queue. A volunteer moderator checks that the images are legible and properly ordered. Once approved (usually within 12-24 hours), the paper appears on the live <a href=\"/questions\">Question Bank</a> for everyone to access. Read our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "maintenance-policy",
      text: "Maintenance Mode & Upload Availability",
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Scheduled Maintenance Policy",
      text: "During periodic system maintenance or database updates, a prominent alert banner is displayed at the top of the website and submissions on the Upload portal are temporarily paused. This ensures zero data loss during infrastructure upgrades. Browsing, searching, and downloading existing archived papers remains fully functional at all times.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/uploading-papers/upload-guidelines",
          title: "Upload Guidelines",
          description: "Rules and criteria for accepted question papers.",
        },
        {
          path: "/docs/uploading-papers/image-requirements",
          title: "Image Requirements",
          description: "How to photograph papers clearly using any smartphone camera.",
        },
        {
          path: "/docs/contributing/contributing-to-mpc-questions",
          title: "Contributing Guide",
          description: "How students and alumni can support and expand the archive.",
        },
      ],
    },
  ],
  "how-mpc-questions-works": [
    {
      type: "paragraph",
      text: "We designed MPC Questions with one overarching priority: <b>lightning speed</b>. When a student is sitting in the library, traveling on a bus, or revising at 2:00 AM before a morning exam, they need instantaneous access without lag, paywalls, or endless redirects.",
    },
    {
      type: "heading",
      level: 2,
      id: "lifecycle",
      text: "The 4-Step Life Cycle of Every Paper",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>1. Student Submission:</b> A student captures photos of their physical examination booklet and visits our <a href=\"/upload\">Upload Question Paper portal</a>. They select their department from the <a href=\"/courses\">Courses directory</a>, pick their semester, enter the subject name, year, and upload the pages.",
        "<b>2. Client-Side WebP Compression:</b> Before any image leaves your smartphone or laptop, our browser engine automatically compresses it into modern WebP format at 85% quality with a maximum dimension of 1400px. This reduces a heavy 8 MB camera photo down to ~200 KB without sacrificing text sharpness, saving your mobile data.",
        "<b>3. Moderation & Verification:</b> Submissions enter a private verification queue where student moderators confirm that the pages are clear, properly ordered, free of private student data, and categorized under the right subject code. Learn more in our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>.",
        "<b>4. Global Delivery:</b> Once approved, the paper is assigned a standardized title and published immediately to the live <a href=\"/questions\">Question Bank</a>, searchable by code, subject name, or year via the <a href=\"/search\">Search engine</a>.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "notices-and-circulars",
      text: "Official Examination Notices Board",
    },
    {
      type: "paragraph",
      text: "Beyond question papers, students can stay up-to-date with official exam notifications, form fill-up dates, schedule revisions, and college circulars on our dedicated <a href=\"/notices\">Examination Notices Board</a> at <code>/notices</code>. Notices are organized with urgency badges (Urgent, Exam, General, Syllabus) and provide direct links to official documents and schedules.",
    },
    {
      type: "heading",
      level: 2,
      id: "permanent-urls",
      text: "Permanent Crawlable URLs & Search Indexing",
    },
    {
      type: "paragraph",
      text: "Every archived paper and academic category has a permanent, human-readable URL. Search engines and AI research tools index these pages directly, allowing students to discover papers via Google or Bing without navigating deep menus:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Paper Permanent URL:</b> <code>/questions/:id</code> (direct, shareable link to any specific paper)",
        "<b>Course Index:</b> <code>/courses/:slug</code> (complete curriculum archive for a specific degree)",
        "<b>Subject Archive:</b> <code>/subjects/:slug</code> (all years and exam types for a single subject)",
        "<b>Year Archive:</b> <code>/years/:year</code> (chronological index for past examination sessions)",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "navigating-archive",
      text: "Navigating the Archive Efficiently",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Direct Search (Ctrl + K):</b> Press <code>Ctrl + K</code> (or <code>Cmd + K</code> on Mac) or open the <a href=\"/search\">Search Portal</a> to immediately search by subject title, paper code, or degree acronym.",
        "<b>Department Browsing:</b> If you want to see all registered subjects semester-by-semester, visit the <a href=\"/courses\">Courses page</a> and select your honors or degree programme (e.g., MCA, BCA, B.Sc Computer Science).",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Offline Study & ZIP Downloads",
      text: "When you find your paper in the <a href=\"/questions\">Question Bank</a>, tap <b>Download ZIP</b> to save all pages packaged in a single zip archive on your phone or laptop. Check our <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads Guide</a> for details.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/finding-question-papers/searching-question-papers",
          title: "Searching Question Papers",
          description: "Learn how to use keywords, paper codes, and filters to find papers in seconds.",
        },
        {
          path: "/docs/finding-question-papers/understanding-question-paper-details",
          title: "Understanding Question Paper Details",
          description: "Breakdown of paper metadata, page viewers, and controls.",
        },
        {
          path: "/notices",
          title: "Examination Notices Board",
          description: "Browse official exam notifications, form fill-up deadlines, and college circulars.",
        },
      ],
    },
  ],
  "understanding-question-paper-details": [
    {
      type: "paragraph",
      text: "Every question paper in the <a href=\"/questions\">Question Bank</a> includes high-resolution page scans alongside structured academic metadata. Understanding this metadata ensures you are preparing for the right syllabus and exam format.",
    },
    {
      type: "heading",
      level: 2,
      id: "title-format",
      text: "Standardized Title Format",
    },
    {
      type: "paragraph",
      text: "To avoid messy metadata dumps (like <i>'MCA-DBMS-Sem2-2024-Regular-final.pdf'</i>), our system automatically standardizes every paper title to a clean, human format:",
    },
    {
      type: "quote",
      text: "{Course} {ordinal} Semester {Paper Name}",
      author: "MPC Questions Title Standard",
    },
    {
      type: "paragraph",
      text: "Examples of standardized titles you will see across the website:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<code>MCA 2nd Semester Database Management Systems</code>",
        "<code>BCA 1st Semester Programming in C</code>",
        "<code>B.Sc Computer Science 3rd Semester Operating Systems</code>",
        "<code>B.Com 4th Semester Corporate Accounting</code>",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "attributes",
      text: "Metadata Attributes Explained",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Course:</b> The academic degree programme (e.g. MCA, BCA). Explore all on the <a href=\"/courses\">Courses page</a>.",
        "<b>Semester:</b> The academic semester term (1st through 6th).",
        "<b>Paper Name:</b> The full subject title as defined in the official MPC Autonomous College syllabus.",
        "<b>Paper Code:</b> The syllabus classification code printed on the question booklet (e.g., <code>CS-204</code>, <code>CC-IV</code>). Learn more in <a href=\"/docs/academic-structure/courses\">Courses & Streams Guide</a>.",
        "<b>Exam Year:</b> The calendar year when the exam was held (e.g., 2024).",
        "<b>Exam Type:</b> Indicates whether the sitting was <i>Regular</i>, <i>Back / Improvement</i>, or <i>Mid Sem</i>. See <a href=\"/docs/academic-structure/exam-types\">Exam Types Guide</a>.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "viewer-features",
      text: "Interactive Viewer Controls & Shortcuts",
    },
    {
      type: "paragraph",
      text: "The built-in paper reader is optimized for desktop and mobile reading with advanced inspection controls:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Thumbnail Page Strip:</b> Click thumbnails in the bottom strip to jump instantly between pages without scrolling.",
        "<b>Zoom & Pan:</b> Use the zoom buttons or mouse wheel / pinch gestures to inspect fine mathematical notation, circuit diagrams, and compact typography.",
        "<b>Fullscreen Mode (Hotkey 'F'):</b> Press <code>F</code> on your keyboard or tap the Fullscreen icon for an immersive, distraction-free reading experience.",
        "<b>Keyboard Navigation:</b> Press Left Arrow (<code>←</code>) and Right Arrow (<code>→</code>) to flip between pages without moving your mouse.",
        "<b>One-Click ZIP Download:</b> Download the entire paper package packaged as a single ZIP archive. Read the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a>.",
        "<b>Permanent Shareable URL:</b> Copy the permanent URL (e.g., <code>/questions/90a1c3e6-c0d1-41f9-a878-7f35addf8db3</code>) to share directly with classmates on WhatsApp or study groups.",
      ],
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/downloading-papers/downloading-question-papers",
          title: "Downloading Question Papers",
          description: "How to save individual pages or full bundles for offline study.",
        },
        {
          path: "/docs/academic-structure/exam-types",
          title: "Exam Types Guide",
          description: "Differences between Regular, Back, and Mid-Sem examinations.",
        },
        {
          path: "/docs/academic-structure/courses",
          title: "Courses and Streams",
          description: "Explore academic programs and syllabi at MPC Autonomous College.",
        },
      ],
    },
  ],
  faq: [
    {
      type: "paragraph",
      text: "Have questions about how to use MPC Questions? Here are direct, straightforward answers to common questions from students.",
    },
    {
      type: "heading",
      level: 2,
      id: "general",
      text: "General Questions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Is MPC Questions free to use?</b><br/>Yes, 100% free! There are no paid tiers, subscriptions, or paywalls. All papers in the <a href=\"/questions\">Question Bank</a> are open to all students.",
        "<b>Do I need an account to browse or download papers?</b><br/>No account is required. You can search, view, and download papers immediately without logging in.",
        "<b>Can I use this site on my smartphone?</b><br/>Yes! The entire website is responsive and optimized for mobile devices, including touch zoom in the paper viewer.",
        "<b>Why is a specific question paper missing?</b><br/>If a paper isn't appearing on the <a href=\"/search\">Search portal</a> or in your <a href=\"/courses\">Course directory</a>, it means nobody has uploaded it yet! You can help your classmates by uploading your copy on the <a href=\"/upload\">Upload page</a>.",
        "<b>How do I download an entire paper at once?</b><br/>Open any question paper in the viewer and tap the <b>Download ZIP</b> button. See the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a> for details.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "features-and-notices",
      text: "Features, Notices & Navigation",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Where can I find official examination circulars and notifications?</b><br/>Check the <a href=\"/notices\">Examination Notices Board</a> at <code>/notices</code> for college announcements, schedule revisions, and form fill-up updates.",
        "<b>Does the paper viewer have keyboard shortcuts?</b><br/>Yes! Press <code>F</code> for Fullscreen, Left/Right arrow keys (<code>←</code> / <code>→</code>) to switch pages, and <code>Esc</code> to exit fullscreen.",
        "<b>What happens during Scheduled Maintenance?</b><br/>If the site is undergoing maintenance, a prominent alert banner is displayed. You can continue reading and downloading past papers normally, while student uploads are temporarily paused to protect data integrity.",
        "<b>Can I share a direct link to a paper with my classmates?</b><br/>Yes! Every paper has a permanent URL in the format <code>/questions/:id</code> that works on both mobile and desktop.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "support",
      text: "Contact & Feedback",
    },
    {
      type: "paragraph",
      text: "If your question wasn't answered here, please visit our <a href=\"/contact\">Contact Page</a> to send a message directly to our team.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/getting-started/about-mpc-questions",
          title: "About MPC Questions",
          description: "Learn about the mission and history of the project.",
        },
        {
          path: "/docs/getting-started/how-mpc-questions-works",
          title: "How MPC Questions Works",
          description: "Understand the architecture, verification, and features.",
        },
        {
          path: "/docs/help-and-community/contact",
          title: "Contact and Support",
          description: "How to get in touch with our team.",
        },
      ],
    },
  ],
};

/**
 * Public Query: Fetches a single published document by section slug and doc slug,
 * including its parent section, and adjacent previous/next documents.
 */
export async function getPublicDocBySlug(
  sectionSlug: string,
  docSlug: string
): Promise<{
  doc: Doc | null;
  section: DocSection | null;
  prevDoc: DocSummary | null;
  nextDoc: DocSummary | null;
  allSections: DocSection[];
}> {
  // Apply legacy and alternate slug redirects
  const redirectKey = `${sectionSlug}/${docSlug}`;
  if (DOC_SLUG_REDIRECTS[redirectKey]) {
    const target = DOC_SLUG_REDIRECTS[redirectKey];
    sectionSlug = target.sectionSlug;
    docSlug = target.docSlug;
  }

  const allSections = await getPublicDocSectionsWithDocs();
  const currentSection = allSections.find((s) => s.slug === sectionSlug) || null;

  if (!currentSection) {
    return { doc: null, section: null, prevDoc: null, nextDoc: null, allSections };
  }

  const { data: docData, error } = await supabase
    .from("docs")
    .select("*")
    .eq("section_id", currentSection.id)
    .eq("slug", docSlug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !docData) {
    return { doc: null, section: currentSection, prevDoc: null, nextDoc: null, allSections };
  }

  // Calculate global previous and next documents based on section and doc order
  const flattenedDocs: { doc: DocSummary; sectionSlug: string }[] = [];
  for (const s of allSections) {
    if (s.docs && s.docs.length > 0) {
      for (const d of s.docs) {
        flattenedDocs.push({ doc: d, sectionSlug: s.slug });
      }
    }
  }

  const currentIndex = flattenedDocs.findIndex(
    (item) => item.sectionSlug === sectionSlug && item.doc.slug === docSlug
  );

  const prevDoc = currentIndex > 0 ? flattenedDocs[currentIndex - 1].doc : null;
  const nextDoc =
    currentIndex >= 0 && currentIndex < flattenedDocs.length - 1
      ? flattenedDocs[currentIndex + 1].doc
      : null;

  // Use enhanced content if available for up-to-date guidance and link accuracy
  const activeContent =
    DOC_CONTENT_ENHANCEMENTS[docData.slug] ||
    (Array.isArray(docData.content) ? docData.content : []);

  return {
    doc: {
      ...docData,
      content: activeContent,
      section: currentSection,
    } as Doc,
    section: currentSection,
    prevDoc,
    nextDoc,
    allSections,
  };
}

/**
 * Public Query: Searches published docs by title, description, or content text.
 */
export async function searchPublicDocs(query: string): Promise<
  {
    doc: DocSummary;
    section: DocSection;
    snippet: string;
  }[]
> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const allSections = await getPublicDocSectionsWithDocs();
  const docMap: Record<string, DocSection> = {};
  for (const s of allSections) {
    if (s.docs) {
      for (const d of s.docs) {
        docMap[d.id] = s;
      }
    }
  }

  const { data: docs, error } = await supabase
    .from("docs")
    .select("id, section_id, title, slug, description, content, status, sort_order")
    .eq("status", "published");

  if (error || !docs) return [];

  const results: { doc: DocSummary; section: DocSection; snippet: string }[] = [];

  for (const d of docs) {
    const section = docMap[d.id];
    if (!section) continue;

    const titleMatch = d.title.toLowerCase().includes(trimmed);
    const descMatch = (d.description || "").toLowerCase().includes(trimmed);

    let contentMatch = false;
    let snippet = d.description || "";

    const activeContent =
      DOC_CONTENT_ENHANCEMENTS[d.slug] || (Array.isArray(d.content) ? d.content : []);

    if (Array.isArray(activeContent)) {
      for (const block of activeContent) {
        let blockText = "";
        if (block.type === "paragraph" || block.type === "heading" || block.type === "quote") {
          blockText = block.text || "";
        } else if (block.type === "callout") {
          blockText = `${block.title || ""} ${block.text || ""}`;
        } else if (block.type === "list" && Array.isArray(block.items)) {
          blockText = block.items.join(" ");
        }

        const cleanText = blockText.replace(/<[^>]*>?/gm, "");
        if (cleanText.toLowerCase().includes(trimmed)) {
          contentMatch = true;
          // Extract snippet around match
          const idx = cleanText.toLowerCase().indexOf(trimmed);
          const start = Math.max(0, idx - 40);
          const end = Math.min(cleanText.length, idx + trimmed.length + 60);
          snippet = `...${cleanText.substring(start, end)}...`;
          break;
        }
      }
    }

    if (titleMatch || descMatch || contentMatch) {
      results.push({
        doc: {
          id: d.id,
          section_id: d.section_id,
          title: d.title,
          slug: d.slug,
          description: d.description,
          status: d.status,
          sort_order: d.sort_order,
        },
        section,
        snippet,
      });
    }
  }

  return results;
}

// ==========================================
// ADMIN MUTATIONS & QUERIES
// ==========================================

/**
 * Admin: Get all sections (including draft and archived) with their documents.
 */
export async function getAllAdminDocSections(): Promise<DocSection[]> {
  const { data: sections, error: secErr } = await supabase
    .from("doc_sections")
    .select("*")
    .order("sort_order", { ascending: true });

  if (secErr || !sections) {
    throw new Error(secErr?.message || "Failed to load sections.");
  }

  const { data: docs, error: docErr } = await supabase
    .from("docs")
    .select("id, section_id, title, slug, description, status, sort_order, published_at, updated_at")
    .order("sort_order", { ascending: true });

  if (docErr || !docs) {
    throw new Error(docErr?.message || "Failed to load docs.");
  }

  const docsBySection: Record<string, DocSummary[]> = {};
  for (const d of docs) {
    if (!docsBySection[d.section_id]) docsBySection[d.section_id] = [];
    docsBySection[d.section_id].push(d as DocSummary);
  }

  return sections.map((s) => ({
    ...s,
    docs: docsBySection[s.id] || [],
  }));
}

/**
 * Admin: Create section.
 */
export async function createDocSection(data: {
  title: string;
  slug: string;
  description?: string;
  sort_order?: number;
  status?: DocStatus;
}): Promise<DocSection> {
  const { data: newSec, error } = await supabase
    .from("doc_sections")
    .insert([
      {
        title: data.title.trim(),
        slug: data.slug.trim().toLowerCase(),
        description: data.description?.trim() || null,
        sort_order: data.sort_order ?? 0,
        status: data.status || "published",
      },
    ])
    .select("*")
    .single();

  if (error || !newSec) {
    throw new Error(error?.message || "Failed to create section.");
  }

  return newSec as DocSection;
}

/**
 * Admin: Update section.
 */
export async function updateDocSection(
  sectionId: string,
  patch: Partial<Omit<DocSection, "id" | "created_at">>
): Promise<DocSection> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.slug !== undefined) payload.slug = patch.slug.trim().toLowerCase();
  if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
  if (patch.sort_order !== undefined) payload.sort_order = patch.sort_order;
  if (patch.status !== undefined) payload.status = patch.status;

  const { data: updated, error } = await supabase
    .from("doc_sections")
    .update(payload)
    .eq("id", sectionId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update section.");
  }

  return updated as DocSection;
}

/**
 * Admin: Delete section (cascades to docs).
 */
export async function deleteDocSection(sectionId: string): Promise<void> {
  const { error } = await supabase.from("doc_sections").delete().eq("id", sectionId);
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Admin: Reorder sections.
 */
export async function reorderDocSections(sectionIds: string[]): Promise<void> {
  for (let i = 0; i < sectionIds.length; i++) {
    await supabase
      .from("doc_sections")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", sectionIds[i]);
  }
}

/**
 * Admin: Get doc by ID (includes content and section).
 */
export async function getAdminDocById(docId: string): Promise<Doc> {
  const { data, error } = await supabase
    .from("docs")
    .select("*, section:doc_sections(*)")
    .eq("id", docId)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Document not found.");
  }

  return {
    ...data,
    content: Array.isArray(data.content) ? data.content : [],
  } as Doc;
}

/**
 * Admin: Create document.
 */
export async function createDoc(data: {
  section_id: string;
  title: string;
  slug: string;
  description?: string;
  content: DocBlock[];
  status?: DocStatus;
  sort_order?: number;
  seo_title?: string;
  seo_description?: string;
  og_image_url?: string;
}): Promise<Doc> {
  const { data: user } = await supabase.auth.getUser();

  const payload: Record<string, any> = {
    section_id: data.section_id,
    title: data.title.trim(),
    slug: data.slug.trim().toLowerCase(),
    description: data.description?.trim() || null,
    content: data.content,
    status: data.status || "published",
    sort_order: data.sort_order ?? 0,
    seo_title: data.seo_title?.trim() || `${data.title.trim()} — MPC Questions Docs`,
    seo_description: data.seo_description?.trim() || data.description?.trim() || null,
    og_image_url: data.og_image_url?.trim() || null,
    created_by: user.user?.id || null,
    published_at: data.status === "published" ? new Date().toISOString() : null,
  };

  const { data: created, error } = await supabase
    .from("docs")
    .insert([payload])
    .select("*, section:doc_sections(*)")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Failed to create document.");
  }

  return created as Doc;
}

/**
 * Admin: Update document.
 */
export async function updateDoc(
  docId: string,
  patch: Partial<Omit<Doc, "id" | "created_at">>
): Promise<Doc> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.section_id !== undefined) payload.section_id = patch.section_id;
  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.slug !== undefined) payload.slug = patch.slug.trim().toLowerCase();
  if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
  if (patch.content !== undefined) payload.content = patch.content;
  if (patch.sort_order !== undefined) payload.sort_order = patch.sort_order;
  if (patch.seo_title !== undefined) payload.seo_title = patch.seo_title?.trim() || null;
  if (patch.seo_description !== undefined) payload.seo_description = patch.seo_description?.trim() || null;
  if (patch.og_image_url !== undefined) payload.og_image_url = patch.og_image_url?.trim() || null;

  if (patch.status !== undefined) {
    payload.status = patch.status;
    if (patch.status === "published") {
      payload.published_at = new Date().toISOString();
    }
  }

  const { data: updated, error } = await supabase
    .from("docs")
    .update(payload)
    .eq("id", docId)
    .select("*, section:doc_sections(*)")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update document.");
  }

  return updated as Doc;
}

/**
 * Admin: Delete document.
 */
export async function deleteDoc(docId: string): Promise<void> {
  const { error } = await supabase.from("docs").delete().eq("id", docId);
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Admin: Reorder docs within a section.
 */
export async function reorderDocsInSection(sectionId: string, docIds: string[]): Promise<void> {
  for (let i = 0; i < docIds.length; i++) {
    await supabase
      .from("docs")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", docIds[i])
      .eq("section_id", sectionId);
  }
}

/**
 * Admin: Move document to another section.
 */
export async function moveDocToSection(
  docId: string,
  targetSectionId: string,
  newSortOrder = 0
): Promise<void> {
  const { error } = await supabase
    .from("docs")
    .update({
      section_id: targetSectionId,
      sort_order: newSortOrder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", docId);

  if (error) {
    throw new Error(error.message);
  }
}
