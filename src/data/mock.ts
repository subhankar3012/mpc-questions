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
  { id: "bsc-cs", code: "B.Sc CS", name: "B.Sc Computer Science (Honours)", semesters: 6, collegeId: "mpc", slug: "bsc-cs", isActive: true },
  { id: "bca", code: "BCA", name: "Bachelor of Computer Applications", semesters: 6, collegeId: "mpc", slug: "bca", isActive: true },
  { id: "bcom", code: "B.Com", name: "Bachelor of Commerce (Honours)", semesters: 6, collegeId: "mpc", slug: "bcom", isActive: true },
  { id: "bba", code: "BBA", name: "Bachelor of Business Administration", semesters: 6, collegeId: "mpc", slug: "bba", isActive: true },
  { id: "ba", code: "BA", name: "Bachelor of Arts (Honours)", semesters: 6, collegeId: "mpc", slug: "ba", isActive: true },
  { id: "bsc", code: "B.Sc", name: "Bachelor of Science (Physical & Life)", semesters: 6, collegeId: "mpc", slug: "bsc", isActive: true },
  { id: "mca", code: "MCA", name: "Master of Computer Applications", semesters: 4, collegeId: "mpc", slug: "mca", isActive: true },
  { id: "mba", code: "MBA", name: "Master of Business Administration", semesters: 4, collegeId: "mpc", slug: "mba", isActive: true },
  { id: "mcom", code: "M.Com", name: "Master of Commerce", semesters: 4, collegeId: "mpc", slug: "mcom", isActive: true },
  { id: "msc-math", code: "M.Sc Math", name: "Master of Science in Mathematics", semesters: 4, collegeId: "mpc", slug: "msc-math", isActive: true },
  { id: "msc-chem", code: "M.Sc Chem", name: "Master of Science in Chemistry", semesters: 4, collegeId: "mpc", slug: "msc-chem", isActive: true },
  { id: "msc-botany", code: "M.Sc Botany", name: "Master of Science in Botany", semesters: 4, collegeId: "mpc", slug: "msc-botany", isActive: true },
  { id: "msc-zoology", code: "M.Sc Zoology", name: "Master of Science in Zoology", semesters: 4, collegeId: "mpc", slug: "msc-zoology", isActive: true },
  { id: "msc-geology", code: "M.Sc Geology", name: "Master of Science in Geology", semesters: 4, collegeId: "mpc", slug: "msc-geology", isActive: true },
  { id: "ba-bed-itep", code: "B.A. B.Ed", name: "B.A. B.Ed (ITEP)", semesters: 8, collegeId: "mpc", slug: "ba-bed-itep", isActive: true },
  { id: "bsc-bed-itep", code: "B.Sc. B.Ed", name: "B.Sc. B.Ed (ITEP)", semesters: 8, collegeId: "mpc", slug: "bsc-bed-itep", isActive: true },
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
