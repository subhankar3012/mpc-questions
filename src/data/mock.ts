// Central mock data for MPC Questions (MPC Autonomous College, Baripada)
import type { ActivityItem, College, Course, ExamType, PendingUpload, QuestionPaper, Subject } from "@/types";

export const COLLEGES: College[] = [
  { id: "mpc", code: "MPC", name: "MPC Autonomous College", location: "Baripada, Mayurbhanj" },
  { id: "fm", code: "FM", name: "F.M. Autonomous College", location: "Balasore" },
  { id: "dh", code: "Dharanidhar", name: "Dharanidhar University", location: "Keonjhar" },
];

export const EXAM_TYPES: ExamType[] = [
  "End Semester",
  "Mid Semester",
  "Back Examination",
  "Internal",
  "Practical",
  "Other",
];

export const COURSES: Course[] = [
  { id: "bca", code: "BCA", name: "Bachelor of Computer Applications", semesters: 6, collegeId: "mpc" },
  { id: "bsc-itm", code: "B.Sc ITM", name: "B.Sc Information Technology & Management", semesters: 6, collegeId: "mpc" },
  { id: "bsc-cs", code: "B.Sc CS", name: "B.Sc Computer Science (Hons)", semesters: 6, collegeId: "mpc" },
  { id: "bcom", code: "B.Com", name: "Bachelor of Commerce (Hons)", semesters: 6, collegeId: "mpc" },
  { id: "ba", code: "BA", name: "Bachelor of Arts (Hons)", semesters: 6, collegeId: "mpc" },
  { id: "bsc", code: "B.Sc", name: "Bachelor of Science (Physical & Life)", semesters: 6, collegeId: "mpc" },
  { id: "mca", code: "MCA", name: "Master of Computer Applications", semesters: 4, collegeId: "mpc" },
  { id: "bba", code: "BBA", name: "Bachelor of Business Administration", semesters: 6, collegeId: "mpc" },
];

type RawSubject = [courseId: string, semester: number, shortName: string, name: string];

