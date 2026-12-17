import type { DocBlock, DocSection } from "./docService";
import {
  HANDBOOK_DOC_CONTENT,
  HANDBOOK_DOC_SECTION,
  HANDBOOK_SLUG_REDIRECTS,
} from "./docHandbookData";

export const DOC_SLUG_REDIRECTS: Record<string, { sectionSlug: string; docSlug: string }> = {
  "getting-started": {
    sectionSlug: "getting-started",
    docSlug: "about-mpc-questions",
  },
  "how-to-search": {
    sectionSlug: "finding-question-papers",
    docSlug: "searching-question-papers",
  },
  "question-papers": {
    sectionSlug: "finding-question-papers",
    docSlug: "understanding-question-paper-details",
  },
  "upload": {
    sectionSlug: "uploading-papers",
    docSlug: "how-to-upload-a-question-paper",
  },
  "uploading-papers": {
    sectionSlug: "uploading-papers",
    docSlug: "how-to-upload-a-question-paper",
  },
  "downloads": {
    sectionSlug: "downloading-papers",
    docSlug: "downloading-question-papers",
  },
  "downloading-papers": {
    sectionSlug: "downloading-papers",
    docSlug: "downloading-question-papers",
  },
  "downloading-papers/pdf-downloads": {
    sectionSlug: "downloading-papers",
    docSlug: "zip-downloads",
  },
  "pdf-downloads": {
    sectionSlug: "downloading-papers",
    docSlug: "zip-downloads",
  },
  "colleges-courses": {
    sectionSlug: "finding-question-papers",
    docSlug: "browsing-courses",
  },
  "finding-question-papers": {
    sectionSlug: "finding-question-papers",
    docSlug: "searching-question-papers",
  },
  "contributing": {
    sectionSlug: "contributing",
    docSlug: "contributing-to-mpc-questions",
  },
  "privacy-security": {
    sectionSlug: "help-and-community",
    docSlug: "privacy-and-safety",
  },
  "academic-structure": {
    sectionSlug: "academic-structure",
    docSlug: "courses",
  },
  "help-and-community": {
    sectionSlug: "help-and-community",
    docSlug: "faq",
  },
  "faq": {
    sectionSlug: "help-and-community",
    docSlug: "faq",
  },
  "syllabus": {
    sectionSlug: "academic-structure",
    docSlug: "cbcs-syllabus-guide",
  },
  "syllabi": {
    sectionSlug: "academic-structure",
    docSlug: "cbcs-syllabus-guide",
  },
  "upload-syllabus": {
    sectionSlug: "uploading-papers",
    docSlug: "how-to-upload-syllabus",
  },
  "syllabus-upload": {
    sectionSlug: "uploading-papers",
    docSlug: "how-to-upload-syllabus",
  },
  "finding-syllabi": {
    sectionSlug: "finding-question-papers",
    docSlug: "finding-and-browsing-syllabi",
  },
  // Legacy multi-college links gracefully redirect to MPC Autonomous College guides
  "colleges": {
    sectionSlug: "getting-started",
    docSlug: "about-mpc-questions",
  },
  "why-multiple-colleges": {
    sectionSlug: "getting-started",
    docSlug: "about-mpc-questions",
  },
  "mpc-autonomous-college": {
    sectionSlug: "academic-structure",
    docSlug: "courses",
  },
  "colleges/mpc": {
    sectionSlug: "academic-structure",
    docSlug: "courses",
  },
  "ncac": {
    sectionSlug: "getting-started",
    docSlug: "about-mpc-questions",
  },
  "nc-autonomous-college": {
    sectionSlug: "getting-started",
    docSlug: "about-mpc-questions",
  },
  "add-your-college": {
    sectionSlug: "help-and-community",
    docSlug: "contact",
  },
  "contributing/verification-process": {
    sectionSlug: "contributing",
    docSlug: "contributing-to-mpc-questions",
  },
  "academic-structure/paper-codes-and-nomenclature": {
    sectionSlug: "academic-structure",
    docSlug: "exam-types",
  },
  ...HANDBOOK_SLUG_REDIRECTS,
};

