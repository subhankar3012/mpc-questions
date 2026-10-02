-- Migration: 20261002020000_update_docs_content.sql
-- Description: Update documentation content with latest public features (Notices board, reader shortcuts, crawlable URLs, maintenance mode) and fix internal links

UPDATE public.docs
SET content = $json$[
  {
    "type": "paragraph",
    "text": "If you just wrapped up a semester exam or have a folder of past question papers stored on your phone, you can make a huge impact on your college community. Uploading takes less than 60 seconds and requires no account registration."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "steps",
    "text": "Step-by-Step Upload Walkthrough"
  },
  {
    "type": "list",
    "listType": "ordered",
    "items": [
      "<b>1. Open the Uploader:</b> Go to the <a href=\"/upload\">Upload Question Paper portal at /upload</a>.",
      "<b>2. Choose Your Degree:</b> Select your course from the dropdown (e.g., <i>MCA</i>, <i>BCA</i>, <i>B.Sc Computer Science</i>). See all options on the <a href=\"/courses\">Courses directory</a>.",
      "<b>3. Select Semester:</b> Choose the semester when this exam was held (Semester 1 through Semester 6).",
      "<b>4. Select or Type Paper Name:</b> Pick the subject from the registered list. If it's a newly introduced elective or special paper, choose <i>'Other / Add New Subject'</i> and type the title.",
      "<b>5. Specify Exam Year & Type:</b> Enter the year printed on the question booklet (e.g., <i>2024</i>) and choose whether it was <i>Regular</i>, <i>Back</i>, or <i>Mid Sem</i>.",
      "<b>6. Add Paper Code (Optional):</b> If visible on the top corner of the paper (e.g., <code>CS-204</code>), enter it to help students find it faster.",
      "<b>7. Attach Clear Photos:</b> Select all pages in sequential order (Page 1, Page 2, Page 3...). You can upload directly from your phone camera or gallery.",
      "<b>8. Tap Submit:</b> Hit <b>Submit Question Paper</b>. That's it!"
    ]
  },
  {
    "type": "callout",
    "calloutType": "tip",
    "title": "Client-Side Compression",
    "text": "You don't need to resize or compress your images before uploading. Our uploader automatically optimizes your photos to lightweight WebP format right in your browser before transmitting them to Cloudflare R2."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "after-submission",
    "text": "What Happens After Submission?"
  },
  {
    "type": "paragraph",
    "text": "Your submission enters our verification queue. A volunteer moderator checks that the images are legible and properly ordered. Once approved (usually within 12-24 hours), the paper appears on the live <a href=\"/questions\">Question Bank</a> for everyone to access. Read our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "maintenance-policy",
    "text": "Maintenance Mode & Upload Availability"
  },
  {
    "type": "callout",
    "calloutType": "info",
    "title": "Scheduled Maintenance Policy",
    "text": "During periodic system maintenance or database updates, a prominent alert banner is displayed at the top of the website and submissions on the Upload portal are temporarily paused. This ensures zero data loss during infrastructure upgrades. Browsing, searching, and downloading existing archived papers remains fully functional at all times."
  },
  {
    "type": "related",
    "items": [
      {
        "path": "/docs/uploading-papers/upload-guidelines",
        "title": "Upload Guidelines",
        "description": "Rules and criteria for accepted question papers."
      },
      {
        "path": "/docs/uploading-papers/image-requirements",
        "title": "Image Requirements",
        "description": "How to photograph papers clearly using any smartphone camera."
      },
      {
        "path": "/docs/contributing/contributing-to-mpc-questions",
        "title": "Contributing Guide",
        "description": "How students and alumni can support and expand the archive."
      }
    ]
  }
]$json$::jsonb,
updated_at = NOW()
WHERE slug = 'how-to-upload-a-question-paper';