const RAW_SUBJECTS: RawSubject[] = [
  // BCA
  ["bca", 1, "C Programming", "Programming in C"],
  ["bca", 1, "Maths I", "Mathematics I (Foundational)"],
  ["bca", 1, "Digital Electronics", "Digital Electronics & Logic Design"],
  ["bca", 1, "English", "Communicative English & Soft Skills"],
  ["bca", 2, "Data Structures", "Data Structures using C"],
  ["bca", 2, "Maths II", "Mathematics II (Discrete Structures)"],
  ["bca", 2, "COA", "Computer Organization & Architecture"],
  ["bca", 2, "EVS", "Environmental Studies & Disaster Mgmt"],
  ["bca", 3, "OOP C++", "Object Oriented Programming with C++"],
  ["bca", 3, "Discrete Maths", "Discrete Mathematics"],
  ["bca", 3, "Software Engineering", "Software Engineering & Testing"],
  ["bca", 3, "Web Technologies", "Web Technologies & HTML/CSS/JS"],
  ["bca", 4, "DBMS", "Database Management Systems"],
  ["bca", 4, "Operating Systems", "Operating Systems & Shell"],
  ["bca", 4, "Computer Networks", "Data Communication & Computer Networks"],
  ["bca", 4, "Java", "Java Programming & OOPs"],
  ["bca", 5, "Python", "Python Programming & Scripting"],
  ["bca", 5, "Computer Graphics", "Computer Graphics & Multimedia"],
  ["bca", 5, "Cloud Computing", "Cloud Computing & Virtualization"],
  ["bca", 6, "AI", "Artificial Intelligence & Expert Systems"],
  ["bca", 6, "Mobile App Dev", "Mobile Application Development"],
  ["bca", 6, "Information Security", "Information Security & Cryptography"],

  // B.Sc ITM
  ["bsc-itm", 1, "IT Fundamentals", "Fundamentals of Information Technology"],
  ["bsc-itm", 1, "C Programming", "Structured Programming in C"],
  ["bsc-itm", 2, "Data Structures", "Data Structures using C"],
  ["bsc-itm", 3, "RDBMS", "Relational Database Management Systems"],
  ["bsc-itm", 4, "Operating Systems", "Operating Systems Architecture"],
  ["bsc-itm", 4, "Core Java", "Core Java Programming"],
  ["bsc-itm", 5, "Web Development", "Advanced Web Development"],
  ["bsc-itm", 6, "Network Security", "Network & Cyber Security"],

  // B.Sc CS
  ["bsc-cs", 1, "Programming Fundamentals", "Programming Fundamentals using C/C++"],
  ["bsc-cs", 2, "Data Structures", "Data Structures & Algorithms"],
  ["bsc-cs", 3, "Architecture", "Computer System Architecture"],
  ["bsc-cs", 4, "Algorithms", "Design and Analysis of Algorithms"],
  ["bsc-cs", 4, "Software Engineering", "Software Engineering Principles"],
  ["bsc-cs", 5, "Theory of Computation", "Theory of Computation & Automata"],
  ["bsc-cs", 6, "Artificial Intelligence", "Artificial Intelligence & ML"],

  // B.Com
  ["bcom", 1, "Financial Accounting", "Financial Accounting & Reporting"],
  ["bcom", 1, "Business Law", "Mercantile & Business Law"],
  ["bcom", 2, "Corporate Accounting", "Corporate Accounting & Standards"],
  ["bcom", 2, "Corporate Law", "Corporate & Company Law"],
  ["bcom", 3, "Cost Accounting", "Cost Accounting Principles"],
  ["bcom", 3, "Income Tax", "Income Tax Law & Practice"],
  ["bcom", 4, "Management Accounting", "Management Accounting"],
  ["bcom", 4, "GST & Customs", "Indirect Tax: GST & Customs"],
  ["bcom", 5, "Auditing", "Auditing & Corporate Governance"],
  ["bcom", 6, "Financial Mgmt", "Financial Management & Markets"],

  // BA
  ["ba", 1, "History of India", "History of India from Earliest Times"],
  ["ba", 1, "Political Theory", "Understanding Political Theory"],
  ["ba", 2, "Macroeconomics", "Principles of Macroeconomics"],
  ["ba", 2, "English Literature", "British Poetry & Drama"],
  ["ba", 3, "Indian Politics", "Indian Government & Politics"],
  ["ba", 4, "Public Administration", "Public Policy & Administration"],

  // B.Sc
  ["bsc", 1, "Mechanics", "Mechanics & General Physics"],
  ["bsc", 1, "Inorganic Chemistry", "Atomic Structure & Bonding"],
  ["bsc", 2, "Calculus & Geometry", "Differential Calculus & Analytical Geometry"],
  ["bsc", 2, "Organic Chemistry", "Basics of Hydrocarbons & Stereochemistry"],
  ["bsc", 3, "Electricity & Magnetism", "Electricity, Magnetism & EM Theory"],
  ["bsc", 4, "Thermal Physics", "Thermal Physics & Statistical Mechanics"],

  // MCA
  ["mca", 1, "DSA", "Data Structures & Algorithms in C++"],
  ["mca", 1, "Discrete Maths", "Discrete Mathematical Structures"],
  ["mca", 1, "Computer Architecture", "Computer Architecture & Microprocessors"],
  ["mca", 1, "Java", "Programming in Advanced Java"],
  ["mca", 2, "Advanced DBMS", "Advanced Database Management Systems"],
  ["mca", 2, "Operating Systems", "Advanced Operating Systems & Kernel"],
  ["mca", 2, "Software Engineering", "Agile Software Engineering"],
  ["mca", 2, "Computer Networks", "Computer Networks & Protocols"],
  ["mca", 3, "Machine Learning", "Machine Learning & Neural Nets"],
  ["mca", 3, "Web Frameworks", "Modern Web Frameworks"],
  ["mca", 3, "Cryptography", "Cryptography & Network Security"],
  ["mca", 4, "Big Data", "Big Data Analytics & Spark"],
  ["mca", 4, "Cloud Computing", "Cloud Computing & DevOps"],

  // BBA
  ["bba", 1, "POM", "Principles of Management"],
  ["bba", 1, "Business Economics", "Business Economics & Decision Making"],
  ["bba", 1, "Financial Accounting", "Financial Accounting for Managers"],
  ["bba", 1, "Business Communication", "Business Communication & Etiquette"],
  ["bba", 2, "OB", "Organizational Behaviour"],
  ["bba", 2, "Business Statistics", "Business Statistics & Probability"],
  ["bba", 2, "Cost Accounting", "Cost Accounting for Business"],
  ["bba", 3, "Marketing", "Marketing Management & Strategy"],
  ["bba", 3, "HRM", "Human Resource Management"],
  ["bba", 3, "Business Law", "Business Law & Regulatory Framework"],
  ["bba", 4, "Financial Management", "Corporate Financial Management"],
  ["bba", 4, "POM (Ops)", "Production & Operations Management"],
  ["bba", 4, "Research Methodology", "Business Research Methodology"],
  ["bba", 5, "Entrepreneurship", "Entrepreneurship Development"],
  ["bba", 5, "Income Tax", "Income Tax Law & Practice"],
  ["bba", 5, "Consumer Behaviour", "Consumer Behaviour & Research"],
  ["bba", 6, "Strategic Management", "Strategic Management & Policy"],
  ["bba", 6, "International Business", "International Business & Trade"],
  ["bba", 6, "E-Commerce", "E-Commerce & Digital Marketing"],
];

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\+\+/g, "pp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const SUBJECTS: Subject[] = RAW_SUBJECTS.map(([courseId, semester, shortName, name]) => ({
  id: `${courseId}-${slugify(shortName)}`,
  courseId,
  semester,
  shortName,
  name,
  collegeId: "mpc",
}));

