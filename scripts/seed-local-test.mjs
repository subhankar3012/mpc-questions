/**
 * MPC Questions v2: Isolated Local Database Seed Script
 * Populates ONLY the local PGlite PostgreSQL staging DB (zero production touch):
 * - 4 MPC Departments (Self-Financing, Science, Commerce, Arts)
 * - 6 Courses (MCA, BCA, B.Sc. CS, B.Sc. Physics, B.Com, B.A. English) + 34 Semesters
 * - 20 Approved Question Posts (auto-generated title/slug via trigger + rich OCR HTML + images)
 * - 3 Pending Question Posts (for moderation queue & RLS isolation testing)
 * - 3 Syllabi (with private uploaded_by_email for PII protection verification)
 * - 1 Local Test Admin User (`admin@mpc-local.test`)
 */

import crypto from "node:crypto";
import { bootstrapSupabaseBase, openLocalDb } from "./local-dev/lib.mjs";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const digest = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}

function makeRichQuestionsHtml(subjectName, code, courseShort, sem, year, q1, q2, q3) {
  return `
<div class="paper-section">
  <h3 class="section-title">Group-A: Short Answer Questions (Compulsory)</h3>
  <div class="question-item" id="q-1">
    <div class="q-meta"><span class="q-num">Q.1</span><span class="q-marks">[10 Marks]</span></div>
    <div class="q-body"><p>${q1}</p></div>
  </div>
</div>
<div class="paper-section">
  <h3 class="section-title">Group-B: Long Answer Questions (${courseShort} Sem ${sem} · ${code || subjectName} · ${year})</h3>
  <div class="question-item" id="q-2">
    <div class="q-meta"><span class="q-num">Q.2</span><span class="q-marks">[15 Marks]</span></div>
    <div class="q-body"><p>${q2}</p><div class="or-divider"><span>OR</span></div><p>${q3}</p></div>
  </div>
</div>`.trim();
}