UPDATE public.docs
SET content = $json$[
  {
    "type": "paragraph",
    "text": "We designed MPC Questions with one overarching priority: <b>lightning speed</b>. When a student is sitting in the library, traveling on a bus, or revising at 2:00 AM before a morning exam, they need instantaneous access without lag, paywalls, or endless redirects."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "lifecycle",
    "text": "The 4-Step Life Cycle of Every Paper"
  },
  {
    "type": "list",
    "listType": "ordered",
    "items": [
      "<b>1. Student Submission:</b> A student captures photos of their physical examination booklet and visits our <a href=\"/upload\">Upload Question Paper portal</a>. They select their department from the <a href=\"/courses\">Courses directory</a>, pick their semester, enter the subject name, year, and upload the pages.",
      "<b>2. Client-Side WebP Compression:</b> Before any image leaves your smartphone or laptop, our browser engine automatically compresses it into modern WebP format at 85% quality with a maximum dimension of 1400px. This reduces a heavy 8 MB camera photo down to ~200 KB without sacrificing text sharpness, saving your mobile data.",
      "<b>3. Moderation & Verification:</b> Submissions enter a private verification queue where student moderators confirm that the pages are clear, properly ordered, free of private student data, and categorized under the right subject code. Learn more in our <a href=\"/docs/contributing/contributing-to-mpc-questions\">Contributing Guide</a>.",
      "<b>4. Global Delivery:</b> Once approved, the paper is assigned a standardized title and published immediately to the live <a href=\"/questions\">Question Bank</a>, searchable by code, subject name, or year via the <a href=\"/search\">Search engine</a>."
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "notices-and-circulars",
    "text": "Official Examination Notices Board"
  },
  {
    "type": "paragraph",
    "text": "Beyond question papers, students can stay up-to-date with official exam notifications, form fill-up dates, schedule revisions, and college circulars on our dedicated <a href=\"/notices\">Examination Notices Board</a> at <code>/notices</code>. Notices are organized with urgency badges (Urgent, Exam, General, Syllabus) and provide direct links to official documents and schedules."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "permanent-urls",
    "text": "Permanent Crawlable URLs & Search Indexing"
  },
  {
    "type": "paragraph",
    "text": "Every archived paper and academic category has a permanent, human-readable URL. Search engines and AI research tools index these pages directly, allowing students to discover papers via Google or Bing without navigating deep menus:"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Paper Permanent URL:</b> <code>/questions/:id</code> (direct, shareable link to any specific paper)",
      "<b>Course Index:</b> <code>/courses/:slug</code> (complete curriculum archive for a specific degree)",
      "<b>Subject Archive:</b> <code>/subjects/:slug</code> (all years and exam types for a single subject)",
      "<b>Year Archive:</b> <code>/years/:year</code> (chronological index for past examination sessions)"
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "navigating-archive",
    "text": "Navigating the Archive Efficiently"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Direct Search (Ctrl + K):</b> Press <code>Ctrl + K</code> (or <code>Cmd + K</code> on Mac) or open the <a href=\"/search\">Search Portal</a> to immediately search by subject title, paper code, or degree acronym.",
      "<b>Department Browsing:</b> If you want to see all registered subjects semester-by-semester, visit the <a href=\"/courses\">Courses page</a> and select your honors or degree programme (e.g., MCA, BCA, B.Sc Computer Science)."
    ]
  },
  {
    "type": "callout",
    "calloutType": "tip",
    "title": "Offline Study & ZIP Downloads",
    "text": "When you find your paper in the <a href=\"/questions\">Question Bank</a>, tap <b>Download ZIP</b> to save all pages packaged in a single zip archive on your phone or laptop. Check our <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads Guide</a> for details."
  },
  {
    "type": "related",
    "items": [
      {
        "path": "/docs/finding-question-papers/searching-question-papers",
        "title": "Searching Question Papers",
        "description": "Learn how to use keywords, paper codes, and filters to find papers in seconds."
      },
      {
        "path": "/docs/finding-question-papers/understanding-question-paper-details",
        "title": "Understanding Question Paper Details",
        "description": "Breakdown of paper metadata, page viewers, and controls."
      },
      {
        "path": "/notices",
        "title": "Examination Notices Board",
        "description": "Browse official exam notifications, form fill-up deadlines, and college circulars."
      }
    ]
  }
]$json$::jsonb,
updated_at = NOW()
WHERE slug = 'how-mpc-questions-works';