// Subjects intentionally left without papers for the demo
const MISSING = new Set(["bca-mobile-app-dev", "bca-information-security", "mca-cryptography", "bba-e-commerce", "bba-consumer-behaviour"]);

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export const mockPages = (paperId: string, count: number) =>
  Array.from({ length: count }, (_, i) => `mock://${paperId}/${i + 1}`);

function buildPapers(): QuestionPaper[] {
  const rand = seeded(42);
  const papers: QuestionPaper[] = [];
  const years = [2025, 2024, 2023, 2022, 2021];

  SUBJECTS.forEach((sub) => {
    if (MISSING.has(sub.id)) return;
    const course = COURSES.find((c) => c.id === sub.courseId);
    if (!course) return;

    const popular = ["DBMS", "Operating Systems", "Java", "Python", "Data Structures", "C Programming", "Financial Accounting", "Algorithms"].includes(sub.shortName);

    years.forEach((year, yi) => {
      const types: ExamType[] = [];
      if (popular || rand() > 0.25) types.push("End Semester");
      if (popular ? yi < 3 : rand() > 0.65) types.push("Mid Semester");
      if (rand() > 0.90) types.push("Back Examination");

      types.forEach((examType) => {
        const id = `${sub.courseId}-${slugify(sub.shortName)}-${year}-${slugify(examType)}`;
        const month = examType === "Mid Semester" ? 2 : examType === "Back Examination" ? 8 : 5;
        const day = 1 + Math.floor(rand() * 26);
        papers.push({
          id,
          collegeId: "mpc",
          college: "MPC",
          subjectId: sub.id,
          subject: sub.name,
          subjectShort: sub.shortName,
          courseId: sub.courseId,
          course: course.code,
          semester: sub.semester,
          year,
          examType,
          pages: mockPages(id, examType === "Mid Semester" ? 2 : 3 + Math.floor(rand() * 2)),
          uploadedAt: new Date(Date.UTC(year, month, day, 10)).toISOString(),
          fileSize: 1800000 + Math.floor(rand() * 800000),
        });
      });
    });
  });

  // Recent papers for 2025
  const recentIds = [
    "bca-dbms-2025-end-semester",
    "bca-operating-systems-2025-end-semester",
    "bsc-itm-rdbms-2025-end-semester",
    "bsc-cs-algorithms-2025-end-semester",
    "bcom-corporate-accounting-2025-end-semester",
    "mca-machine-learning-2025-end-semester",
    "bba-marketing-2025-end-semester",
    "bca-java-2025-end-semester",
  ];
  recentIds.forEach((rid, i) => {
    const p = papers.find((x) => x.id === rid);
    if (p) p.uploadedAt = new Date(Date.UTC(2026, 0, 24 - i * 2, 9)).toISOString();
  });

  return papers;
}

