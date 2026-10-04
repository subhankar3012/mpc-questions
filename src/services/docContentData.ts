import type { DocBlock, DocSection } from "./docService";

export const DOC_SLUG_REDIRECTS: Record<string, { sectionSlug: string; docSlug: string }> = {
  // Recommended Section & Topic Shortcuts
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
  // Legacy & Deep Path Aliases
  "contributing/verification-process": {
    sectionSlug: "contributing",
    docSlug: "contributing-to-mpc-questions",
  },
  "academic-structure/paper-codes-and-nomenclature": {
    sectionSlug: "academic-structure",
    docSlug: "courses",
  },
};

export const STATIC_DOC_SECTIONS: DocSection[] = [
  {
    id: "10000000-0000-0000-0000-000000000001",
    title: "Getting Started",
    slug: "getting-started",
    sort_order: 1,
    status: "published",
    description: "Essential guides to understanding and using MPC Questions.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000001",
        section_id: "10000000-0000-0000-0000-000000000001",
        title: "About MPC Questions",
        slug: "about-mpc-questions",
        description:
          "The story, student mission, and vision behind the independent question paper archive.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000002",
        section_id: "10000000-0000-0000-0000-000000000001",
        title: "How MPC Questions Works",
        slug: "how-mpc-questions-works",
        description:
          "A look under the hood at how question papers are uploaded, optimized, verified, and delivered.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000002",
    title: "Finding Question Papers",
    slug: "finding-question-papers",
    sort_order: 2,
    status: "published",
    description: "Learn how to search, filter, and browse through past examination papers.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000003",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Searching Question Papers",
        slug: "searching-question-papers",
        description:
          "Master the search bar to locate specific subject papers, paper codes, and exam years in seconds.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000004",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Browsing Courses",
        slug: "browsing-courses",
        description:
          "Explore the complete multi-college academic catalog and department roadmaps.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000005",
        section_id: "10000000-0000-0000-0000-000000000002",
        title: "Understanding Question Paper Details",
        slug: "understanding-question-paper-details",
        description:
          "Learn how question paper titles, metadata attributes, and the interactive viewer work.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000003",
    title: "Uploading Papers",
    slug: "uploading-papers",
    sort_order: 3,
    status: "published",
    description: "Guidelines and steps for contributing question papers to the archive.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000006",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "How to Upload a Question Paper",
        slug: "how-to-upload-a-question-paper",
        description:
          "Step-by-step tutorial on submitting past exam papers from your smartphone or laptop.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000007",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Upload Guidelines",
        slug: "upload-guidelines",
        description:
          "Quality guidelines and criteria to ensure every uploaded paper is accurate and legible.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000008",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Image Requirements",
        slug: "image-requirements",
        description:
          "Photography best practices to capture sharp, readable question paper scans on any smartphone.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000009",
        section_id: "10000000-0000-0000-0000-000000000003",
        title: "Upload FAQ",
        slug: "upload-faq",
        description:
          "Frequently asked questions regarding upload review times, errors, and submissions.",
        status: "published",
        sort_order: 4,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000004",
    title: "Downloading Papers",
    slug: "downloading-papers",
    sort_order: 4,
    status: "published",
    description: "How to save, print, and package question papers for offline revision.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000010",
        section_id: "10000000-0000-0000-0000-000000000004",
        title: "Downloading Question Papers",
        slug: "downloading-question-papers",
        description:
          "How to save, print, and download question papers for offline revision without data limits.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000011",
        section_id: "10000000-0000-0000-0000-000000000004",
        title: "ZIP Downloads",
        slug: "zip-downloads",
        description:
          "How to use our instant one-click ZIP packaging feature to download multi-page question papers.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000005",
    title: "Contributing & Community",
    slug: "contributing",
    sort_order: 5,
    status: "published",
    description: "Ways students and alumni keep the archive growing and up to date.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000012",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "Contributing to MPC Questions",
        slug: "contributing-to-mpc-questions",
        description:
          "How students power the entire archive through paper submissions, syllabus mapping, and community support.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000013",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "What You Can Upload",
        slug: "what-you-can-upload",
        description:
          "Permitted question paper types, examination categories, and year coverage accepted in the archive.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000014",
        section_id: "10000000-0000-0000-0000-000000000005",
        title: "What You Should Not Upload",
        slug: "what-you-should-not-upload",
        description:
          "Prohibited content, commercial materials, and privacy guidelines to keep the archive clean.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000006",
    title: "Academic Structure",
    slug: "academic-structure",
    sort_order: 6,
    status: "published",
    description: "Understand the curriculum, CBCS framework, departments, and exam types.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000015",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Courses and Streams",
        slug: "courses",
        description:
          "An overview of all departments, faculties, and degree programmes across catalogued colleges.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000016",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Semesters and Exam Cycles",
        slug: "semesters",
        description:
          "Understanding the Choice Based Credit System (CBCS) semester structure and exam calendar.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000017",
        section_id: "10000000-0000-0000-0000-000000000006",
        title: "Exam Types",
        slug: "exam-types",
        description:
          "Learn the differences between Regular, Back / Improvement, and Mid-Semester question papers.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
  {
    id: "10000000-0000-0000-0000-000000000007",
    title: "Help & Support",
    slug: "help-and-community",
    sort_order: 7,
    status: "published",
    description: "Frequently asked questions, privacy policies, safety standards, and contact info.",
    docs: [
      {
        id: "20000000-0000-0000-0000-000000000018",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "FAQ",
        slug: "faq",
        description:
          "Answers to frequently asked questions about MPC Questions, browsing, downloading, and contributing.",
        status: "published",
        sort_order: 1,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000019",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "Privacy & Safety",
        slug: "privacy-and-safety",
        description:
          "Our privacy commitments: no tracking, zero third-party ads, and student data protection.",
        status: "published",
        sort_order: 2,
        updated_at: "2026-03-01T00:00:00Z",
      },
      {
        id: "20000000-0000-0000-0000-000000000020",
        section_id: "10000000-0000-0000-0000-000000000007",
        title: "Contact",
        slug: "contact",
        description:
          "Get in touch with the student maintenance team for support, reports, suggestions, or contributions.",
        status: "published",
        sort_order: 3,
        updated_at: "2026-03-01T00:00:00Z",
      },
    ],
  },
];

export const DOC_CONTENT_ENHANCEMENTS: Record<string, DocBlock[]> = {
  // =========================================================================
  // 1. ABOUT MPC QUESTIONS
  // =========================================================================
  "about-mpc-questions": [
    {
      type: "paragraph",
      text: "Every semester across collegiate institutions, thousands of students face the exact same frustrating barrier: finding authentic previous-year question papers for examination preparation.",
    },
    {
      type: "paragraph",
      text: "Historically, students had to rely on asking busy seniors who graduated years ago, scouring chaotic WhatsApp groups, or paying local Xerox stalls for faded photocopies with missing pages. <b>MPC Questions</b> was created to solve this problem once and for all: an open, student-built, non-profit academic question paper archive.",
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
        "<b>100% Free Forever:</b> No paywalls, subscription tiers, or locked downloads. Academic revision should never come with a fee.",
        "<b>Zero Login Required:</b> Browse, search, view, and download question papers immediately without registering an account or entering personal contact information.",
        "<b>Multi-College Architecture:</b> While originally created specifically for Maharaja Purna Chandra (Autonomous) College, Baripada, the platform now supports participating colleges across higher education with clean, college-scoped cataloguing.",
        "<b>High-Definition Client WebP Scans:</b> Every paper booklet is converted to sharp, lightweight WebP scans served via Cloudflare R2 edge locations worldwide.",
        "<b>Community Moderated:</b> Submissions are verified by student contributors to ensure legibility, correct subject attribution, and proper page sequencing.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "independent-initiative",
      text: "Independent Student & Alumni Initiative",
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Independent Student Initiative",
      text: "MPC Questions is an independent, non-profit academic resource created and maintained by students and alumni. It is not officially operated or administered by college administrations. It exists as a peer-to-peer open knowledge initiative to support student learning across all academic departments.",
    },
    {
      type: "quote",
      text: "A question paper archive built by students, for students — accessible to everyone, anywhere, at any time.",
      author: "MPC Questions Community",
    },
    {
      type: "heading",
      level: 2,
      id: "how-you-can-help",
      text: "How You Can Be Part of the Archive",
    },
    {
      type: "paragraph",
      text: "This repository thrives because students help each other. Whenever you finish a semester examination or find old question booklets in your hostel room, uploading takes less than 60 seconds. Visit our <a href=\"/upload\">Upload Portal</a> to contribute or explore our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/getting-started/how-mpc-questions-works",
          title: "How MPC Questions Works",
          description: "Learn how question papers move from student uploads to live edge delivery.",
        },
        {
          path: "/docs/uploading-papers/how-to-upload-a-question-paper",
          title: "How to Upload a Question Paper",
          description: "Step-by-step walkthrough for submitting past exam booklets.",
        },
        {
          path: "/colleges",
          title: "Colleges Directory",
          description: "Explore participating colleges and academic programmes.",
        },
      ],
    },
  ],

  // =========================================================================
  // 2. HOW MPC QUESTIONS WORKS
  // =========================================================================
  "how-mpc-questions-works": [
    {
      type: "paragraph",
      text: "We designed MPC Questions with one central priority: <b>lightning speed and zero friction</b>. When a student is studying in a hostel room, traveling on a morning bus, or doing last-minute revisions before an exam, they need instant access without lag, paywalls, or endless redirects.",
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
        "<b>1. Student Submission:</b> A student photographs their physical exam booklet and visits our 4-step <a href=\"/upload\">Upload portal</a>. They select their college, degree type, stream, course, semester, and enter the subject details.",
        "<b>2. Client-Side WebP Compression:</b> Before any image leaves your smartphone or laptop, our browser engine automatically compresses it into modern WebP format at 85% quality with a maximum dimension of 1400px. This reduces an 8MB camera photo down to ~200KB without sacrificing text sharpness, saving your mobile data and enabling instant uploads.",
        "<b>3. Moderation & Verification:</b> Submissions undergo automated checks and volunteer moderation to confirm that pages are legible, properly sequenced, free of personal student roll numbers, and mapped to the correct subject. Depending on system settings, papers are either approved instantly or verified within 12-24 hours.",
        "<b>4. Global Delivery & Indexing:</b> Once approved, the paper is assigned a standardized title and published immediately to the live <a href=\"/questions\">Question Bank</a>, searchable by code, subject name, or year via the <a href=\"/search\">Search engine</a>.",
      ],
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
        "<b>Paper View:</b> <code>/questions/:id</code> (direct, shareable link to any specific paper)",
        "<b>Colleges Directory:</b> <code>/colleges</code> (directory of participating institutions)",
        "<b>College Hub:</b> <code>/colleges/:collegeSlug</code> (institution overview and degrees)",
        "<b>Course Index:</b> <code>/colleges/:collegeSlug/courses/:courseSlug</code> (complete curriculum archive for a specific degree)",
        "<b>Semester Archive:</b> <code>/colleges/:collegeSlug/courses/:courseSlug/semester/:semester</code> (specific semester term)",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "offline-study-and-zip",
      text: "Offline Study & ZIP Downloads",
    },
    {
      type: "paragraph",
      text: "When you find your paper in the <a href=\"/questions\">Question Bank</a>, tap <b>Download ZIP</b> to save all pages packaged in a single zip archive on your phone or laptop. Every paper also has a permanent URL (e.g. <code>/questions/:id</code>) that you can bookmark or share with your classmates.",
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Mobile Offline Preparation",
      text: "Downloading past question papers as a ZIP bundle allows you to study without an active internet connection. Check our <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads Guide</a> for tips on extracting files on Android and iOS.",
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
          path: "/docs/downloading-papers/zip-downloads",
          title: "ZIP Downloads Guide",
          description: "How to download and extract entire question paper booklets.",
        },
      ],
    },
  ],

  // =========================================================================
  // 3. SEARCHING QUESTION PAPERS
  // =========================================================================
  "searching-question-papers": [
    {
      type: "paragraph",
      text: "With hundreds of subjects spanning across Bachelor of Arts (B.A.), Science (B.Sc.), Commerce (B.Com.), Computer Applications (BCA, MCA), and postgraduate programmes, our search engine is built to locate the exact paper you need within seconds.",
    },
    {
      type: "heading",
      level: 2,
      id: "accessing-search",
      text: "How to Access Search",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Global Keyboard Shortcut:</b> Press <code>Ctrl + K</code> (or <code>Cmd + K</code> on macOS) anywhere on the website to open the command search bar.",
        "<b>Search Portal:</b> Visit the dedicated <a href=\"/search\">Search Portal at /search</a> for multi-filter queries.",
        "<b>Navigation Header:</b> Click the search icon in the top header bar from any page on mobile or desktop.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "search-fields",
      text: "What Can You Search By?",
    },
    {
      type: "paragraph",
      text: "Our search index queries multiple metadata fields concurrently, allowing you to search however you find most natural:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Subject Title:</b> Type the full or partial paper title, such as <i>Database Management Systems</i>, <i>Programming in C</i>, or <i>Discrete Mathematics</i>.",
        "<b>Paper Code:</b> Search using syllabus classification codes printed on booklets, such as <code>CS-204</code>, <code>CC-IV</code>, <code>GE-II</code>, or <code>SEC-I</code>.",
        "<b>Course Acronym:</b> Enter degree shorthand such as <i>MCA</i>, <i>BCA</i>, <i>B.Sc ITM</i>, <i>B.Com</i>, or <i>M.Sc Physics</i>.",
        "<b>Exam Year:</b> Enter calendar years like <i>2024</i>, <i>2023</i>, or <i>2022</i> to see papers conducted during that session.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "filters",
      text: "Refining Your Search with Dropdown Filters",
    },
    {
      type: "paragraph",
      text: "On the <a href=\"/search\">Search Portal</a>, you can combine text queries with powerful dropdown filters:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>College Filter:</b> Restrict results to your college (e.g., Maharaja Purna Chandra Autonomous College).",
        "<b>Course Filter:</b> Select your degree programme to only show subjects taught in that syllabus.",
        "<b>Semester Filter:</b> Filter directly to Semester 1, 2, 3, 4, 5, or 6.",
        "<b>Exam Year Filter:</b> Pick a specific examination calendar year.",
        "<b>Exam Type Filter:</b> Narrow down by Regular, Back / Improvement, or Mid Sem tests.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Typo Tolerance & Smart Tags",
      text: "The search bar includes typo tolerance with 'Did you mean...?' suggestions. You can also tap one-click subject tags like <code>#DBMS</code>, <code>#TC</code>, <code>#DAA</code>, <code>#CN</code>, <code>#DS</code>, and <code>#C</code> to instantly run curated searches.",
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Paper Not Found?",
      text: "If your search yields no results, it means neither seniors nor classmates have uploaded that paper yet! You can help your classmates by uploading your copy on the <a href=\"/upload\">Upload page</a>.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/finding-question-papers/browsing-courses",
          title: "Browsing Courses",
          description: "Browse question papers by department and degree category.",
        },
        {
          path: "/docs/finding-question-papers/understanding-question-paper-details",
          title: "Understanding Question Paper Details",
          description: "Learn about paper metadata, title formatting, and viewer controls.",
        },
        {
          path: "/search",
          title: "Search Portal",
          description: "Search across the entire question paper archive.",
        },
      ],
    },
  ],

  // =========================================================================
  // 4. BROWSING COURSES
  // =========================================================================
  "browsing-courses": [
    {
      type: "paragraph",
      text: "If you prefer browsing by category rather than typing search queries, MPC Questions provides a structured multi-tier academic directory.",
    },
    {
      type: "heading",
      level: 2,
      id: "hierarchy",
      text: "The 6-Tier Selection Hierarchy",
    },
    {
      type: "paragraph",
      text: "To support diverse institutions and university curricula, academic materials are organized into a clean 6-level cascade:",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>1. College:</b> Select your institution from the <a href=\"/colleges\">Colleges Directory</a>.",
        "<b>2. Degree Type:</b> Choose Undergraduate (UG), Postgraduate (PG), or Self-Financing.",
        "<b>3. Stream / Faculty:</b> Select your broad discipline (Arts, Science, Commerce, IT & Computer Applications).",
        "<b>4. Course Programme:</b> Pick your honors or professional degree (e.g., BCA, B.Sc Computer Science).",
        "<b>5. Semester:</b> Select your academic term (Semester 1 through Semester 6).",
        "<b>6. Question Paper:</b> Open the specific subject paper to view or download.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "inside-course-page",
      text: "Inside a Course Detail Page",
    },
    {
      type: "paragraph",
      text: "When you click on any course (such as <code>/colleges/mpc-autonomous-college/courses/mca</code> or <code>/courses/bca</code>), you will find:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Degree Summary:</b> Official degree title, code, and total semester duration.",
        "<b>Semester Tabs:</b> Quick-filter buttons to switch between Semester 1, 2, 3, etc.",
        "<b>Catalogued Subjects:</b> All registered core and elective subjects for each semester.",
        "<b>Paper Count:</b> The number of available previous-year examination papers for each subject.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Global vs College-Scoped Directories",
      text: "You can explore programmes across all institutions via the global <a href=\"/courses\">Courses page</a>, or view college-specific curricula through the <a href=\"/colleges\">Colleges Directory</a>.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/academic-structure/courses",
          title: "Courses and Streams Guide",
          description: "Deep dive into CBCS course codes, nomenclature, and departments.",
        },
        {
          path: "/docs/academic-structure/semesters",
          title: "Semesters and Exam Cycles",
          description: "Understanding odd vs even exam cycles and CBCS credit frameworks.",
        },
        {
          path: "/colleges",
          title: "Colleges Directory",
          description: "Browse all participating colleges and academic programmes.",
        },
      ],
    },
  ],

  // =========================================================================
  // 5. UNDERSTANDING QUESTION PAPER DETAILS
  // =========================================================================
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
      text: "To avoid messy file names (like <i>'MCA-DBMS-Sem2-2024-Regular-final.pdf'</i>), our system automatically standardizes every paper title to a clean, human-readable format:",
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
        "<b>College:</b> The academic institution where the examination was held.",
        "<b>Course:</b> The academic degree programme (e.g. MCA, BCA). Explore all on the <a href=\"/courses\">Courses page</a>.",
        "<b>Semester:</b> The academic semester term (1st through 6th).",
        "<b>Paper Name:</b> The full subject title as defined in the official curriculum syllabus.",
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
        "<b>Zoom & Pan:</b> Use zoom controls (85%, 100%, 125%, 150%, 200%) or press <code>+</code> and <code>-</code> keys to inspect small mathematical equations, circuit diagrams, and compact typography.",
        "<b>Keyboard Navigation:</b> Press Left Arrow (<code>←</code>) and Right Arrow (<code>→</code>) to flip between pages without touching your mouse.",
        "<b>Fullscreen Mode:</b> Press <code>F</code> on your keyboard or tap the Fullscreen icon for an immersive, distraction-free reading experience.",
        "<b>Mobile Swipe Gestures:</b> On touchscreen phones, swipe left or right to seamlessly turn pages.",
        "<b>Thumbnail Page Strip:</b> Click thumbnails in the bottom strip to jump instantly between pages without scrolling.",
        "<b>One-Click ZIP Download:</b> Download the entire paper booklet packaged as a single ZIP archive. Read the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a>.",
        "<b>Permanent Shareable URL:</b> Copy the permanent URL (e.g., <code>/questions/:id</code>) to share directly with classmates on WhatsApp or study groups.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "reporting-issues",
      text: "Reporting Inaccuracies or Blurred Pages",
    },
    {
      type: "paragraph",
      text: "Notice a missing page, blurred scan, or incorrect semester label? Click the **Report** button in the paper viewer header to open the issue modal. Select the problem type (e.g., *Blurry page*, *Wrong course/semester*, *Page missing*), provide optional notes, and submit. Our moderators review reports promptly.",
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
          description: "Explore academic programs and syllabi across participating colleges.",
        },
      ],
    },
  ],

  // =========================================================================
  // 6. HOW TO UPLOAD A QUESTION PAPER
  // =========================================================================
  "how-to-upload-a-question-paper": [
    {
      type: "paragraph",
      text: "If you just wrapped up a semester exam or have a folder of past question papers stored on your phone, you can make a huge impact on your college community. Uploading takes less than 60 seconds and requires no account registration.",
    },
    {
      type: "heading",
      level: 2,
      id: "wizard-overview",
      text: "The 4-Step Upload Wizard Walkthrough",
    },
    {
      type: "paragraph",
      text: "Navigate to the <a href=\"/upload\">Upload Portal at /upload</a>. The uploader guides you through 4 clear, verified steps:",
    },
    {
      type: "heading",
      level: 3,
      id: "step-1",
      text: "Step 1: Upload Question Paper",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Select Images:</b> Choose photos from your mobile camera, gallery, or laptop files. You can upload up to 12 pages per booklet (up to 10MB per image).",
        "<b>Multi-Page Management:</b> Reorder pages sequentially using the arrow buttons or drag handles (Page 1, Page 2, Page 3...). Remove unwanted pages or retry individual failed uploads.",
        "<b>Automatic Client WebP Compression:</b> Our browser engine optimizes each photo to lightweight WebP format at 85% quality, slashing file sizes without losing text sharpness.",
        "<b>Security Verification:</b> Complete the brief Cloudflare Turnstile anti-bot check to protect the submission pipeline.",
      ],
    },
    {
      type: "heading",
      level: 3,
      id: "step-2",
      text: "Step 2: Academic Details",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>College:</b> Select the institution where the exam was held (e.g., Maharaja Purna Chandra Autonomous College).",
        "<b>Degree Type:</b> Select Undergraduate (UG), Postgraduate (PG), or Self-Financing.",
        "<b>Stream / Category:</b> Choose the academic stream (Arts, Science, Commerce, IT, etc.).",
        "<b>Course Programme:</b> Pick your degree (e.g., <i>MCA</i>, <i>BCA</i>, <i>B.Sc Computer Science</i>).",
        "<b>Semester:</b> Choose the semester term (Semester 1 through Semester 6).",
        "<b>Paper Name:</b> Type or pick the subject title. Smart auto-suggestions help you match existing curriculum subjects.",
        "<b>Paper Code (Optional):</b> Enter the code printed on the question booklet (e.g., <code>CS-204</code>, <code>CC-IV</code>).",
      ],
    },
    {
      type: "heading",
      level: 3,
      id: "step-3",
      text: "Step 3: Contributor & Paper Details",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Paper Title:</b> A clean standardized title is generated automatically, or you can fine-tune it.",
        "<b>Contributor Name:</b> Enter your name or nickname to receive community credit on the paper's archive page.",
        "<b>Examination Year:</b> Select the year printed on the question booklet (e.g., <i>2024</i>, <i>2023</i>).",
        "<b>Examination Type:</b> Select whether the exam was <i>Regular</i>, <i>Back / Improvement</i>, or <i>Mid Sem</i>.",
        "<b>Contributor Note (Optional):</b> Add any helpful remarks (e.g., 'Includes 2024 syllabus pattern revision').",
      ],
    },
    {
      type: "heading",
      level: 3,
      id: "step-4",
      text: "Step 4: Review & Submit",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Review Summary:</b> Verify uploaded pages, academic hierarchy, and contributor details at a glance.",
        "<b>Edit Shortcuts:</b> Click the 'Edit' button next to any section to jump back and adjust details without losing your progress.",
        "<b>Duplicate Detection:</b> The system automatically checks whether this exact paper has already been catalogued, preventing duplicate clutter.",
        "<b>Submit Question Paper:</b> Tap the submit button to publish your contribution.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "after-submission",
      text: "What Happens After Submission?",
    },
    {
      type: "paragraph",
      text: "Depending on current platform settings, your paper may be approved and published immediately, or enter our volunteer verification queue. Once approved (typically within 12-24 hours), the paper appears on the live <a href=\"/questions\">Question Bank</a> with a permanent URL for everyone to access. Read our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>.",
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
          path: "/docs/uploading-papers/upload-faq",
          title: "Upload FAQ",
          description: "Frequently asked questions regarding submissions and processing.",
        },
      ],
    },
  ],

  // =========================================================================
  // 7. UPLOAD GUIDELINES
  // =========================================================================
  "upload-guidelines": [
    {
      type: "paragraph",
      text: "To ensure that the <a href=\"/questions\">Question Bank</a> remains an authoritative, dependable resource for examination preparation, every submission should meet our basic community quality standards.",
    },
    {
      type: "heading",
      level: 2,
      id: "checklist",
      text: "Submission Quality Checklist",
    },
    {
      type: "checklist",
      items: [
        { text: "All pages of the question booklet are included in correct chronological order (Page 1 first).", checked: true },
        { text: "All questions, equations, diagrams, and instructions are clearly legible.", checked: true },
        { text: "The full page sheet is in frame without clipped margins or cut-off questions.", checked: true },
        { text: "Lighting is even and bright, without dark phone shadows or fingers covering text.", checked: true },
        { text: "The college, course, subject name, and exam year match the printed booklet.", checked: true },
        { text: "The paper is free of personal student roll numbers, phone numbers, or rough work.", checked: true },
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "accepted-vs-disallowed",
      text: "Accepted vs Disallowed Submissions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Accepted:</b> Official semester end-term question papers, mid-semester internal test sheets, back/improvement papers, and special exam booklets across catalogued college programmes.",
        "<b>Disallowed:</b> Personal handwritten study notes, commercial guidebooks, blank college answer sheets, truncated single-question snippets, or heavily blurred photos.",
      ],
    },
    {
      type: "callout",
      calloutType: "warning",
      title: "Privacy Reminder",
      text: "Students frequently write their college roll number or solve rough equations on question booklets during exams. Before photographing, please fold over, erase, or cover any personal roll numbers or registration details to protect your privacy.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/uploading-papers/image-requirements",
          title: "Image Requirements",
          description: "5 simple photography rules for sharp, readable scans.",
        },
        {
          path: "/docs/contributing/what-you-should-not-upload",
          title: "What You Should Not Upload",
          description: "Prohibited materials and copyright safety guidelines.",
        },
        {
          path: "/docs/help-and-community/privacy-and-safety",
          title: "Privacy & Safety",
          description: "Our privacy commitments and student data protection standards.",
        },
      ],
    },
  ],

  // =========================================================================
  // 8. IMAGE REQUIREMENTS
  // =========================================================================
  "image-requirements": [
    {
      type: "paragraph",
      text: "You don't need an expensive flatbed scanner to contribute! Any smartphone camera produced in the last several years can capture crisp, high-resolution scans when following a few basic photography practices.",
    },
    {
      type: "heading",
      level: 2,
      id: "photography-rules",
      text: "5 Photography Rules for Sharp Scans",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>1. Place Paper Flat:</b> Lay the question booklet completely flat on a table, desk, or clipboard. Smooth out sharp creases or rolled edges.",
        "<b>2. Shoot Directly Overhead:</b> Hold your phone directly above the center of the sheet, parallel to the table. Avoid capturing from a steep side angle which distorts typography.",
        "<b>3. Ensure Bright, Even Lighting:</b> Capture near a window with daylight or beneath a uniform desk lamp. Avoid shooting with a single light source directly behind you, which casts a dark shadow from your phone or body.",
        "<b>4. Tap to Focus:</b> Tap the middle of the text on your phone screen before pressing the shutter button. Ensure the camera locks sharp focus on the printed words.",
        "<b>5. Include All Four Corners:</b> Leave a slight margin around the paper booklet so no question numbers, section headers, or instructions are cut off.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "specs-and-compression",
      text: "Technical Specifications & Client Compression",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Accepted File Formats:</b> JPG, JPEG, PNG, and WebP.",
        "<b>Maximum File Size:</b> Up to 10MB per image.",
        "<b>Maximum Pages:</b> Up to 12 pages per question booklet.",
        "<b>Automatic Client Compression:</b> You don't need to resize or compress photos manually. Our uploader automatically optimizes each image to WebP format at 85% quality with a maximum dimension of 1400px before uploading, cutting an 8MB camera file to ~200KB.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Recommended Scanner Apps",
      text: "If you prefer using a mobile scanner app that automatically detects document boundaries and straightens perspective, free tools like <b>Google Drive Scan</b>, <b>Adobe Scan</b>, or <b>Microsoft Lens</b> work exceptionally well.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/uploading-papers/how-to-upload-a-question-paper",
          title: "How to Upload a Question Paper",
          description: "Step-by-step walkthrough of the 4-step upload wizard.",
        },
        {
          path: "/docs/uploading-papers/upload-faq",
          title: "Upload FAQ",
          description: "Answers to common contributor questions about upload errors and reviews.",
        },
      ],
    },
  ],

  // =========================================================================
  // 9. UPLOAD FAQ
  // =========================================================================
  "upload-faq": [
    {
      type: "paragraph",
      text: "Have a question before submitting a paper on the <a href=\"/upload\">Upload page</a>? Here are answers to the most common contributor questions.",
    },
    {
      type: "heading",
      level: 2,
      id: "faqs",
      text: "Frequently Asked Questions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>How long does it take for an uploaded paper to appear on the site?</b><br/>If auto-approval is enabled, your paper appears live in the <a href=\"/questions\">Question Bank</a> immediately! Otherwise, our volunteer moderators typically verify and approve submissions within 12 to 24 hours.",
        "<b>What if an image fails to upload midway through?</b><br/>You do not need to start over! If an individual page fails due to a network drop, click the <b>Retry</b> button next to that specific page in Step 1 to retry the upload.",
        "<b>Can I upload multiple question papers in one session?</b><br/>Yes! After submitting a paper, the success confirmation screen includes an 'Upload Another Paper' button so you can submit your next booklet right away.",
        "<b>Can I upload question papers directly from my phone?</b><br/>Yes, the upload wizard is 100% mobile-friendly and supports both live phone camera captures and photo gallery selections.",
        "<b>What if my college or course is not listed in the dropdowns?</b><br/>Please reach out via our <a href=\"/contact\">Contact Page</a> or email <code>contact@mpcquestions.com</code> with your college name and department details. We onboard new participating institutions regularly!",
        "<b>I submitted a paper with a typo in the title or wrong semester. How do I fix it?</b><br/>Open the published paper in the viewer and click the **Report** button to submit a correction flag, or email us at <code>contact@mpcquestions.com</code> with the link and we will update it.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Check Before Uploading",
      text: "Do a quick check on the <a href=\"/search\">Search portal</a> to confirm that the paper for that year and subject hasn't already been uploaded by someone else.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/uploading-papers/how-to-upload-a-question-paper",
          title: "How to Upload a Question Paper",
          description: "Step-by-step tutorial on submitting past exam papers.",
        },
        {
          path: "/docs/help-and-community/contact",
          title: "Contact and Support",
          description: "How to get in touch with the team for corrections and support.",
        },
      ],
    },
  ],

  // =========================================================================
  // 10. DOWNLOADING QUESTION PAPERS
  // =========================================================================
  "downloading-question-papers": [
    {
      type: "paragraph",
      text: "We know that hostel Wi-Fi, rural mobile data coverage, or exam-night network congestion can make online browsing unreliable. MPC Questions makes it seamless to download question papers for offline revision without data limits.",
    },
    {
      type: "heading",
      level: 2,
      id: "options",
      text: "Download Options Available",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>One-Click ZIP Download:</b> Tap the <b>Download ZIP</b> button in the paper viewer toolbar to download all pages packaged into a single, clean `.zip` archive on your device.",
        "<b>Single Page View & Save:</b> Right-click (or long-press on mobile) on any individual page in the viewer to save the specific page image to your photo gallery.",
        "<b>Campus Xerox Printing:</b> You can take the downloaded ZIP file or images to your campus photocopy shop to print physical paper copies for revision.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "fair-use",
      text: "Fair Use & Sharing Rights",
    },
    {
      type: "paragraph",
      text: "All files downloaded from MPC Questions are completely free to share. Feel free to forward them to your class WhatsApp groups, batch Google Drives, or study circles without restrictions.",
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Offline Study Tip",
      text: "Create a dedicated folder on your smartphone or laptop organized by semester (e.g., <i>Semester 4 Exam Prep</i>) and download your papers a few weeks ahead of exams to revise anytime without needing an internet connection.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/downloading-papers/zip-downloads",
          title: "ZIP Downloads Guide",
          description: "How to use our instant one-click ZIP packaging feature.",
        },
        {
          path: "/docs/finding-question-papers/understanding-question-paper-details",
          title: "Understanding Question Paper Details",
          description: "Interactive viewer controls, zoom features, and hotkeys.",
        },
      ],
    },
  ],

  // =========================================================================
  // 11. ZIP DOWNLOADS
  // =========================================================================
  "zip-downloads": [
    {
      type: "paragraph",
      text: "Nobody enjoys downloading 6 separate image files one by one on a mobile browser. MPC Questions includes an instant, browser-based ZIP bundler that packages all pages into a single archive with one tap.",
    },
    {
      type: "heading",
      level: 2,
      id: "how-it-works",
      text: "How the ZIP Bundler Works",
    },
    {
      type: "list",
      listType: "ordered",
      items: [
        "<b>1. Open Any Paper:</b> Navigate to any question paper page in the <a href=\"/questions\">Question Bank</a>.",
        "<b>2. Tap Download ZIP:</b> Click the <b>Download ZIP</b> button in the viewer toolbar.",
        "<b>3. In-Browser Packaging:</b> Your browser fetches the optimized WebP pages from Cloudflare R2 and packages them into a compressed `.zip` archive on the fly using JSZip.",
        "<b>4. Clean Sequential Filenames:</b> Inside the ZIP file, pages are neatly named in order: <code>page-1.webp</code>, <code>page-2.webp</code>, <code>page-3.webp</code>, etc.",
        "<b>5. Ready for Offline Study:</b> The file is saved directly to your Downloads folder, ready to open or transfer.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "opening-zip-files",
      text: "Opening ZIP Files on Mobile & PC",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Android:</b> Open the *Files by Google* app (or your default file manager), tap the downloaded ZIP, and select 'Extract'.",
        "<b>iPhone & iPad (iOS):</b> Open the *Files* app, navigate to Downloads, and tap the ZIP file; iOS unzips it into a neat folder automatically.",
        "<b>Windows:</b> Right-click the `.zip` file in File Explorer and choose 'Extract All...'.",
        "<b>macOS:</b> Double-click the `.zip` file; Archive Utility will unpack it instantly.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Compact File Sizes",
      text: "Because all images are optimized in modern WebP format, even a 6-page question paper ZIP archive typically weighs only 1 to 2 MB, downloading in a split second even on slower mobile connections.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/downloading-papers/downloading-question-papers",
          title: "Downloading Question Papers",
          description: "Overview of offline saving, sharing rights, and printing.",
        },
        {
          path: "/docs/finding-question-papers/understanding-question-paper-details",
          title: "Paper Viewer Details",
          description: "Learn how to use viewer controls and shortcuts.",
        },
      ],
    },
  ],

  // =========================================================================
  // 12. CONTRIBUTING TO MPC QUESTIONS
  // =========================================================================
  "contributing-to-mpc-questions": [
    {
      type: "paragraph",
      text: "MPC Questions is not operated by a commercial entity or an official college bureaucracy. It is a student-built, community-powered open access repository that lives and grows through contributions from students and alumni.",
    },
    {
      type: "heading",
      level: 2,
      id: "ways-to-help",
      text: "4 Ways You Can Help the Community",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>1. Upload New Papers:</b> Whenever you complete a semester exam, take 60 seconds to photograph the booklet and upload it via the <a href=\"/upload\">Upload Portal</a>. Every paper you submit helps future batches.",
        "<b>2. Report Inaccurate or Blurry Scans:</b> If you spot a paper with a missing page, blurry equation, or incorrect semester tag, tap the **Report** button in the paper viewer header so moderators can fix it.",
        "<b>3. Share with Classmates:</b> Tell your batchmates, departmental groups, and junior students about <code>mpcquestions.com</code> to help everyone find exam prep materials easily.",
        "<b>4. Support Hosting Costs:</b> Help keep the platform online and 100% ad-free by contributing a small donation via UPI on our <a href=\"/donate\">Support Page</a>.",
      ],
    },
    {
      type: "quote",
      text: "If every student uploads just two question papers after each exam season, our archive remains completely up to date for every batch that follows.",
      author: "MPC Questions Student Community",
    },
    {
      type: "heading",
      level: 2,
      id: "contributor-recognition",
      text: "Contributor Recognition",
    },
    {
      type: "paragraph",
      text: "When you upload a paper, you can enter your name or alias in Step 3. Your name is credited on the paper's archive page as a recognized community contributor.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/contributing/what-you-can-upload",
          title: "What You Can Upload",
          description: "Accepted question paper types, examination categories, and years.",
        },
        {
          path: "/docs/contributing/what-you-should-not-upload",
          title: "What You Should Not Upload",
          description: "Prohibited content and copyright compliance guidelines.",
        },
        {
          path: "/donate",
          title: "Support the Archive",
          description: "Contribute via UPI to help cover cloud storage and domain costs.",
        },
      ],
    },
  ],

  // =========================================================================
  // 13. WHAT YOU CAN UPLOAD
  // =========================================================================
  "what-you-can-upload": [
    {
      type: "paragraph",
      text: "To maintain a high-quality academic archive for students preparing for exams, we accept a wide variety of official assessment documents across catalogued institutions.",
    },
    {
      type: "heading",
      level: 2,
      id: "accepted-document-types",
      text: "Accepted Document Types",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>End-Semester Regular Examinations:</b> Official end-of-term semester question booklets across all catalogued programmes.",
        "<b>Back / Improvement Examinations:</b> Re-appear and score-improvement exam question booklets.",
        "<b>Mid-Semester Internal Tests:</b> Official 20-mark mid-term departmental assessment question sheets.",
        "<b>Special Examinations:</b> Special supplementary or special sitting examination papers.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "eligible-programmes",
      text: "Eligible Academic Programmes",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Undergraduate (UG):</b> B.A., B.Sc., B.Com., BCA, B.Sc. ITM, BBA, and allied honors degrees.",
        "<b>Postgraduate (PG):</b> M.A., M.Sc., M.Com., MCA, and related master's disciplines.",
        "<b>Self-Financing Programmes:</b> Professional and self-financing degree courses.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "year-coverage",
      text: "Year Coverage",
    },
    {
      type: "paragraph",
      text: "We accept question papers from <b>any examination year</b> — whether from recent 2024 or 2023 exams, or vintage archive papers from 2018 or earlier. Older papers are valuable for identifying recurring question patterns and syllabus stability.",
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Ready to Upload?",
      text: "Got papers on your phone? Visit the <a href=\"/upload\">Upload Question Paper portal</a> to submit them now.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/contributing/what-you-should-not-upload",
          title: "What You Should Not Upload",
          description: "Prohibited content and privacy guidelines.",
        },
        {
          path: "/docs/uploading-papers/upload-guidelines",
          title: "Upload Guidelines",
          description: "Quality guidelines and criteria for clear uploads.",
        },
      ],
    },
  ],

  // =========================================================================
  // 14. WHAT YOU SHOULD NOT UPLOAD
  // =========================================================================
  "what-you-should-not-upload": [
    {
      type: "paragraph",
      text: "To protect academic integrity, respect copyright guidelines, and maintain a high-quality archive, certain materials are strictly disallowed on MPC Questions.",
    },
    {
      type: "heading",
      level: 2,
      id: "prohibited-materials",
      text: "Prohibited & Disallowed Materials",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Personal Handwritten Class Notes:</b> Class lecture notes, personal summaries, or student assignment sheets are not permitted. The repository is dedicated exclusively to official examination question papers.",
        "<b>Commercial Textbooks & Solution Guides:</b> Do not upload scans of published commercial books, guidebooks, or proprietary test series solutions.",
        "<b>Blank Answer Booklets:</b> Blank university answer booklets or practical record sheets are not accepted.",
        "<b>Heavily Degraded or Unreadable Scans:</b> Photos that are dark, severely out of focus, or cropped to where questions cannot be deciphered will be rejected.",
        "<b>Duplicate Submissions:</b> If an identical paper for that year and course already exists on the site with clear quality, please do not re-upload it.",
      ],
    },
    {
      type: "callout",
      calloutType: "warning",
      title: "Privacy and Personal Information",
      text: "Never upload papers containing personal student roll numbers, mobile phone numbers, or signatures written in the margins. Submissions with visible personal data will be rejected or redacted for student safety.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/uploading-papers/upload-guidelines",
          title: "Upload Guidelines",
          description: "Submission checklist and criteria for good scans.",
        },
        {
          path: "/docs/help-and-community/privacy-and-safety",
          title: "Privacy & Safety",
          description: "How we protect student data and handle privacy redactions.",
        },
      ],
    },
  ],

  // =========================================================================
  // 15. COURSES AND STREAMS
  // =========================================================================
  "courses": [
    {
      type: "paragraph",
      text: "MPC Questions organizes materials through a comprehensive academic catalog modeled after modern university curricula and the Choice Based Credit System (CBCS).",
    },
    {
      type: "heading",
      level: 2,
      id: "selection-hierarchy",
      text: "The 6-Level Academic Structure",
    },
    {
      type: "paragraph",
      text: "Every question paper in our repository is categorized according to a structured 6-tier hierarchy:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>1. College:</b> The participating institution (e.g., Maharaja Purna Chandra Autonomous College, Baripada).",
        "<b>2. Degree Type:</b> Broad degree tier — Undergraduate (UG), Postgraduate (PG), or Self-Financing.",
        "<b>3. Stream / Faculty:</b> Academic division (Arts, Science, Commerce, IT & Computer Applications).",
        "<b>4. Course:</b> Specific honors or professional programme (e.g., BCA, B.Sc Computer Science, M.Com).",
        "<b>5. Semester:</b> Academic semester term (Semester 1 through Semester 6).",
        "<b>6. Question Paper:</b> The specific subject examination booklet.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "faculties-and-programmes",
      text: "Academic Faculties & Departments",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Computer Applications & IT:</b> BCA (Bachelor of Computer Applications), MCA (Master of Computer Applications), B.Sc. ITM (Information Technology & Management).",
        "<b>Physical & Natural Sciences:</b> B.Sc. and M.Sc. in Physics, Chemistry, Mathematics, Botany, Zoology, Geology, and Computer Science.",
        "<b>Arts & Humanities:</b> B.A. and M.A. in Odia, English, History, Political Science, Economics, Philosophy, Psychology, and Geography.",
        "<b>Commerce & Management:</b> B.Com., M.Com., and BBA (Bachelor of Business Administration).",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "paper-codes",
      text: "Paper Codes & CBCS Nomenclature",
    },
    {
      type: "paragraph",
      text: "Under the CBCS framework, paper codes follow standardized academic prefixes printed on question booklets:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<code>CC</code> (Core Course): Mandatory foundation subjects for your honors discipline (e.g., CC-I, CC-II, CC-IV).",
        "<code>GE</code> (Generic Elective): Interdisciplinary elective papers taken from outside your primary honors department.",
        "<code>SEC</code> (Skill Enhancement Course): Practical technical or vocational courses (e.g., SEC-I, SEC-II).",
        "<code>DSE</code> (Discipline Specific Elective): Advanced specialized electives offered in final semesters.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Explore Your Programme",
      text: "Visit the <a href=\"/colleges\">Colleges Directory</a> to select your institution, or explore all available degrees on the <a href=\"/courses\">Courses page</a>.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/academic-structure/semesters",
          title: "Semesters and Exam Cycles",
          description: "Understanding semester breakdowns, odd vs even exam cycles.",
        },
        {
          path: "/docs/academic-structure/exam-types",
          title: "Exam Types Guide",
          description: "Differences between Regular, Back, and Mid-Sem examinations.",
        },
        {
          path: "/colleges",
          title: "Colleges Directory",
          description: "Browse participating colleges and academic programmes.",
        },
      ],
    },
  ],

  // =========================================================================
  // 16. SEMESTERS AND EXAM CYCLES
  // =========================================================================
  "semesters": [
    {
      type: "paragraph",
      text: "Participating autonomous colleges follow the Choice Based Credit System (CBCS) semester curriculum. Academic years are split into two distinct 6-month semesters with scheduled exam sittings.",
    },
    {
      type: "heading",
      level: 2,
      id: "semester-breakdown",
      text: "Semester Breakdown by Degree",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Undergraduate (3 Years / 6 Semesters):</b><br/>• 1st Year: Semester 1 & Semester 2<br/>• 2nd Year: Semester 3 & Semester 4<br/>• 3rd Year: Semester 5 & Semester 6",
        "<b>Postgraduate (2 Years / 4 Semesters):</b><br/>• 1st Year: Semester 1 & Semester 2<br/>• 2nd Year: Semester 3 & Semester 4",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "odd-vs-even",
      text: "Odd vs Even Exam Cycles",
    },
    {
      type: "paragraph",
      text: "<b>Odd Semesters (1, 3, 5):</b> Classes typically commence in July/August, with mid-semester tests in September/October and final semester-end examinations in November/December.",
    },
    {
      type: "paragraph",
      text: "<b>Even Semesters (2, 4, 6):</b> Classes begin in January, with mid-semester tests in February/March and final semester-end examinations in April/May.",
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Search by Semester",
      text: "When searching for past papers on the <a href=\"/search\">Search portal</a>, pairing your subject title with a semester filter (e.g., <i>Semester 2</i>) helps you quickly isolate papers relevant to your upcoming exam sitting.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/academic-structure/exam-types",
          title: "Exam Types Guide",
          description: "Learn about Regular, Back, and Mid-Sem exam sittings.",
        },
        {
          path: "/docs/finding-question-papers/browsing-courses",
          title: "Browsing Courses",
          description: "Browse question papers by department and degree category.",
        },
        {
          path: "/docs/academic-structure/courses",
          title: "Courses and Curriculum",
          description: "Explore CBCS subject codes, course streams, and programmes.",
        },
      ],
    },
  ],

  // =========================================================================
  // 17. EXAM TYPES
  // =========================================================================
  "exam-types": [
    {
      type: "paragraph",
      text: "Throughout the academic calendar at collegiate institutions, several distinct types of examinations are conducted. In our archive, every question paper is classified under its exact examination category.",
    },
    {
      type: "heading",
      level: 2,
      id: "types-explained",
      text: "Exam Types Explained",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Regular Examinations:</b> The primary end-of-term sitting taken by all regular enrolled students. These papers reflect the standard syllabus, full question count, and maximum mark distribution.",
        "<b>Back / Improvement Examinations:</b> Sittings held for students re-appearing in a paper to clear a backlog or improve their previous score. While based on the same curriculum, Back papers frequently include distinct question variations.",
        "<b>Mid-Semester Tests:</b> Internal assessment tests conducted by departments midway through each semester, typically evaluated out of 20 marks. These test foundational units.",
        "<b>Special / Supplementary Examinations:</b> Special examination sittings conducted by the examination cell for specific qualifying batches.",
      ],
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Pro Prep Tip",
      text: "Don't just practice Regular papers! Solving both <i>Regular</i> and <i>Back</i> papers gives you a broader perspective on question patterns, recurring topics, and tricky numerical variations.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/finding-question-papers/understanding-question-paper-details",
          title: "Understanding Question Paper Details",
          description: "Breakdown of paper metadata, viewer controls, and title formatting.",
        },
        {
          path: "/docs/uploading-papers/how-to-upload-a-question-paper",
          title: "How to Upload a Question Paper",
          description: "Step-by-step tutorial on submitting past exam papers.",
        },
      ],
    },
  ],

  // =========================================================================
  // 18. FAQ
  // =========================================================================
  "faq": [
    {
      type: "paragraph",
      text: "Have questions about how to use MPC Questions? Here are direct, straightforward answers to common questions from students and contributors.",
    },
    {
      type: "heading",
      level: 2,
      id: "general-questions",
      text: "General Questions",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Is MPC Questions free to use?</b><br/>Yes, 100% free! There are no paid tiers, subscriptions, or paywalls. All papers in the <a href=\"/questions\">Question Bank</a> are open to all students.",
        "<b>Do I need an account to browse or download papers?</b><br/>No account is required. You can search, view, and download papers immediately without logging in or providing personal details.",
        "<b>Can I use this site on my smartphone?</b><br/>Yes! The entire website is responsive and optimized for mobile devices, including touch zoom and swipe gestures in the paper viewer.",
        "<b>Why is a specific question paper missing?</b><br/>If a paper isn't appearing on the <a href=\"/search\">Search portal</a> or in your <a href=\"/courses\">Course directory</a>, it means nobody has uploaded it yet! You can help your classmates by uploading your copy on the <a href=\"/upload\">Upload page</a>.",
        "<b>How do I download an entire paper at once?</b><br/>Open any question paper in the viewer and tap the <b>Download ZIP</b> button. See the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a> for details.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "platform-features",
      text: "Platform Features & Study Tools",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Can I download question papers for offline revision?</b><br/>Yes! Every question paper can be downloaded as a high-resolution ZIP archive containing organized sequential WebP images, perfect for offline study or campus Xerox printing.",
        "<b>Does the paper viewer have keyboard shortcuts?</b><br/>Yes! Press <code>F</code> for Fullscreen, Left/Right arrow keys (<code>←</code> / <code>→</code>) to switch pages, <code>+</code> / <code>-</code> to zoom, and <code>Esc</code> to exit fullscreen.",
        "<b>How do I report an incorrect paper or blurry scan?</b><br/>Click the **Report** button in the paper viewer toolbar to open the issue modal. Select the issue type (e.g., blurry page, wrong subject/semester, missing page) and submit.",
        "<b>What happens during Scheduled Maintenance?</b><br/>If the site undergoes maintenance, a prominent alert banner is displayed. You can continue reading and downloading past papers normally, while student uploads are temporarily paused to protect data integrity.",
        "<b>Can I share a direct link to a paper with my classmates?</b><br/>Yes! Every paper has a permanent URL in the format <code>/questions/:id</code> that works on both mobile and desktop.",
        "<b>How are hosting and server costs covered?</b><br/>We cover domain fees, cloud storage, and compute bandwidth through voluntary student and alumni contributions via our <a href=\"/donate\">Support Page</a>.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "contact-support",
      text: "Contact & Feedback",
    },
    {
      type: "paragraph",
      text: "If your question wasn't answered here, please visit our <a href=\"/contact\">Contact Page</a> or email us at <code>contact@mpcquestions.com</code>.",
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

  // =========================================================================
  // 19. PRIVACY & SAFETY
  // =========================================================================
  "privacy-and-safety": [
    {
      type: "paragraph",
      text: "Academic resources should be safe, transparent, and completely free from user tracking. We take student privacy seriously and have designed MPC Questions with a privacy-first standard.",
    },
    {
      type: "heading",
      level: 2,
      id: "privacy-standards",
      text: "Our Core Privacy Standards",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Zero Student Tracking:</b> We do not require accounts, passwords, or personal phone numbers to view, search, or download papers. You browse completely anonymously.",
        "<b>No Third-Party Ad Networks:</b> We do not run commercial advertising trackers, pixel beacons, or sell browsing habits to data brokers.",
        "<b>No Intrusive Analytics:</b> We only monitor high-level aggregate usage metrics (such as daily visitor and download totals) to ensure CDN bandwidth and servers remain healthy.",
        "<b>Redaction of Student Roll Numbers:</b> We instruct contributors not to upload papers with student roll numbers. If any personal information is identified on an existing paper, our team promptly redacts or replaces it.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "platform-security",
      text: "Platform Security & Reliability",
    },
    {
      type: "paragraph",
      text: "We employ industry-standard security practices to keep the archive dependable and resilient for all students:",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>End-to-End HTTPS / TLS 1.3:</b> All network traffic between your device and our servers is encrypted using modern TLS 1.3 cryptographic protocols.",
        "<b>Cloudflare CDN & Edge Caching:</b> Question paper scans are cached across Cloudflare edge locations, guaranteeing fast load times and shielding against denial-of-service disruptions.",
        "<b>Bot & Spam Protection:</b> Cloudflare Turnstile protects public uploads, paper reports, and contact submissions against automated bots without disruptive visual CAPTCHAs.",
        "<b>Fine-Grained Database Row-Level Security (RLS):</b> Public requests are strictly isolated and governed by database security policies, ensuring only approved, published examination papers can be read.",
        "<b>Adaptive Rate Limiting:</b> Submission endpoints are protected by rate limiting and request throttling to prevent flooding and abuse.",
        "<b>Safe, Sanitized Error Handling:</b> In the rare event of a system fault, human-friendly error codes (e.g. <code>MPC-ERR-XXXXX</code>) are generated without exposing technical database or server internals.",
        "<b>Administrative Access Controls & Audit Logging:</b> Content management and moderation operations are protected by multi-factor authentication (MFA), role-based authorization, security audit logging, and cryptographically verified, time-limited recovery procedures.",
      ],
    },
    {
      type: "callout",
      calloutType: "info",
      title: "Report Privacy Concerns",
      text: "If you notice an archived question paper that exposes your personal roll number or contact details, please click the <b>Report</b> button on that paper or email <code>contact@mpcquestions.com</code>. We redact reported items immediately.",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/help-and-community/contact",
          title: "Contact and Support",
          description: "How to reach the student maintenance team.",
        },
        {
          path: "/privacy",
          title: "Privacy Policy",
          description: "Full privacy policy and cookie disclosures.",
        },
        {
          path: "/terms",
          title: "Terms of Service",
          description: "Usage terms and guidelines for the archive.",
        },
      ],
    },
  ],

  // =========================================================================
  // 20. CONTACT
  // =========================================================================
  "contact": [
    {
      type: "paragraph",
      text: "MPC Questions is maintained by a small team of student developers and alumni volunteers. Whether you notice a typo in a syllabus title, have ideas for improvement, or want to contribute new materials, we welcome your input.",
    },
    {
      type: "heading",
      level: 2,
      id: "ways-to-reach-us",
      text: "Ways to Reach Us",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<b>Official Support Email:</b> For general inquiries, corrections, or takedown requests, email us at <a href=\"mailto:contact@mpcquestions.com\">contact@mpcquestions.com</a>.",
        "<b>Report a Question Paper Issue:</b> Found a blurry scan, missing page, or wrong course attribution? Click the **Report** button in the header of that specific paper viewer page.",
        "<b>Contribute New Papers:</b> Have exam papers from your batch? Upload them directly through the <a href=\"/upload\">Upload Portal</a>.",
        "<b>Support Hosting & Cloud Costs:</b> Help keep the archive free and ad-free by contributing a small donation via UPI on our <a href=\"/donate\">Support Page</a>.",
      ],
    },
    {
      type: "quote",
      text: "We respond to student inquiries and paper reports typically within 24 to 48 hours.",
      author: "MPC Questions Maintenance Team",
    },
    {
      type: "callout",
      calloutType: "tip",
      title: "Requesting a New College or Syllabus",
      text: "Want to see your college or degree programme added to MPC Questions? Send us an email at <code>contact@mpcquestions.com</code> with your college name and academic syllabus details!",
    },
    {
      type: "related",
      items: [
        {
          path: "/docs/help-and-community/faq",
          title: "Frequently Asked Questions",
          description: "Answers to common questions about browsing, downloading, and contributing.",
        },
        {
          path: "/docs/getting-started/about-mpc-questions",
          title: "About MPC Questions",
          description: "Learn about the mission and history of the project.",
        },
        {
          path: "/donate",
          title: "Support the Archive",
          description: "Contribute to server hosting, Cloudflare R2 storage, and domain fees.",
        },
      ],
    },
  ],
};