const DEPARTMENTS = [
  // UG: BA (21)
  { name: "BA Anthropology", shortName: "BA ANTH", slug: "ba-anthropology", level: "UG", duration: 8, sortOrder: 1 },
  { name: "BA Economics", shortName: "BA ECO", slug: "ba-economics", level: "UG", duration: 8, sortOrder: 2 },
  { name: "BA Education", shortName: "BA EDN", slug: "ba-education", level: "UG", duration: 8, sortOrder: 3 },
  { name: "BA English", shortName: "BA ENG", slug: "ba-english", level: "UG", duration: 8, sortOrder: 4 },
  { name: "BA Geography", shortName: "BA GEO", slug: "ba-geography", level: "UG", duration: 8, sortOrder: 5 },
  { name: "BA Hindi", shortName: "BA HIN", slug: "ba-hindi", level: "UG", duration: 8, sortOrder: 6 },
  { name: "BA History", shortName: "BA HIST", slug: "ba-history", level: "UG", duration: 8, sortOrder: 7 },
  { name: "BA Home Science", shortName: "BA H.SC", slug: "ba-home-science", level: "UG", duration: 8, sortOrder: 8 },
  { name: "BA Philosophy", shortName: "BA PHIL", slug: "ba-philosophy", level: "UG", duration: 8, sortOrder: 9 },
  { name: "BA Industrial Sociology", shortName: "BA IND.SOC", slug: "ba-industrial-sociology", level: "UG", duration: 8, sortOrder: 10 },
  { name: "BA Odia", shortName: "BA ODIA", slug: "ba-odia", level: "UG", duration: 8, sortOrder: 11 },
  { name: "BA Political Science", shortName: "BA POL.SC", slug: "ba-political-science", level: "UG", duration: 8, sortOrder: 12 },
  { name: "BA Psychology", shortName: "BA PSY", slug: "ba-psychology", level: "UG", duration: 8, sortOrder: 13 },
  { name: "BA Public Administration", shortName: "BA PUB.ADM", slug: "ba-public-administration", level: "UG", duration: 8, sortOrder: 14 },
  { name: "BA Sanskrit", shortName: "BA SKT", slug: "ba-sanskrit", level: "UG", duration: 8, sortOrder: 15 },
  { name: "BA Santali", shortName: "BA SAN", slug: "ba-santali", level: "UG", duration: 8, sortOrder: 16 },
  { name: "BA Sociology", shortName: "BA SOC", slug: "ba-sociology", level: "UG", duration: 8, sortOrder: 17 },
  { name: "BA Statistics", shortName: "BA STAT", slug: "ba-statistics", level: "UG", duration: 8, sortOrder: 18 },
  { name: "BA Tourism and Hospitality Management (SFC)", shortName: "BA THM", slug: "ba-thm-sfc", level: "UG", duration: 8, sortOrder: 19 },
  { name: "BA Personal Management & Industrial Relation (SFC)", shortName: "BA PMIR", slug: "ba-pmir-sfc", level: "UG", duration: 8, sortOrder: 20 },
  { name: "BA Journalism and Mass Communication (SFC)", shortName: "BA JMC", slug: "ba-jmc-sfc", level: "UG", duration: 8, sortOrder: 21 },
  // UG: B.Com & Int. B.Ed.
  { name: "B.Com Commerce", shortName: "B.Com", slug: "bcom", level: "UG", duration: 8, sortOrder: 22 },
  { name: "Int. B.Ed. Arts (ITEP)", shortName: "Int. B.Ed. Arts", slug: "int-bed-arts-itep", level: "UG", duration: 8, sortOrder: 23 },
  { name: "Int. B.Ed. Science (ITEP)", shortName: "Int. B.Ed. Sci", slug: "int-bed-science-itep", level: "UG", duration: 8, sortOrder: 24 },
  // UG: B.Sc.
  { name: "B.Sc. Chemistry", shortName: "B.Sc. Chem", slug: "bsc-chemistry", level: "UG", duration: 8, sortOrder: 25 },
  { name: "B.Sc. Geology", shortName: "B.Sc. Geol", slug: "bsc-geology", level: "UG", duration: 8, sortOrder: 26 },
  { name: "B.Sc. Mathematics", shortName: "B.Sc. Math", slug: "bsc-mathematics", level: "UG", duration: 8, sortOrder: 27 },
  { name: "B.Sc. Physics", shortName: "B.Sc. Physics", slug: "bsc-physics", level: "UG", duration: 8, sortOrder: 28 },
  { name: "B.Sc. Botany", shortName: "B.Sc. Bot", slug: "bsc-botany", level: "UG", duration: 8, sortOrder: 29 },
  { name: "B.Sc. Zoology", shortName: "B.Sc. Zool", slug: "bsc-zoology", level: "UG", duration: 8, sortOrder: 30 },
  { name: "B.Sc. Computer Science (SFC)", shortName: "B.Sc. CS", slug: "bsc-cs", level: "UG", duration: 8, sortOrder: 31 },
  { name: "B.Sc. (Hons.) Data Science (PPP - SFC)", shortName: "B.Sc. DS", slug: "bsc-data-science-sfc", level: "UG", duration: 8, sortOrder: 32 },
  { name: "B.Sc. ITM (PPP - SFC)", shortName: "B.Sc. ITM", slug: "bsc-itm-sfc", level: "UG", duration: 8, sortOrder: 33 },
  // UG: BBA & BCA
  { name: "BBA (SFC)", shortName: "BBA", slug: "bba-sfc", level: "UG", duration: 8, sortOrder: 34 },
  { name: "BCA (PPP - SFC)", shortName: "BCA", slug: "bca", level: "UG", duration: 8, sortOrder: 35 },
  // PG: MA (17)
  { name: "MA Anthropology", shortName: "MA ANTH", slug: "ma-anthropology", level: "PG", duration: 4, sortOrder: 36 },
  { name: "MA Economics", shortName: "MA ECO", slug: "ma-economics", level: "PG", duration: 4, sortOrder: 37 },
  { name: "MA Education", shortName: "MA EDN", slug: "ma-education", level: "PG", duration: 4, sortOrder: 38 },
  { name: "MA English", shortName: "MA ENG", slug: "ma-english", level: "PG", duration: 4, sortOrder: 39 },
  { name: "MA Geography", shortName: "MA GEO", slug: "ma-geography", level: "PG", duration: 4, sortOrder: 40 },
  { name: "MA Hindi", shortName: "MA HIN", slug: "ma-hindi", level: "PG", duration: 4, sortOrder: 41 },
  { name: "MA History", shortName: "MA HIST", slug: "ma-history", level: "PG", duration: 4, sortOrder: 42 },
  { name: "MA Odia", shortName: "MA ODIA", slug: "ma-odia", level: "PG", duration: 4, sortOrder: 43 },
  { name: "MA Philosophy", shortName: "MA PHIL", slug: "ma-philosophy", level: "PG", duration: 4, sortOrder: 44 },
  { name: "MA Political Science", shortName: "MA POL.SC", slug: "ma-political-science", level: "PG", duration: 4, sortOrder: 45 },
  { name: "MA Psychology", shortName: "MA PSY", slug: "ma-psychology", level: "PG", duration: 4, sortOrder: 46 },
  { name: "MA Public Administration", shortName: "MA PUB.ADM", slug: "ma-public-administration", level: "PG", duration: 4, sortOrder: 47 },
  { name: "MA Sanskrit", shortName: "MA SKT", slug: "ma-sanskrit", level: "PG", duration: 4, sortOrder: 48 },
  { name: "MA Santali", shortName: "MA SAN", slug: "ma-santali", level: "PG", duration: 4, sortOrder: 49 },
  { name: "MA Sociology", shortName: "MA SOC", slug: "ma-sociology", level: "PG", duration: 4, sortOrder: 50 },
  { name: "MA Statistics", shortName: "MA STAT", slug: "ma-statistics", level: "PG", duration: 4, sortOrder: 51 },
  { name: "MA Journalism and Mass Communication (SFC)", shortName: "MA JMC", slug: "ma-jmc-sfc", level: "PG", duration: 4, sortOrder: 52 },
  // PG: MSW & M.Com
  { name: "MSW (Master of Social Work - SFC)", shortName: "MSW", slug: "msw-sfc", level: "PG", duration: 4, sortOrder: 53 },
  { name: "M.Com Commerce", shortName: "M.Com", slug: "mcom-commerce", level: "PG", duration: 4, sortOrder: 54 },
  { name: "M.Com Entrepreneurship (SFC)", shortName: "M.Com Ent", slug: "mcom-entrepreneurship-sfc", level: "PG", duration: 4, sortOrder: 55 },
  // PG: M.Sc.
  { name: "M.Sc. Bio Chemistry (SFC)", shortName: "M.Sc. Biochem", slug: "msc-biochemistry-sfc", level: "PG", duration: 4, sortOrder: 56 },
  { name: "M.Sc. Botany", shortName: "M.Sc. Bot", slug: "msc-botany", level: "PG", duration: 4, sortOrder: 57 },
  { name: "M.Sc. Chemistry", shortName: "M.Sc. Chem", slug: "msc-chemistry", level: "PG", duration: 4, sortOrder: 58 },
  { name: "M.Sc. Geology", shortName: "M.Sc. Geol", slug: "msc-geology", level: "PG", duration: 4, sortOrder: 59 },
  { name: "M.Sc. Mathematics", shortName: "M.Sc. Math", slug: "msc-mathematics", level: "PG", duration: 4, sortOrder: 60 },
  { name: "M.Sc. Physics", shortName: "M.Sc. Physics", slug: "msc-physics", level: "PG", duration: 4, sortOrder: 61 },
  { name: "M.Sc. Microbiology (SFC)", shortName: "M.Sc. Micro", slug: "msc-microbiology-sfc", level: "PG", duration: 4, sortOrder: 62 },
  { name: "M.Sc. Zoology", shortName: "M.Sc. Zool", slug: "msc-zoology", level: "PG", duration: 4, sortOrder: 63 },
  { name: "M.Sc. Information Technology and Management (SFC)", shortName: "M.Sc. ITM", slug: "msc-itm-sfc", level: "PG", duration: 4, sortOrder: 64 },
  { name: "M.Sc. in Computer Science (PPP - SFC)", shortName: "M.Sc. CS", slug: "msc-cs-sfc", level: "PG", duration: 4, sortOrder: 65 },
  // PG: MBA, MCA & Diploma
  { name: "MBA (PPP - SFC)", shortName: "MBA", slug: "mba-sfc", level: "PG", duration: 4, sortOrder: 66 },
  { name: "MCA (PPP - SFC)", shortName: "MCA", slug: "mca", level: "PG", duration: 4, sortOrder: 67 },
  { name: "PGDCA (PPP - SFC)", shortName: "PGDCA", slug: "pgdca-sfc", level: "PG", duration: 2, sortOrder: 68 },
];