export const STATIC_DOC_SECTIONS: DocSection[] = [
  HANDBOOK_DOC_SECTION,
  {
    id: "10000000-0000-0000-0000-000000000001",
    title: "Getting Started",
    slug: "getting-started",
    sort_order: 1,
    status: "published",
    description: "Essential guides to understanding and using the MPC Autonomous College archive.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000001",
        section_id: "10000000-0000-0000-0000-000000000001",
        title: "About MPC Questions",
        slug: "about-mpc-questions",
        description:
          "The student-built archive exclusively serving Maharaja Purna Chandra (Autonomous) College, Baripada.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000002",
        section_id: "10000000-0000-0000-0000-000000000001",
        title: "How MPC Questions Works",
        slug: "how-mpc-questions-works",
        description:
          "How scans are WebP-optimized, AI-decoded against official syllabi, deduplicated, and delivered.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000002",
    title: "Finding Question Papers",
    slug: "finding-question-papers",
    sort_order: 2,
    status: "published",
    description: "Search, filter by department and semester, read extracted questions, and browse syllabi.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000003",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Searching Question Papers",
        slug: "searching-question-papers",
        description:
          "Master the hybrid search bar with typo tolerance, acronym expansion, paper codes, and OCR text search.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000004",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Browsing Departments & Programmes",
        slug: "browsing-courses",
        description:
          "Navigate all 67+ MPC Autonomous College UG, PG, and PGDCA departments using the 4 unified filters.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000005",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Paper Viewer & Extracted Questions",
        slug: "understanding-question-paper-details",
        description:
          "Using the side-by-side scan carousel, KaTeX math transcription reader, reporting menu, and downloads.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000025",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Finding & Browsing Course Syllabi",
        slug: "finding-and-browsing-syllabi",
        description:
          "Filter official CBCS and NEP syllabus PDFs by department, adaptive semester, and regulation year.",
        status: "published",
        sort_order: 4,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000003",
    title: "Uploading Papers & Syllabi",
    slug: "uploading-papers",
    sort_order: 3,
    status: "published",
    description: "Contribute question papers via the 3-step AI-assisted uploader or submit official syllabus PDFs.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000006",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "How to Upload a Question Paper",
        slug: "how-to-upload-a-question-paper",
        description:
          "Walk through the photo-first 3-step uploader with automatic AI header detection and page sorting.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000007",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Upload Guidelines",
        slug: "upload-guidelines",
        description:
          "Submission rules, multi-paper unbundling guidelines, and redacting personal details.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000008",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Image & Scan Requirements",
        slug: "image-requirements",
        description:
          "Lighting, framing, file size limits (5 MB/page WebP, up to 12 pages), and header readability tips.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000009",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Upload FAQ",
        slug: "upload-faq",
        description:
          "Answers on duplicate prevention, instant Turnstile publishing, and fixing wrong metadata.",
        status: "published",
        sort_order: 4,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000026",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "How to Upload Official Syllabus PDFs",
        slug: "how-to-upload-syllabus",
        description:
          "Contribute official department CBCS and NEP syllabus PDFs for peer access.",
        status: "published",
        sort_order: 5,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000004",
    title: "Viewing & Downloading PDFs",
    slug: "downloading-papers",
    sort_order: 4,
    status: "published",
    description: "Download individual WebP scans or generate combined serial-wise PDF bundles offline.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000010",
        section_id: "10000000-0000-0000-0000-000000000004",
        title: "Downloading Question Papers",
        slug: "downloading-question-papers",
        description:
          "How to save individual high-resolution scan pages or print clean question transcriptions.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000011",
        section_id: "10000000-0000-0000-0000-000000000004",
        title: "Combined PDF Bundles",
        slug: "zip-downloads",
        description:
          "Generate ordered multi-page and semester cohort PDF bundles directly in your browser.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000005",
    title: "Contributing & Community",
    slug: "contributing",
    sort_order: 5,
    status: "published",
    description: "Guidelines, acceptable materials, and community support for MPC Autonomous College.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000012",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "Contributing to MPC Questions",
        slug: "contributing-to-mpc-questions",
        description:
          "How students keep the MPC Autonomous College repository complete across every semester.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000013",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "What You Can Upload",
        slug: "what-you-can-upload",
        description:
          "Accepted MPC Autonomous College Semester, Mid Semester, and Practical papers plus syllabi.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000014",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "What You Should Not Upload",
        slug: "what-you-should-not-upload",
        description:
          "Non-MPC papers, ongoing exams, private notes, and commercial content prohibited on the site.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000006",
    title: "Academic Structure",
    slug: "academic-structure",
    sort_order: 6,
    status: "published",
    description: "Departments, adaptive semesters, paper code conventions, and the 3 canonical exam types.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000015",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Programmes & Departments (67+ Tracks)",
        slug: "courses",
        description:
          "Official MPC Autonomous College UG, PG, SFC/PPP, and PGDCA programme taxonomy.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000016",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Semesters & Exam Cycles",
        slug: "semesters",
        description:
          "How 8-semester UG, 4-semester PG, and 2-semester PGDCA tracks are indexed automatically.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000017",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Exam Types & Paper Codes",
        slug: "exam-types",
        description:
          "Understanding Semester, Mid Semester, Practical, and MPC header prefixes (UM-, US-, PM-, PS-).",
        status: "published",
        sort_order: 3,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000027",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "CBCS & NEP Curriculum Guide",
        slug: "cbcs-syllabus-guide",
        description:
          "Understanding Major, Minor, MDC, AEC, SEC, and VAC paper categories across MPC Autonomous College.",
        status: "published",
        sort_order: 4,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000007",
    title: "Help & Support",
    slug: "help-and-community",
    sort_order: 7,
    status: "published",
    description: "Frequently asked questions, privacy & cookie choices, reporting errors, and contact.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000018",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "FAQ",
        slug: "faq",
        description:
          "Answers to common questions about browsing, PDF bundles, uploading, and accuracy.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000019",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "Privacy & Safety",
        slug: "privacy-and-safety",
        description:
          "Open access without login, EXIF metadata removal, cookie consent, and DPDP Act 2023 rights.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-12-16T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000020",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "Contact & Takedowns",
        slug: "contact",
        description:
          "Reach the student maintainers for missing paper requests, scan corrections, or copyright takedowns.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  },
];

export const DOC_CONTENT_ENHANCEMENTS: Record<string, DocBlock[]> = {
  "about-mpc-questions": [
    {
      type: "paragraph",
      text: "<b>MPC Questions</b> (<a href=\"/\">mpcquestions.com</a>) is a free, open, student-maintained academic repository built specifically for students of <b>Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Odisha</b>.",
    },
    {
      type: "paragraph",
      text: "Before every Mid-Semester and End-Semester examination, students used to spend hours hunting through chaotic WhatsApp forwards or paying for faded Xerox copies with missing pages. MPC Questions organizes previous-year question papers, structured OCR question text, and official CBCS/NEP syllabi in one clean, searchable archive.",
    },
    {
      type: "heading",
      level: 2,
      id: "core-principles",
      text: "Our Core Principles",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>100% Free Forever:</b> No paywalls, premium tiers, or locked PDFs. Every paper and syllabus is open to all students.",
        "<b>Zero Login Required:</b> Search, read, and download papers immediately without creating an account.",
        "<b>Single-Institution Precision:</b> Dedicated exclusively to MPC Autonomous College across all <b>67+ UG, PG, SFC/PPP, and PGDCA programmes</b>.",
        "<b>Duplicate-Free Canonical Archive:</b> Every approved paper lives at a single canonical URL (<code>/questions/:slug</code>) verified by department, semester, subject, exam type, and year.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Independent Student Initiative",
      text: "MPC Questions is run independently by students and alumni for academic preparation. It is not affiliated with or officially endorsed by the administration of MPC Autonomous College.",
    },
    {
      type: "related",
      items: [
        {
          title: "How MPC Questions Works",
          description: "Explore the WebP image pipeline, AI header decoding, and Cloudflare R2 architecture.",
          path: "/docs/getting-started/how-mpc-questions-works",
        },
        {
          title: "Browse Question Bank",
          description: "Filter verified papers by department, semester, year, and exam type.",
          path: "/questions",
        },
      ],
    },
  ],

  "how-mpc-questions-works": [
    {
      type: "paragraph",
      text: "MPC Questions is engineered for fast mobile loading on campus or hostel connections, accurate search across paper codes and OCR text, and zero orphaned files.",
    },
    {
      type: "heading",
      level: 2,
      id: "architecture-flow",
      text: "End-to-End Pipeline",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>Client-Side EXIF-Stripped WebP Conversion:</b> When you upload photos from a phone, your browser strips camera EXIF metadata (location/device tags) and compresses each page to crisp WebP before upload.",
        "<b>Cloudflare R2 Staging & Multi-Provider AI Decode:</b> Staged pages are analyzed by our Cloudflare Worker using our multi-provider AI router (Gemini → OpenRouter → Groq) grounded against MPC paper code specs (<code>UM-</code>, <code>US-</code>, <code>PM-</code>, <code>PS-</code>) and live department syllabi.",
        "<b>Automatic Page Ordering & Deduplication:</b> The system places the exam header page first (<code>Page 1</code>) and checks PostgreSQL before publishing so duplicate submissions are prevented.",
        "<b>Edge Delivery & Client PDF Bundling:</b> Approved scans are served from Cloudflare R2 with immutable caching alongside structured KaTeX-rendered OCR question text and browser-side serial PDF downloads.",
      ],
    },
    {
      type: "related",
      items: [
        {
          title: "How to Upload a Question Paper",
          description: "Step-by-step guide to our 3-step photo-first uploader.",
          path: "/docs/uploading-papers/how-to-upload-a-question-paper",
        },
        {
          title: "Combined PDF Bundles",
          description: "How serial-wise cohort PDFs are generated right in your browser.",
          path: "/docs/downloading-papers/zip-downloads",
        },
      ],
    },
  ],

  "searching-question-papers": [
    {
      type: "paragraph",
      text: "The <a href=\"/questions\">Question Bank</a> uses a hybrid two-layer PostgreSQL search engine designed to understand student shorthand, paper codes, and exact questions inside scanned pages.",
    },
    {
      type: "heading",
      level: 2,
      id: "search-capabilities",
      text: "What You Can Search",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Acronyms & Shorthand:</b> Search <code>DSA</code>, <code>OS</code>, <code>DBMS</code>, <code>AI</code>, <code>FA</code>, or <code>GST</code> and the engine automatically expands common academic acronyms.",
        "<b>Typo Tolerance (Trigram Matching):</b> Minor spelling mistakes (such as <code>physcs</code> or <code>zoolgy</code>) still match the intended subject via PostgreSQL <code>pg_trgm</code> similarity.",
        "<b>Paper Codes:</b> Search exact or partial codes like <code>UM-II-Zool-C-1.3</code>, <code>Core-VI</code>, or <code>ENG-AEC</code>.",
        "<b>Inside OCR Questions:</b> Even if you only remember a topic or question phrase inside the paper, full-text OCR indexing highlights matching snippets directly in the results.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Instant Autocomplete Suggestions",
      text: "Start typing in the Question Bank search bar to see matching subjects, paper codes, and departments, then press Enter or tap Search.",
    },
    {
      type: "related",
      items: [
        {
          title: "Browsing Departments & Programmes",
          description: "Combine text search with our 4 unified filters.",
          path: "/docs/finding-question-papers/browsing-courses",
        },
        {
          title: "Paper Viewer & Extracted Questions",
          description: "Learn how to use the viewer once you open a paper.",
          path: "/docs/finding-question-papers/understanding-question-paper-details",
        },
      ],
    },
  ],

  "browsing-courses": [
    {
      type: "paragraph",
      text: "Every department on MPC Questions uses a standardized <b>4-filter bar</b> synced cleanly with the page URL so filtered views can be shared or bookmarked.",
    },
    {
      type: "heading",
      level: 2,
      id: "four-unified-filters",
      text: "The 4 Unified Filters",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>Department / Programme:</b> Choose from <b>67+ official MPC Autonomous College programmes</b> across UG (BA, B.Sc., B.Com, BBA, BCA, Int. B.Ed.) and PG/Diploma (MA, M.Sc., M.Com, MBA, MCA, MSW, PGDCA).",
        "<b>Semester (Adaptive):</b> Dynamically adapts to your selected programme — Semesters <code>1–8</code> for UG honours, Semesters <code>1–4</code> for PG, and Semesters <code>1–2</code> for PGDCA.",
        "<b>Exam Year:</b> Covers <code>2020</code> through the current academic calendar year.",
        "<b>Exam Type:</b> Strictly 3 canonical options — <b>Semester</b>, <b>Mid Semester</b>, and <b>Practical</b>.",
      ],
    },
    {
      type: "related",
      items: [
        {
          title: "Programmes & Departments (67+ Tracks)",
          description: "See the complete UG, PG, SFC/PPP, and PGDCA structure.",
          path: "/docs/academic-structure/courses",
        },
        {
          title: "Finding & Browsing Course Syllabi",
          description: "Filter official syllabi using the exact same taxonomy.",
          path: "/docs/finding-question-papers/finding-and-browsing-syllabi",
        },
      ],
    },
  ],

  "understanding-question-paper-details": [
    {
      type: "paragraph",
      text: "Opening any card from the Question Bank takes you to its canonical article view (<code>/questions/:slug</code>), engineered for comfortable reading on both smartphones and laptops.",
    },
    {
      type: "heading",
      level: 2,
      id: "viewer-features",
      text: "Key Viewer Features",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Desktop Side-by-Side Reader:</b> On larger screens, scanned pages stay pinned in the left column while you scroll through structured extracted questions on the right.",
        "<b>Tap-to-Zoom Carousel:</b> Swipe between pages or tap any scan to inspect small diagrams and equations at full resolution.",
        "<b>Structured OCR & KaTeX Math:</b> Transcribed questions preserve mathematical equations, tables, and marks weightage cleanly.",
        "<b>Download Menu (2 Options):</b> Download individual WebP scan pages or generate a combined PDF bundle.",
        "<b>Report Issue (⋮ Menu):</b> Spot a missing page, blurry scan, or wrong semester? Tap the three-dot menu to report it directly to moderators.",
      ],
    },
    {
      type: "related",
      items: [
        {
          title: "Downloading Question Papers",
          description: "Save individual pages or print question transcriptions.",
          path: "/docs/downloading-papers/downloading-question-papers",
        },
        {
          title: "Combined PDF Bundles",
          description: "Bundle ordered pages or cohort papers into a single PDF.",
          path: "/docs/downloading-papers/zip-downloads",
        },
      ],
    },
  ],

  "finding-and-browsing-syllabi": [
    {
      type: "paragraph",
      text: "The <a href=\"/syllabus\">Official Syllabi Directory</a> mirrors the exact same department, adaptive semester, and regulation year taxonomy as the Question Bank.",
    },
    {
      type: "heading",
      level: 2,
      id: "how-to-browse-syllabi",
      text: "Finding Your Syllabus",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "Open <a href=\"/syllabus\">Course Syllabi</a> from the top navigation bar or footer.",
        "Filter by your <b>Department</b> (e.g., <i>B.Sc. Physics</i>, <i>MCA</i>, <i>BA English</i>) and optional <b>Semester</b> or <b>Regulation Year</b>.",
        "Click any syllabus card to view the curriculum details and download the official PDF directly.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Cross-Reference While Studying",
      text: "Every syllabus page links straight to matching previous-year question papers from the same department.",
    },
    {
      type: "related",
      items: [
        {
          title: "CBCS & NEP Curriculum Guide",
          description: "Understand Major, Minor, MDC, AEC, and SEC course codes.",
          path: "/docs/academic-structure/cbcs-syllabus-guide",
        },
        {
          title: "How to Upload Official Syllabus PDFs",
          description: "Missing a syllabus PDF? Upload it in under 30 seconds.",
          path: "/docs/uploading-papers/how-to-upload-syllabus",
        },
      ],
    },
  ],

  "how-to-upload-a-question-paper": [
    {
      type: "paragraph",
      text: "Contributing a missing paper takes under a minute on <a href=\"/upload\">Upload Question Paper</a> — no login or account required.",
    },
    {
      type: "heading",
      level: 2,
      id: "three-step-wizard",
      text: "The 3-Step Photo-First Uploader",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>Step 1 — Capture or Select Scans:</b> Add up to <code>12</code> page photos (JPG, PNG, or WEBP). Your browser compresses each scan to WebP, stages them to Cloudflare R2, and runs AI header decoding to auto-fill Department, Semester, Exam Type, Year, Paper Code, and Subject while placing the header page as <code>Page 1</code>.",
        "<b>Step 2 — Verify & Reorder:</b> Review any highlighted fields, drag or reorder pages if needed, and confirm there is no duplicate already archived.",
        "<b>Step 3 — Optional Credit & Submit:</b> Complete the quick Cloudflare Turnstile verification, optionally add your contributor name, and submit. Because images are already staged in R2, publishing happens instantly with zero re-upload.",
      ],
    },
    {
      type: "callout",
      calloutType: "warning",
      title: "Duplicate Check Protection",
      text: "If our database detects that the same Department + Semester + Subject + Exam Type + Year paper is already archived, the uploader warns you immediately with a direct link to the existing post.",
    },
    {
      type: "related",
      items: [
        {
          title: "Image & Scan Requirements",
          description: "Tips to ensure AI reads your paper header accurately.",
          path: "/docs/uploading-papers/image-requirements",
        },
        {
          title: "Upload Guidelines",
          description: "Rules on multi-paper separation and personal info redaction.",
          path: "/docs/uploading-papers/upload-guidelines",
        },
      ],
    },
  ],

  "upload-guidelines": [
    {
      type: "paragraph",
      text: "Following a few simple standards ensures every uploaded paper is immediately helpful to fellow students and cleanly indexed.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>One Exam Paper Per Submission:</b> If you photographed two different papers (for example, <code>C-1.3</code> and <code>C-1.4</code>), upload them as two separate submissions rather than mixing them into one post.",
        "<b>Include All Pages in Order:</b> Ensure both front and back sides are captured, with the top exam header as <code>Page 1</code>.",
        "<b>Hide Personal Details:</b> Mask or crop out handwritten roll numbers, student names, or phone numbers before uploading.",
        "<b>Concluded Exams Only:</b> Only upload papers from examinations that have already concluded.",
      ],
    },
    {
      type: "related",
      items: [
        {
          title: "What You Can Upload",
          description: "Supported exam types and syllabus PDFs.",
          path: "/docs/contributing/what-you-can-upload",
        },
        {
          title: "What You Should Not Upload",
          description: "Prohibited uploads and moderation policies.",
          path: "/docs/contributing/what-you-should-not-upload",
        },
      ],
    },
  ],

  "image-requirements": [
    {
      type: "paragraph",
      text: "Clear photos make OCR question extraction accurate and ensure diagrams and math symbols remain sharp when zoomed.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Supported Formats:</b> Upload standard <b>JPG, PNG, or WEBP</b> photos (automatically converted to WebP client-side).",
        "<b>Size & Page Limits:</b> Up to <b>12 pages</b> per paper; compressed WebP size must be <code>&lt;= 5 MB</code> per page.",
        "<b>Keep the Header Sharp:</b> Make sure top codes like <code>UM-II-Zool-C-1.3(Maj)</code>, full marks, and year are well-lit and uncropped.",
        "<b>Flat Overhead Framing:</b> Lay the paper flat under even lighting, avoiding heavy desk shadows and extreme tilt.",
      ],
    },
  ],

  "upload-faq": [
    {
      type: "heading",
      level: 2,
      id: "common-upload-questions",
      text: "Common Upload Questions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Why did the uploader warn me about a duplicate paper?</b> To avoid repeating identical papers, MPC Questions checks normalized Department, Semester, Subject, Exam Type, and Year before committing.",
        "<b>Can I upload if AI misread a field?</b> Yes — every auto-detected field can be adjusted before you click Submit in Step 2.",
        "<b>Do I need an account?</b> No. Public submissions only require a quick Cloudflare Turnstile human check.",
        "<b>What if I uploaded a blurry page?</b> Open the published paper, click the <code>⋮</code> menu, and submit a quick issue report so moderators can fix or replace it.",
      ],
    },
  ],

  "how-to-upload-syllabus": [
    {
      type: "paragraph",
      text: "Help classmates access official CBCS and NEP course outlines by submitting syllabus PDFs on <a href=\"/syllabus/upload\">Upload Course Syllabus</a>.",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "Select the matching <b>Department / Programme</b> (UG, PG, or PGDCA).",
        "Select the applicable <b>Semester</b> (optional for full-programme consolidated PDFs) and <b>Regulation Year</b>.",
        "Attach a clean, readable <b>PDF document</b> (validated by server-side PDF magic-byte verification).",
        "Complete Turnstile verification and submit.",
      ],
    },
  ],

  "downloading-question-papers": [
    {
      type: "paragraph",
      text: "Every paper on MPC Questions is free to download for offline revision with zero daily download caps.",
    },
    {
      type: "heading",
      level: 2,
      id: "download-methods",
      text: "Available Download Options",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>1. Direct High-Resolution Image Download:</b> Inside any <a href=\"/questions\">paper viewer</a>, open the Download menu to save individual WebP scan pages straight to your device.",
        "<b>2. Combined Serial-Wise PDF Bundle:</b> Generate a single cleanly ordered multi-page PDF booklet directly in your browser — no external ZIP extractor needed. See <a href=\"/docs/downloading-papers/zip-downloads\">Combined PDF Bundles</a>.",
        "<b>3. Print Transcribed Questions:</b> When structured OCR text is available, use your browser's Print / Save as PDF (<code>Ctrl + P</code>) to export crisp searchable question text.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Why We Moved Away From ZIP Files",
      text: "Mobile students often struggled to unzip archives inside WhatsApp or default phone file managers. Direct PDF bundles open immediately on every phone and laptop.",
    },
    {
      type: "related",
      items: [
        {
          title: "Combined PDF Bundles",
          description: "How browser-side serial PDF bundling works.",
          path: "/docs/downloading-papers/zip-downloads",
        },
        {
          title: "Paper Viewer & Extracted Questions",
          description: "Overview of all controls inside /questions/:slug.",
          path: "/docs/finding-question-papers/understanding-question-paper-details",
        },
      ],
    },
  ],

  "zip-downloads": [
    {
      type: "paragraph",
      text: "MPC Questions previously offered multi-page downloads as <code>.zip</code> archives. Based on student feedback, we upgraded the archive to generate <b>ready-to-read combined PDFs directly in your browser</b> (powered by <code>jsPDF</code>).",
    },
    {
      type: "heading",
      level: 2,
      id: "how-pdf-bundling-works",
      text: "How Combined PDF Bundles Work",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "Open any paper in the viewer or select a department/semester cohort bundle in the Question Bank.",
        "Tap <b>Download</b> and choose <b>Combined PDF</b>.",
        "Your browser fetches the verified WebP scans in strict <code>Page 1 → Page N</code> order, arranges them into clean portrait A4 pages, and saves a single <code>.pdf</code> file.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "100% Client-Side & Privacy-Safe",
      text: "PDF generation runs locally in your browser memory — no tracking cookies, server queues, or third-party PDF converters are required.",
    },
  ],

  "contributing-to-mpc-questions": [
    {
      type: "paragraph",
      text: "MPC Questions relies on students across every UG and PG batch of MPC Autonomous College sharing past papers after exams conclude.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Upload Missing Question Papers:</b> Use <a href=\"/upload\">/upload</a> to contribute Semester, Mid Semester, or Practical papers.",
        "<b>Share Official Syllabus PDFs:</b> Upload updated CBCS or NEP regulation PDFs at <a href=\"/syllabus/upload\">/syllabus/upload</a>.",
        "<b>Report Mistakes:</b> Flag blurry pages or wrong semesters via the <code>⋮</code> Report Issue button inside any paper.",
        "<b>Support Infrastructure:</b> Voluntary contributions on <a href=\"/donate\">/donate</a> help fund Cloudflare R2 storage and domain renewals.",
      ],
    },
  ],

  "what-you-can-upload": [
    {
      type: "paragraph",
      text: "We accept authentic examination materials specifically from <b>Maharaja Purna Chandra (Autonomous) College, Baripada</b>:",
    },
    {
      type: "checklist",
      items: [
        { text: "Concluded End-Semester question papers (Regular, Back, Special, Repeat — filed under Semester)", checked: true },
        { text: "Internal / Sessional / Mid-Semester examination papers (Mid Semester)", checked: true },
        { text: "Practical and Laboratory examination question sheets (Practical)", checked: true },
        { text: "Common multidisciplinary papers (AEC, MDC, VAC, SEC, Environmental Studies)", checked: true },
        { text: "Official CBCS and NEP department syllabus PDFs", checked: true },
      ],
    },
  ],

  "what-you-should-not-upload": [
    {
      type: "paragraph",
      text: "To keep MPC Questions legally compliant, focused, and trustworthy for Baripada students, please do not upload:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "Question papers from other colleges, universities, or competitive coaching institutes.",
        "Ongoing, active, or unreleased examination papers.",
        "Copyrighted commercial textbooks, guidebooks, or paid coaching notes.",
        "Scans displaying student roll numbers, phone numbers, or personal handwriting.",
        "Blurry, dark, or unreadable photographs where questions cannot be read.",
      ],
    },
  ],

  "courses": [
    {
      type: "paragraph",
      text: "MPC Questions indexes all <b>67+ official programmes</b> listed in the <b>MPC Autonomous College (Baripada) 2026–27 Academic Calendar</b>, cleanly prefixed by degree level so UG and PG tracks never collide.",
    },
    {
      type: "heading",
      level: 2,
      id: "programme-levels",
      text: "Programme Levels Covered",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>UG Programmes (8 Semesters):</b> BA (Anthropology, Economics, Education, English, Geography, Hindi, History, Home Science, Odia, Philosophy, Political Science, Psychology, Public Administration, Sanskrit, Santali, Sociology, Statistics, THM, PMIR, JMC), B.Com, B.Sc. (Chemistry, Geology, Mathematics, Physics, Botany, Zoology, Computer Science, Data Science, ITM), BBA, BCA, and Integrated B.Ed. (Arts & Science).",
        "<b>PG Programmes (4 Semesters):</b> MA, M.Sc. (including Bio Chemistry, Microbiology, ITM, Computer Science), M.Com, M.Com Entrepreneurship, MBA, MCA, and MSW.",
        "<b>Post-Graduate Diploma (2 Semesters):</b> PGDCA (PPP - SFC).",
      ],
    },
    {
      type: "related",
      items: [
        {
          title: "Semesters & Exam Cycles",
          description: "How adaptive semesters work across UG, PG, and PGDCA.",
          path: "/docs/academic-structure/semesters",
        },
        {
          title: "Exam Types & Paper Codes",
          description: "Decode UM-, US-, PM-, and PS- prefixes quickly.",
          path: "/docs/academic-structure/exam-types",
        },
      ],
    },
  ],

  "semesters": [
    {
      type: "paragraph",
      text: "All filters and upload selectors adapt automatically to the duration of the chosen programme at MPC Autonomous College.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Undergraduate (UG):</b> 8 semesters (Semesters 1–8 under NEP 4-year / Honours tracks).",
        "<b>Postgraduate (PG):</b> 4 semesters (Semesters 1–4 across MA, M.Sc., M.Com, MBA, MCA, MSW).",
        "<b>PGDCA:</b> 2 semesters (Semesters 1–2).",
      ],
    },
    {
      type: "paragraph",
      text: "Exam years update dynamically every calendar year (from <code>2020</code> onward) across the entire search interface.",
    },
  ],

  "exam-types": [
    {
      type: "paragraph",
      text: "To eliminate duplicate categories like <i>Regular / Back / End-Sem / Internal / Mid-Sem</i>, every question paper on MPC Questions belongs to strictly one of <b>3 canonical exam types</b>:",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>Semester:</b> Covers all End-Semester examinations (Regular, Back, Special, Repeat, Improvement — typically 60–100 marks, 3 hours; header prefixes <code>US-</code> or <code>PS-</code>).",
        "<b>Mid Semester:</b> Covers all Internal and Sessional assessments (typically 10–20 marks, 1 hour; header prefixes <code>UM-</code> or <code>PM-</code>).",
        "<b>Practical:</b> Covers all Laboratory and Practical examinations.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Decoding Header Prefixes",
      text: "<code>UM-II-Zool-C-1.3(Maj)</code> = UG + Mid Semester + Sem 2 + B.Sc. Zoology Core 1.3. <code>PS-III-...</code> = PG + Semester + Sem 3.",
    },
  ],

  "cbcs-syllabus-guide": [
    {
      type: "paragraph",
      text: "MPC Autonomous College follows CBCS and NEP-2020 curriculum structures combining Core discipline papers with multidisciplinary and skill courses.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Core / Major (C / Maj):</b> Primary honours subject papers forming the foundation of your degree.",
        "<b>Minor (Min) / Generic Elective (GE):</b> Complementary subjects taken from an allied discipline.",
        "<b>MDC (Multidisciplinary) & AEC (Ability Enhancement):</b> Common undergraduate papers shared across departments (such as English, Odia, Hindi, and Environmental Studies).",
        "<b>SEC & VAC:</b> Skill Enhancement and Value Added courses designed for practical and civic competencies.",
      ],
    },
  ],

  "faq": [
    {
      type: "heading",
      level: 2,
      id: "general-faq",
      text: "Frequently Asked Questions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Is MPC Questions completely free?</b> Yes. Reading, searching, and downloading question papers or syllabi never costs anything and never requires login.",
        "<b>Why are only MPC Autonomous College papers listed?</b> MPC Questions v2 was refocused exclusively on Maharaja Purna Chandra (Autonomous) College, Baripada to ensure 100% accurate department, semester, and syllabus alignment.",
        "<b>Where did ZIP downloads go?</b> ZIP archives were replaced by direct individual scan downloads and client-side Combined PDF bundles that open immediately on phones without unzipping.",
        "<b>Can I search inside the actual questions?</b> Yes — most approved papers include OCR-transcribed question text indexed in PostgreSQL.",
        "<b>How do I report a wrong or missing page?</b> Open the paper and tap the <code>⋮</code> menu → <i>Report Issue</i>, or send a note via <a href=\"/contact\">/contact</a>.",
      ],
    },
  ],

  "privacy-and-safety": [
    {
      type: "paragraph",
      text: "MPC Questions follows strict data minimization: no user accounts, no login walls, and automatic EXIF stripping on uploaded images.",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Google Consent Mode v2:</b> Analytics and Google AdSense cookies remain denied by default until you explicitly opt in, and you can update or withdraw consent anytime via <b>Cookie Settings</b> in the footer.",
        "<b>Zero Public Contributor Emails:</b> Email addresses from syllabus submissions or contact messages are never exposed publicly.",
        "<b>DPDP Act 2023 Compliance:</b> Review full rights and retention details on our <a href=\"/privacy\">Privacy Policy</a> page.",
      ],
    },
  ],

  "contact": [
    {
      type: "paragraph",
      text: "Need a missing paper, want to fix an inaccurate department/semester tag, or need to request an institutional/copyright takedown?",
    },
    {
      type: "paragraph",
      text: "Visit our <a href=\"/contact\">Contact & Feedback</a> page (protected by Cloudflare Turnstile) and select the matching category. Verified takedown or redaction notices are reviewed promptly by student moderators.",
    },
    {
      type: "related",
      items: [
        {
          title: "Open Contact Form",
          description: "Submit a paper request, error correction, or takedown notice.",
          path: "/contact",
        },
        {
          title: "Privacy & Safety",
          description: "Review our data protection and consent policies.",
          path: "/privacy",
        },
      ],
    },
  ],

  ...HANDBOOK_DOC_CONTENT,
};