UPDATE public.docs
SET content = $json$[
  {
    "type": "paragraph",
    "text": "Every question paper in the <a href=\"/questions\">Question Bank</a> includes high-resolution page scans alongside structured academic metadata. Understanding this metadata ensures you are preparing for the right syllabus and exam format."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "title-format",
    "text": "Standardized Title Format"
  },
  {
    "type": "paragraph",
    "text": "To avoid messy metadata dumps (like <i>'MCA-DBMS-Sem2-2024-Regular-final.pdf'</i>), our system automatically standardizes every paper title to a clean, human format:"
  },
  {
    "type": "quote",
    "text": "{Course} {ordinal} Semester {Paper Name}",
    "author": "MPC Questions Title Standard"
  },
  {
    "type": "paragraph",
    "text": "Examples of standardized titles you will see across the website:"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<code>MCA 2nd Semester Database Management Systems</code>",
      "<code>BCA 1st Semester Programming in C</code>",
      "<code>B.Sc Computer Science 3rd Semester Operating Systems</code>",
      "<code>B.Com 4th Semester Corporate Accounting</code>"
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "attributes",
    "text": "Metadata Attributes Explained"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Course:</b> The academic degree programme (e.g. MCA, BCA). Explore all on the <a href=\"/courses\">Courses page</a>.",
      "<b>Semester:</b> The academic semester term (1st through 6th).",
      "<b>Paper Name:</b> The full subject title as defined in the official MPC Autonomous College syllabus.",
      "<b>Paper Code:</b> The syllabus classification code printed on the question booklet (e.g., <code>CS-204</code>, <code>CC-IV</code>). Learn more in <a href=\"/docs/academic-structure/courses\">Courses & Streams Guide</a>.",
      "<b>Exam Year:</b> The calendar year when the exam was held (e.g., 2024).",
      "<b>Exam Type:</b> Indicates whether the sitting was <i>Regular</i>, <i>Back / Improvement</i>, or <i>Mid Sem</i>. See <a href=\"/docs/academic-structure/exam-types\">Exam Types Guide</a>."
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "viewer-features",
    "text": "Interactive Viewer Controls & Shortcuts"
  },
  {
    "type": "paragraph",
    "text": "The built-in paper reader is optimized for desktop and mobile reading with advanced inspection controls:"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Thumbnail Page Strip:</b> Click thumbnails in the bottom strip to jump instantly between pages without scrolling.",
      "<b>Zoom & Pan:</b> Use the zoom buttons or mouse wheel / pinch gestures to inspect fine mathematical notation, circuit diagrams, and compact typography.",
      "<b>Fullscreen Mode (Hotkey 'F'):</b> Press <code>F</code> on your keyboard or tap the Fullscreen icon for an immersive, distraction-free reading experience.",
      "<b>Keyboard Navigation:</b> Press Left Arrow (<code>←</code>) and Right Arrow (<code>→</code>) to flip between pages without moving your mouse.",
      "<b>One-Click ZIP Download:</b> Download the entire paper package packaged as a single ZIP archive. Read the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a>.",
      "<b>Permanent Shareable URL:</b> Copy the permanent URL (e.g., <code>/questions/90a1c3e6-c0d1-41f9-a878-7f35addf8db3</code>) to share directly with classmates on WhatsApp or study groups."
    ]
  },
  {
    "type": "related",
    "items": [
      {
        "path": "/docs/downloading-papers/downloading-question-papers",
        "title": "Downloading Question Papers",
        "description": "How to save individual pages or full bundles for offline study."
      },
      {
        "path": "/docs/academic-structure/exam-types",
        "title": "Exam Types Guide",
        "description": "Differences between Regular, Back, and Mid-Sem examinations."
      },
      {
        "path": "/docs/academic-structure/courses",
        "title": "Courses and Streams",
        "description": "Explore academic programs and syllabi at MPC Autonomous College."
      }
    ]
  }
]$json$::jsonb,
updated_at = NOW()
WHERE slug = 'understanding-question-paper-details';

