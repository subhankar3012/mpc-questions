// Authentic academic baseline for MPC Questions (MPC Autonomous College, Baripada)
import type { ActivityItem, College, Course, ExamType, PendingUpload, QuestionPaper, Subject } from "@/types";

export const COLLEGES: College[] = [
  {
    id: "mpc",
    slug: "mpc-autonomous-college",
    code: "MPC",
    name: "MPC Autonomous College",
    location: "Takhatpur, Baripada, Mayurbhanj, Odisha",
    isActive: true,
  },
];

export const EXAM_TYPES: ExamType[] = [
  "Regular",
  "Back",
  "Mid",
  "Practical",
  "Internal",
  "Other",
];

export const COURSES: Course[] = [
  { id: "mca", code: "MCA", name: "MCA", semesters: 4, collegeId: "mpc", slug: "mca", mode: "SFC / PPP Mode (Professional / Applied Science)", isActive: true },
  { id: "mba", code: "MBA", name: "MBA", semesters: 4, collegeId: "mpc", slug: "mba", mode: "SFC / PPP Mode (Professional / Applied Science)", isActive: true },
  { id: "bca", code: "BCA", name: "BCA", semesters: 6, collegeId: "mpc", slug: "bca", mode: "Self-Financing / PPP Mode (Professional)", isActive: true },
  { id: "bba", code: "BBA", name: "BBA", semesters: 6, collegeId: "mpc", slug: "bba", mode: "Self-Financing / PPP Mode (Professional)", isActive: true },
  { id: "bsc-cs", code: "B.SC CS", name: "Computer Science", semesters: 6, collegeId: "mpc", slug: "bsc-cs", mode: "Self-Financing / PPP Mode (Professional)", isActive: true },
  { id: "bcom", code: "B.Com", name: "Commerce (B.Com Hons)", semesters: 6, collegeId: "mpc", slug: "bcom", mode: "Regular", isActive: true },
  { id: "mcom", code: "M.Com", name: "Commerce (M.Com)", semesters: 4, collegeId: "mpc", slug: "mcom", mode: "Regular", isActive: true },
  { id: "ba-bed-itep", code: "BA B.Ed", name: "Int. B.A. B.Ed.", semesters: 8, collegeId: "mpc", slug: "ba-bed-itep", mode: "Integrated Course (Separate / Non-Regular)", isActive: true },
  { id: "bsc-bed-itep", code: "B.Sc B.Ed", name: "Int. B.Sc. B.Ed.", semesters: 8, collegeId: "mpc", slug: "bsc-bed-itep", mode: "Integrated Course (Separate / Non-Regular)", isActive: true },
  { id: "msc-botany", code: "M.SC BOT", name: "Botany", semesters: 4, collegeId: "mpc", slug: "msc-botany", mode: "Regular", isActive: true },
  { id: "msc-chem", code: "M.SC CHEM", name: "Chemistry", semesters: 4, collegeId: "mpc", slug: "msc-chem", mode: "Regular", isActive: true },
  { id: "msc-geology", code: "M.SC GEOL", name: "Geology", semesters: 4, collegeId: "mpc", slug: "msc-geology", mode: "Regular", isActive: true },
  { id: "msc-math", code: "M.SC MATH", name: "Mathematics", semesters: 4, collegeId: "mpc", slug: "msc-math", mode: "Regular", isActive: true },
  { id: "msc-zoology", code: "M.SC ZOOL", name: "Zoology", semesters: 4, collegeId: "mpc", slug: "msc-zoology", mode: "Regular", isActive: true },
];

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\+\+/g, "pp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Empty array: Production uses authentic uploaded question papers from Supabase + R2
export const PAPERS: QuestionPaper[] = [];

// Empty array: No demo uploads
export const PENDING_UPLOADS: PendingUpload[] = [];

// Empty initial activity feed
export const ACTIVITY: ActivityItem[] = [];

export const SUBJECTS: Subject[] = [];

export const mockPages = (paperId: string, count: number) =>
  Array.from({ length: count }, (_, i) => `mock://${paperId}/${i + 1}`);

export const TOPICS: Record<string, string[]> = {
  DBMS: ["normalization up to BCNF", "the ER model with a suitable example", "ACID properties of a transaction", "the difference between DDL and DML", "SQL joins with examples", "concurrency control using two-phase locking", "indexing and B+ trees", "relational algebra operators", "functional dependencies", "deadlock handling in databases"],
  "Operating Systems": ["process scheduling algorithms", "the Banker's algorithm", "paging and segmentation", "the critical section problem", "semaphores", "page replacement algorithms (FIFO, LRU)", "thrashing", "file allocation methods", "deadlock prevention", "the process control block"],
  Java: ["inheritance and its types", "exception handling", "multithreading in Java", "interfaces vs abstract classes", "the JVM architecture", "collections framework", "method overloading and overriding", "applets and their life cycle", "packages", "the String class"],
};

export const GENERIC_TOPICS = [
  "the fundamental concepts of the subject",
  "with a neat diagram the architecture discussed",
  "the advantages and limitations",
  "the key terminology with examples",
  "a comparative analysis of the two approaches",
  "the role and importance in practice",
  "the various classifications",
  "the process with a flowchart",
  "any two real-world applications",
  "the underlying principles"
];