const EXAM_TYPE_MAP = { Regular: "Semester", Back: "Semester", Mid: "Mid Semester", Practical: "Practical" };

const APPROVED_POSTS = [
  {
    courseSlug: "mca", sem: 1, subject: "Database Management Systems", code: "MCA-102", examType: "Regular", year: 2025,
    q1: "Define ACID properties, weak entity sets, and foreign key referential integrity.",
    q2: "Normalize a student enrollment relation up to BCNF and verify lossless join decomposition.",
    q3: "Explain B+ tree indexing and two-phase locking concurrency control protocols.",
  },
  {
    courseSlug: "mca", sem: 1, subject: "Data Structures & Algorithms", code: "MCA-101", examType: "Regular", year: 2025,
    q1: "Compare asymptotic time complexity of merge sort, quick sort, and heap sort.",
    q2: "Derive Dijkstra shortest path correctness and trace dynamic programming for LCS.",
    q3: "Explain AVL tree rotations with insertion examples for LL, RR, LR, and RL cases.",
  },
  {
    courseSlug: "mca", sem: 2, subject: "Operating Systems", code: "MCA-201", examType: "Regular", year: 2024,
    q1: "Distinguish between pre-emptive SJF scheduling and round-robin scheduling.",
    q2: "Illustrate Banker's deadlock avoidance algorithm with resource request verification.",
    q3: "Analyze page replacement faults for FIFO, LRU, and Optimal strategies.",
  },
  {
    courseSlug: "mca", sem: 2, subject: "Computer Networks", code: "MCA-203", examType: "Back", year: 2024,
    q1: "Compare OSI seven-layer model with TCP/IP suite and explain CIDR subnetting.",
    q2: "Explain Selective Repeat ARQ and TCP congestion control slow-start phase.",
    q3: "Describe OSPF link-state routing vs RIP distance-vector convergence.",
  },
  {
    courseSlug: "mca", sem: 3, subject: "Compiler Design", code: "MCA-302", examType: "Mid", year: 2023,
    q1: "Remove left recursion from arithmetic expression grammar and compute FIRST/FOLLOW.",
    q2: "Construct SLR(1) parsing table and detect shift-reduce conflicts.",
    q3: "Explain syntax-directed translation and three-address intermediate code generation.",
  },
  {
    courseSlug: "bca", sem: 1, subject: "Programming in C", code: "BCA-1.1", examType: "Regular", year: 2025,
    q1: "Differentiate call by value vs call by reference with pointer swap example.",
    q2: "Write recursive functions for Fibonacci series and binary search on sorted arrays.",
    q3: "Explain structures, unions, and dynamic memory allocation (`malloc`/`calloc`/`free`).",
  },
  {
    courseSlug: "bca", sem: 2, subject: "Discrete Mathematics", code: "BCA-2.2", examType: "Regular", year: 2024,
    q1: "ProveDe Morgan laws and equivalence relations using truth tables and Hasse diagrams.",
    q2: "Solve linear recurrence relations using characteristic roots and Pigeonhole principle.",
    q3: "Check isomorphism between planar graphs using Euler formula $V - E + F = 2$.",
  },
  {
    courseSlug: "bca", sem: 3, subject: "Web Technologies", code: "BCA-3.3", examType: "Regular", year: 2024,
    q1: "Explain semantic HTML5 elements, CSS Grid vs Flexbox layout models.",
    q2: "Demonstrate client-side form validation and asynchronous `fetch` JSON handling.",
    q3: "Compare session cookies, JWT stateless authentication, and RESTful HTTP status codes.",
  },
  {
    courseSlug: "bca", sem: 4, subject: "Software Engineering", code: "BCA-4.1", examType: "Back", year: 2023,
    q1: "Contrast Agile Scrum iterative sprints with traditional Waterfall SDLC.",
    q2: "Draw Level-0 and Level-1 DFDs for an autonomous college library system.",
    q3: "Explain black-box boundary value testing vs cyclomatic complexity white-box testing.",
  },
  {
    courseSlug: "bsc-cs", sem: 1, subject: "Computer System Architecture", code: "CS-CC-1", examType: "Regular", year: 2025,
    q1: "Simplify a 4-variable Boolean expression using Karnaugh Map with don't-care terms.",
    q2: "Design combinational 4-bit ripple carry adder and 8:1 multiplexer circuits.",
    q3: "Explain microprogrammed control unit, instruction pipelining hazards, and cache mapping.",
  },
  {
    courseSlug: "bsc-cs", sem: 3, subject: "Design & Analysis of Algorithms", code: "CS-CC-6", examType: "Regular", year: 2024,
    q1: "Define Big-O, Omega, and Theta notations with Master Theorem recurrences.",
    q2: "Compare Kruskal and Prim minimum spanning tree algorithms on weighted graphs.",
    q3: "Solve 0/1 Knapsack problem via dynamic programming vs Greedy fractional knapsack.",
  },
  {
    courseSlug: "bsc-cs", sem: 5, subject: "Theory of Computation", code: "CS-CC-11", examType: "Regular", year: 2024,
    q1: "Convert NFA with epsilon transitions into an equivalent minimal DFA.",
    q2: "Prove non-regularity using Pumping Lemma and convert CFG to Chomsky Normal Form.",
    q3: "Design a Turing Machine accepting palindrome strings over alphabet `{0, 1}`.",
  },
  {
    courseSlug: "bsc-physics", sem: 1, subject: "Mathematical Physics-I", code: "PHY-CC-1", examType: "Regular", year: 2025,
    q1: "State Gauss divergence theorem and Stokes curl theorem in curvilinear coordinates.",
    q2: "Solve second-order homogeneous ODEs via Frobenius power series expansion.",
    q3: "Verify orthogonality of Legendre polynomials and Dirac delta identities.",
  },
  {
    courseSlug: "bsc-physics", sem: 2, subject: "Electricity and Magnetism", code: "PHY-CC-4", examType: "Regular", year: 2024,
    q1: "Derive Poisson and Laplace equations from Gauss law in dielectrics.",
    q2: "Obtain Biot-Savart magnetic field inside a solenoid and Faraday Lenz law EMF.",
    q3: "Derive Maxwell electromagnetic wave equations in vacuum and Poynting vector.",
  },
  {
    courseSlug: "bsc-physics", sem: 3, subject: "Thermal Physics", code: "PHY-CC-5", examType: "Mid", year: 2023,
    q1: "State Zeroth, First, and Second laws of Thermodynamics with Carnot efficiency.",
    q2: "Derive Maxwell thermodynamic relations and Clausius-Clapeyron latent heat equation.",
    q3: "Explain Joule-Thomson cooling effect and inversion temperature for van der Waals gas.",
  },
  {
    courseSlug: "bsc-physics", sem: 5, subject: "Quantum Mechanics & Applications", code: "PHY-CC-11", examType: "Regular", year: 2022,
    q1: "State Heisenberg uncertainty principle and physical interpretation of wave function.",
    q2: "Solve time-independent Schrodinger equation for a 1D infinite potential well.",
    q3: "Derive ladder operator energy eigenvalues for the quantum harmonic oscillator.",
  },
  {
    courseSlug: "bcom", sem: 1, subject: "Financial Accounting", code: "COM-101", examType: "Regular", year: 2025,
    q1: "Explain accrual basis, materiality convention, and Ind-AS revenue recognition.",
    q2: "Prepare Trading, P&L Account and Balance Sheet with closing stock adjustments.",
    q3: "Compute depreciation under Straight Line and Diminishing Balance methods.",
  },
  {
    courseSlug: "bcom", sem: 2, subject: "Corporate Law", code: "COM-202", examType: "Regular", year: 2024,
    q1: "Distinguish between Memorandum of Association and Articles of Association.",
    q2: "Explain Doctrine of Ultra Vires and indoor management exceptions under Companies Act.",
    q3: "Summarize board meeting quorum rules and fiduciary duties of company directors.",
  },
  {
    courseSlug: "ba-english", sem: 1, subject: "Indian Classical Literature", code: "ENG-CC-1", examType: "Regular", year: 2025,
    q1: "Comment on Rasa theory in Bharata's Natyashastra with classical dramatic examples.",
    q2: "Analyze moral dharma conflicts and character agency in Kalidasa's Abhijnanasakuntalam.",
    q3: "Examine narrative framing and social critique in Vyasa's Mahabharata episodes.",
  },
  {
    courseSlug: "ba-english", sem: 2, subject: "British Poetry and Drama: 14th to 17th Centuries", code: "ENG-CC-3", examType: "Regular", year: 2024,
    q1: "Discuss heroic couplet satire in Chaucer's General Prologue to The Canterbury Tales.",
    q2: "Examine tragic ambition and conscience in Shakespeare's Macbeth.",
    q3: "Evaluate metaphysical conceit and spiritual paradox in John Donne's Holy Sonnets.",
  },
];