export const PAPERS: QuestionPaper[] = buildPapers();

const sub = (id: string) => SUBJECTS.find((s) => s.id === id) || SUBJECTS[0];

const pending = (
  id: string,
  subjectId: string,
  year: number,
  examType: ExamType,
  uploadedBy: string,
  daysAgo: number,
  fileName: string,
  collegeId = "mpc",
  college = "MPC",
): PendingUpload => {
  const s = sub(subjectId);
  const c = COURSES.find((x) => x.id === s.courseId) || COURSES[0];
  return {
    id,
    collegeId,
    college,
    subjectId,
    subject: s.name,
    subjectShort: s.shortName,
    courseId: c.id,
    course: c.code,
    semester: s.semester,
    year,
    examType,
    fileName,
    fileSize: 900_000 + daysAgo * 123_456,
    pages: mockPages(`${subjectId}-${year}-${slugify(examType)}`, 3),
    uploadedBy,
    submittedAt: new Date(Date.now() - daysAgo * 86400000 - 3600000 * (daysAgo + 2)).toISOString(),
    status: "pending",
  };
};

export const PENDING_UPLOADS: PendingUpload[] = [
  pending("up-101", "bca-mobile-app-dev", 2024, "End Semester", "Subham Mohanty", 0, "MAD_2024_endsem.pdf"),
  pending("up-102", "bca-dbms", 2020, "End Semester", "Ananya Raut", 1, "dbms 2020.jpg"),
  pending("up-103", "mca-cryptography", 2025, "Mid Semester", "Rajesh Patra", 1, "crypto-mid-25.pdf"),
  pending("up-104", "bba-e-commerce", 2024, "End Semester", "Rahul Singh", 2, "ecom_bba_sem6.pdf"),
  pending("up-105", "bca-information-security", 2025, "Internal", "Sunita Das", 3, "IS_internal.png"),
  pending("up-106", "bba-consumer-behaviour", 2023, "End Semester", "Priya Mishra", 4, "CB-2023.pdf"),
];

export const ACTIVITY: ActivityItem[] = [
  { id: "a1", type: "upload", text: "New upload: Mobile Application Development (MPC · BCA • Sem 6, 2024)", at: new Date(Date.now() - 3600000 * 2).toISOString() },
  { id: "a2", type: "approved", text: "Approved: DBMS (MPC · BCA • Sem 4, 2025)", at: new Date(Date.now() - 3600000 * 20).toISOString() },
  { id: "a3", type: "approved", text: "Approved: Operating Systems (MPC · BCA • Sem 4, 2025)", at: new Date(Date.now() - 3600000 * 30).toISOString() },
  { id: "a4", type: "rejected", text: "Rejected: blurry photo of Business Law (MPC · BBA • Sem 3)", at: new Date(Date.now() - 3600000 * 52).toISOString() },
  { id: "a5", type: "edited", text: "Edited metadata: Machine Learning (MPC · MCA • Sem 3, 2025)", at: new Date(Date.now() - 3600000 * 75).toISOString() },
];

export const TOPICS: Record<string, string[]> = {
  DBMS: ["normalization up to BCNF", "the ER model with a suitable example", "ACID properties of a transaction", "the difference between DDL and DML", "SQL joins with examples", "concurrency control using two-phase locking", "indexing and B+ trees", "relational algebra operators", "functional dependencies", "deadlock handling in databases"],
  "Operating Systems": ["process scheduling algorithms", "the Banker's algorithm", "paging and segmentation", "the critical section problem", "semaphores", "page replacement algorithms (FIFO, LRU)", "thrashing", "file allocation methods", "deadlock prevention", "the process control block"],
  Java: ["inheritance and its types", "exception handling", "multithreading in Java", "interfaces vs abstract classes", "the JVM architecture", "collections framework", "method overloading and overriding", "applets and their life cycle", "packages", "the String class"],
};
export const GENERIC_TOPICS = ["the fundamental concepts of the subject", "with a neat diagram the architecture discussed", "the advantages and limitations", "the key terminology with examples", "a comparative analysis of the two approaches", "the role and importance in practice", "the various classifications", "the process with a flowchart", "any two real-world applications", "the underlying principles"];