UPDATE public.docs
SET content = $json$[
  {
    "type": "paragraph",
    "text": "Have questions about how to use MPC Questions? Here are direct, straightforward answers to common questions from students."
  },
  {
    "type": "heading",
    "level": 2,
    "id": "general",
    "text": "General Questions"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Is MPC Questions free to use?</b><br/>Yes, 100% free! There are no paid tiers, subscriptions, or paywalls. All papers in the <a href=\"/questions\">Question Bank</a> are open to all students.",
      "<b>Do I need an account to browse or download papers?</b><br/>No account is required. You can search, view, and download papers immediately without logging in.",
      "<b>Can I use this site on my smartphone?</b><br/>Yes! The entire website is responsive and optimized for mobile devices, including touch zoom in the paper viewer.",
      "<b>Why is a specific question paper missing?</b><br/>If a paper isn't appearing on the <a href=\"/search\">Search portal</a> or in your <a href=\"/courses\">Course directory</a>, it means nobody has uploaded it yet! You can help your classmates by uploading your copy on the <a href=\"/upload\">Upload page</a>.",
      "<b>How do I download an entire paper at once?</b><br/>Open any question paper in the viewer and tap the <b>Download ZIP</b> button. See the <a href=\"/docs/downloading-papers/zip-downloads\">ZIP Downloads guide</a> for details."
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "features-and-notices",
    "text": "Features, Notices & Navigation"
  },
  {
    "type": "list",
    "listType": "bullet",
    "items": [
      "<b>Where can I find official examination circulars and notifications?</b><br/>Check the <a href=\"/notices\">Examination Notices Board</a> at <code>/notices</code> for college announcements, schedule revisions, and form fill-up updates.",
      "<b>Does the paper viewer have keyboard shortcuts?</b><br/>Yes! Press <code>F</code> for Fullscreen, Left/Right arrow keys (<code>←</code> / <code>→</code>) to switch pages, and <code>Esc</code> to exit fullscreen.",
      "<b>What happens during Scheduled Maintenance?</b><br/>If the site is undergoing maintenance, a prominent alert banner is displayed. You can continue reading and downloading past papers normally, while student uploads are temporarily paused to protect data integrity.",
      "<b>Can I share a direct link to a paper with my classmates?</b><br/>Yes! Every paper has a permanent URL in the format <code>/questions/:id</code> that works on both mobile and desktop."
    ]
  },
  {
    "type": "heading",
    "level": 2,
    "id": "support",
    "text": "Contact & Feedback"
  },
  {
    "type": "paragraph",
    "text": "If your question wasn't answered here, please visit our <a href=\"/contact\">Contact Page</a> to send a message directly to our team."
  },
  {
    "type": "related",
    "items": [
      {
        "path": "/docs/getting-started/about-mpc-questions",
        "title": "About MPC Questions",
        "description": "Learn about the mission and history of the project."
      },
      {
        "path": "/docs/getting-started/how-mpc-questions-works",
        "title": "How MPC Questions Works",
        "description": "Understand the architecture, verification, and features."
      },
      {
        "path": "/docs/help-and-community/contact",
        "title": "Contact and Support",
        "description": "How to get in touch with our team."
      }
    ]
  }
]$json$::jsonb,
updated_at = NOW()
WHERE slug = 'faq';