// Placed strictly in unused semesters / year 2026 so facet isolation proves 0 leakage
const PENDING_POSTS = [
  {
    courseSlug: "mca", sem: 4, subject: "Artificial Intelligence & Machine Learning", code: "MCA-401", examType: "Regular", year: 2026,
    q1: "Compare informed A* search heuristic admissibility with greedy best-first search.",
    q2: "Explain gradient descent backpropagation and bias-variance trade-off.",
    q3: "Derive support vector machine margin maximization dual formulation.",
  },
  {
    courseSlug: "bca", sem: 6, subject: "Cloud Computing Fundamentals", code: "BCA-6.2", examType: "Regular", year: 2026,
    q1: "Compare IaaS, PaaS, and SaaS deployment models with real student hosting examples.",
    q2: "Explain virtual machines vs OCI containers and horizontal autoscaling.",
    q3: "Discuss object storage durability, CDN edge caching, and serverless workers.",
  },
  {
    courseSlug: "bcom", sem: 6, subject: "Income Tax Law & Practice", code: "COM-603", examType: "Back", year: 2026,
    q1: "Distinguish agricultural income exemption vs capital gains indexation rules.",
    q2: "Compute taxable income from house property under self-occupied vs let-out rules.",
    q3: "Explain Section 80C and 80D deductions for resident individual taxpayers.",
  },
];

