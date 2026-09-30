// Central mock data. Replace with API responses later — no UI component
// hardcodes paper information.
import type { ActivityItem, College, Course, ExamType, PendingUpload, QuestionPaper, Subject } from "@/types";

export const COLLEGES: College[] = [
  { id: "mpc", code: "MPC", name: "MPC Autonomous College", location: "Baripada" },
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
  { id: "mca", code: "MCA", name: "Master of Computer Applications", semesters: 4, collegeId: "mpc" },
  { id: "bba", code: "BBA", name: "Bachelor of Business Administration", semesters: 6, collegeId: "mpc" },
];

type RawSubject = [courseId: string, semester: number, shortName: string, name: string];

const RAW_SUBJECTS: RawSubject[] = [
  ["bca", 1, "C Programming", "Programming in C"],
  ["bca", 1, "Maths I", "Mathematics I"],
  ["bca", 1, "Digital Electronics", "Digital Electronics"],
  ["bca", 1, "English", "Communicative English"],
  ["bca", 2, "Data Structures", "Data Structures"],
  ["bca", 2, "Maths II", "Mathematics II"],
  ["bca", 2, "COA", "Computer Organization & Architecture"],
  ["bca", 2, "EVS", "Environmental Studies"],
  ["bca", 3, "OOP C++", "Object Oriented Programming with C++"],
  ["bca", 3, "Discrete Maths", "Discrete Mathematics"],
  ["bca", 3, "Software Engineering", "Software Engineering"],
  ["bca", 3, "Web Technologies", "Web Technologies"],
  ["bca", 4, "DBMS", "Database Management Systems"],
  ["bca", 4, "Operating Systems", "Operating Systems"],
  ["bca", 4, "Computer Networks", "Computer Networks"],
  ["bca", 4, "Java", "Java Programming"],
  ["bca", 5, "Python", "Python Programming"],
  ["bca", 5, "Computer Graphics", "Computer Graphics"],
  ["bca", 5, "Cloud Computing", "Cloud Computing"],
  ["bca", 6, "AI", "Artificial Intelligence"],
  ["bca", 6, "Mobile App Dev", "Mobile Application Development"],
  ["bca", 6, "Information Security", "Information Security"],
  ["mca", 1, "DSA", "Data Structures & Algorithms"],
  ["mca", 1, "Discrete Maths", "Discrete Mathematical Structures"],
  ["mca", 1, "Computer Architecture", "Computer Architecture"],
  ["mca", 1, "Java", "Programming in Java"],
  ["mca", 2, "Advanced DBMS", "Advanced Database Management Systems"],
  ["mca", 2, "Operating Systems", "Advanced Operating Systems"],
  ["mca", 2, "Software Engineering", "Software Engineering"],
  ["mca", 2, "Computer Networks", "Computer Networks"],
  ["mca", 3, "Machine Learning", "Machine Learning"],
  ["mca", 3, "Web Frameworks", "Web Frameworks"],
  ["mca", 3, "Cryptography", "Cryptography & Network Security"],
  ["mca", 4, "Big Data", "Big Data Analytics"],
  ["mca", 4, "Cloud Computing", "Cloud Computing"],
  ["bba", 1, "POM", "Principles of Management"],
  ["bba", 1, "Business Economics", "Business Economics"],
  ["bba", 1, "Financial Accounting", "Financial Accounting"],
  ["bba", 1, "Business Communication", "Business Communication"],
  ["bba", 2, "OB", "Organizational Behaviour"],
  ["bba", 2, "Business Statistics", "Business Statistics"],
  ["bba", 2, "Cost Accounting", "Cost Accounting"],
  ["bba", 3, "Marketing", "Marketing Management"],
  ["bba", 3, "HRM", "Human Resource Management"],
  ["bba", 3, "Business Law", "Business Law"],
  ["bba", 4, "Financial Management", "Financial Management"],
  ["bba", 4, "POM (Ops)", "Production & Operations Management"],
  ["bba", 4, "Research Methodology", "Research Methodology"],
  ["bba", 5, "Entrepreneurship", "Entrepreneurship Development"],
  ["bba", 5, "Income Tax", "Income Tax Law & Practice"],
  ["bba", 5, "Consumer Behaviour", "Consumer Behaviour"],
  ["bba", 6, "Strategic Management", "Strategic Management"],
  ["bba", 6, "International Business", "International Business"],
  ["bba", 6, "E-Commerce", "E-Commerce"],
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

// Subjects intentionally left without papers so the "missing paper" flow can be demoed.
const MISSING = new Set(["bca-mobile-app-dev", "bca-information-security", "mca-cryptography", "bba-e-commerce", "bba-consumer-behaviour"]);

// Deterministic pseudo-random so the data is stable between reloads.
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
    const course = COURSES.find((c) => c.id === sub.courseId)!;
    const popular = ["DBMS", "Operating Systems", "Java", "Python", "Data Structures"].includes(sub.shortName) && sub.courseId === "bca";
    years.forEach((year, yi) => {
      const types: ExamType[] = [];
      if (popular || rand() > 0.22) types.push("End Semester");
      if (popular ? yi < 3 : rand() > 0.72) types.push("Mid Semester");
      if (rand() > 0.93) types.push("Back Examination");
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
  // Mark a handful as "recently added" (this term).
  const recentIds = [
    "bca-dbms-2025-end-semester",
    "bca-operating-systems-2025-end-semester",
    "mca-machine-learning-2025-end-semester",
    "bba-marketing-2025-end-semester",
    "bca-java-2025-end-semester",
    "bca-computer-networks-2025-end-semester",
  ];
  recentIds.forEach((rid, i) => {
    const p = papers.find((x) => x.id === rid);
    if (p) p.uploadedAt = new Date(Date.UTC(2026, 0, 20 - i * 2, 9)).toISOString();
  });
  return papers;
}

export const PAPERS: QuestionPaper[] = buildPapers();

const sub = (id: string) => SUBJECTS.find((s) => s.id === id)!;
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
  const c = COURSES.find((x) => x.id === s.courseId)!;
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
  pending("up-101", "bca-mobile-app-dev", 2024, "End Semester", "Student", 0, "MAD_2024_endsem.pdf"),
  pending("up-102", "bca-dbms", 2020, "End Semester", "Ananya R.", 1, "dbms 2020.jpg"),
  pending("up-103", "mca-cryptography", 2025, "Mid Semester", "Student", 1, "crypto-mid-25.pdf"),
  pending("up-104", "bba-e-commerce", 2024, "End Semester", "Rahul S.", 2, "ecom_bba_sem6.pdf"),
  pending("up-105", "bca-information-security", 2025, "Internal", "Student", 3, "IS_internal.png"),
  pending("up-106", "bba-consumer-behaviour", 2023, "End Semester", "Priya M.", 4, "CB-2023.pdf"),
  pending("up-107", "bca-python", 2021, "Practical", "Student", 5, "python_practical.pdf"),
  pending("up-108", "mca-big-data", 2022, "Back Examination", "Student", 6, "bigdata-back.pdf"),
];

export const ACTIVITY: ActivityItem[] = [
  { id: "a1", type: "upload", text: "New upload: Mobile Application Development (MPC · BCA • Sem 6, 2024)", at: new Date(Date.now() - 3600000 * 2).toISOString() },
  { id: "a2", type: "approved", text: "Approved: DBMS (MPC · BCA • Sem 4, 2025)", at: new Date(Date.now() - 3600000 * 20).toISOString() },
  { id: "a3", type: "approved", text: "Approved: Operating Systems (MPC · BCA • Sem 4, 2025)", at: new Date(Date.now() - 3600000 * 30).toISOString() },
  { id: "a4", type: "rejected", text: "Rejected: blurry photo of Business Law (MPC · BBA • Sem 3)", at: new Date(Date.now() - 3600000 * 52).toISOString() },
  { id: "a5", type: "edited", text: "Edited metadata: Machine Learning (MPC · MCA • Sem 3, 2025)", at: new Date(Date.now() - 3600000 * 75).toISOString() },
];

// Mock topic bank used to render realistic-looking placeholder paper pages.
export const TOPICS: Record<string, string[]> = {
  DBMS: ["normalization up to BCNF", "the ER model with a suitable example", "ACID properties of a transaction", "the difference between DDL and DML", "SQL joins with examples", "concurrency control using two-phase locking", "indexing and B+ trees", "relational algebra operators", "functional dependencies", "deadlock handling in databases"],
  "Operating Systems": ["process scheduling algorithms", "the Banker's algorithm", "paging and segmentation", "the critical section problem", "semaphores", "page replacement algorithms (FIFO, LRU)", "thrashing", "file allocation methods", "deadlock prevention", "the process control block"],
  Java: ["inheritance and its types", "exception handling", "multithreading in Java", "interfaces vs abstract classes", "the JVM architecture", "collections framework", "method overloading and overriding", "applets and their life cycle", "packages", "the String class"],
};
export const GENERIC_TOPICS = ["the fundamental concepts of the subject", "with a neat diagram the architecture discussed", "the advantages and limitations", "the key terminology with examples", "a comparative analysis of the two approaches", "the role and importance in practice", "the various classifications", "the process with a flowchart", "any two real-world applications", "the underlying principles"];