const SYLLABI = [
  {
    courseSlug: "mca",
    sem: null,
    year: 2024,
    session: "2024-2026",
    title: "MCA Complete 2-Year CBCS Curriculum Syllabus (2024 Regulation)",
    slug: "mca-complete-cbcs-syllabus-2024",
    desc: "# MCA CBCS Syllabus\n## Semester I\n- MCA-101 Data Structures\n- MCA-102 DBMS\n## Semester II\n- MCA-201 Operating Systems",
    email: "private-uploader-mca@mpc-local.test",
  },
  {
    courseSlug: "bsc-cs",
    sem: 1,
    year: 2025,
    session: "2025-2028",
    title: "B.Sc. Computer Science Semester 1 NEP Syllabus (2025)",
    slug: "bsc-cs-sem-1-nep-syllabus-2025",
    desc: "# B.Sc. Computer Science Sem I\n### CS-CC-1: Computer System Architecture\n- Logic Gates, K-Maps, CPU Control Unit",
    email: "private-uploader-cs@mpc-local.test",
  },
  {
    courseSlug: "bcom",
    sem: 1,
    year: 2025,
    session: "2025-2028",
    title: "B.Com Semester 1 Financial Accounting & Business Syllabus (2025)",
    slug: "bcom-sem-1-financial-accounting-syllabus-2025",
    desc: "# B.Com Sem I\n### COM-101: Financial Accounting\n- Journal, Ledger, Trial Balance, Final Accounts",
    email: "private-uploader-com@mpc-local.test",
  },
];

async function main() {
  const db = await openLocalDb();
  await bootstrapSupabaseBase(db);

  try {
    await db.exec("BEGIN");

    // Clean seedable tables safely (dev sandbox only)
    await db.exec(`
      TRUNCATE public.paper_questions, public.paper_images, public.question_papers,
               public.syllabi, public.semesters, public.departments,
               public.admin_audit_logs, public.admin_users,
               public.notice_buttons, public.notices, public.doc_links, public.docs, public.doc_sections
      CASCADE;
    `);

    // 1. Seed 1 Local Test Admin User
    const adminEmail = "admin@mpc-local.test";
    const adminPwdHash = hashPassword("MpcLocalAdmin#2026");
    const adminAuthRes = await db.query(
      `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
       VALUES ($1, $2, '{"name":"Local MPC Admin"}'::jsonb)
       ON CONFLICT (email) DO UPDATE SET encrypted_password = EXCLUDED.encrypted_password
       RETURNING id`,
      [adminEmail, adminPwdHash]
    );
    const adminUserId = adminAuthRes.rows[0].id;

    await db.query(
      `INSERT INTO public.admin_users (user_id, email, role, is_active)
       VALUES ($1, $2, 'super_admin', true)
       ON CONFLICT (email) DO UPDATE SET user_id = EXCLUDED.user_id, is_active = true`,
      [adminUserId, adminEmail]
    );

    // 2. Seed Unified MPC Departments (UG = 8 sems, PG = 4 sems) & Semesters
    const courseIds = new Map();
    const courseShorts = new Map();
    let semesterCount = 0;
    for (const d of DEPARTMENTS) {
      const r = await db.query(
        `INSERT INTO public.departments (name, short_name, slug, program_level, description, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (slug) DO UPDATE SET short_name = EXCLUDED.short_name, program_level = EXCLUDED.program_level
         RETURNING id`,
        [d.name, d.shortName, d.slug, d.level, d.description, d.sortOrder]
      );
      const did = r.rows[0].id;
      courseIds.set(d.slug, did);
      courseShorts.set(d.slug, d.shortName);

      for (let s = 1; s <= d.duration; s++) {
        await db.query(
          `INSERT INTO public.semesters (department_id, semester_number, name, is_active)
           VALUES ($1, $2, $3, true)
           ON CONFLICT (department_id, semester_number) DO NOTHING`,
          [did, s, `Semester ${s}`]
        );
        semesterCount++;
      }
    }

    // Helper to insert post + 2 mock images + normalized paper_questions
    async function insertPost(item, status) {
      const did = courseIds.get(item.courseSlug);
      const cShort = courseShorts.get(item.courseSlug);
      const mappedExamType = EXAM_TYPE_MAP[item.examType] || "Semester";

      const html = makeRichQuestionsHtml(item.subject, item.code, cShort, item.sem, item.year, item.q1, item.q2, item.q3);
      const jsonQs = [
        { q_no: "Q.1", marks: 10, question_html: `<p>${item.q1}</p>` },
        { q_no: "Q.2", marks: 15, question_html: `<p>${item.q2}</p>` },
      ];

      // title & slug left empty so SQL trigger auto-generates standardized canonical metadata
      const qpRes = await db.query(
        `INSERT INTO public.question_papers (
          department_id, semester, subject_name, subject_normalized, paper_code,
          exam_type, exam_year, title, slug, status, uploaded_by_name,
          extracted_questions_html, extracted_questions_json, ocr_status
        ) VALUES ($1, $2, $3, '', $4, $5, $6, '', '', $7, 'MPC Local Seed', $8, $9::jsonb, $10)
        ON CONFLICT (department_id, semester, subject_normalized, exam_type, exam_year) DO UPDATE
          SET updated_at = now()
        RETURNING id, slug, title`,
        [
          did,
          item.sem,
          item.subject,
          item.code,
          mappedExamType,
          item.year,
          status,
          html,
          JSON.stringify(jsonQs),
          status === "approved" ? "admin_verified" : "pending",
        ]
      );
      const qp = qpRes.rows[0];

      for (const pageNum of [1, 2]) {
        await db.query(
          `INSERT INTO public.paper_images (
            question_paper_id, storage_key, page_number, original_filename, mime_type, file_size, width, height
          ) VALUES ($1, $2, $3, $4, 'image/webp', 84200, 1200, 1697)
          ON CONFLICT (question_paper_id, page_number) DO NOTHING`,
          [qp.id, `question-papers/${qp.id}/page-0${pageNum}.webp`, pageNum, `page-0${pageNum}.webp`]
        );
      }

      await db.query(
        `INSERT INTO public.paper_questions (paper_id, question_number, question_text, marks, page_number, topic)
         VALUES ($1, 'Q.1', $2, 10, 1, $4), ($1, 'Q.2', $3, 15, 2, $4)`,
        [qp.id, item.q1, item.q2, item.subject]
      );

      return qp;
    }

    const seededApproved = [];
    for (const item of APPROVED_POSTS) {
      seededApproved.push(await insertPost(item, "approved"));
    }

    const seededPending = [];
    for (const item of PENDING_POSTS) {
      seededPending.push(await insertPost(item, "pending"));
    }

    // 4. Seed 3 Syllabi (with private uploaded_by_email to verify column PII guard)
    for (const syl of SYLLABI) {
      await db.query(
        `INSERT INTO public.syllabi (
          department_id, semester, regulation_year, academic_session, title, slug,
          file_url, storage_key, file_size, page_count, description,
          uploaded_by_name, uploaded_by_email, status, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 420000, 14, $9, 'Academic Coordinator', $10, 'approved', true)
        ON CONFLICT (slug) DO NOTHING`,
        [
          courseIds.get(syl.courseSlug),
          syl.sem,
          syl.year,
          syl.session,
          syl.title,
          syl.slug,
          `http://127.0.0.1:8787/syllabus/${syl.slug}.pdf`,
          `syllabus/${syl.slug}.pdf`,
          syl.desc,
          syl.email,
        ]
      );
    }

    // 5. Seed minimal donation/notice/docs defaults
    await db.query(`INSERT INTO public.donation_settings (id) VALUES ('primary') ON CONFLICT (id) DO NOTHING`);
    const secRes = await db.query(
      `INSERT INTO public.doc_sections (title, slug, description, sort_order, status)
       VALUES ('Getting Started', 'getting-started', 'Using MPC Questions archive', 1, 'published') RETURNING id`
    );
    await db.query(
      `INSERT INTO public.docs (section_id, title, slug, description, content, sort_order, status)
       VALUES ($1, 'How to Upload Question Papers', 'how-to-upload-a-question-paper', 'Step-by-step upload guide for MPC students.', '[]'::jsonb, 1, 'published')`,
      [secRes.rows[0].id]
    );

    await db.exec("COMMIT");

    console.log("==================================================");
    console.log("[local-seed] Local MPC Questions v2 DB Seeded!");
    console.log(`  Departments:    ${DEPARTMENTS.length} (${semesterCount} semester rows)`);
    console.log(`  Approved Posts: ${seededApproved.length}`);
    console.log(`  Pending Posts:  ${seededPending.length}`);
    console.log(`  Syllabi:        ${SYLLABI.length}`);
    console.log(`  Local Admin:    ${adminEmail}`);
    console.log("  Sample Approved Slug:", seededApproved[0].slug);
    console.log("==================================================");
  } catch (err) {
    await db.exec("ROLLBACK").catch(() => {});
    console.error("[local-seed] Failed:", err);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

main();
