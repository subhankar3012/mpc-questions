import {
  MPC_CAMPUS_BLOCKS,
  MPC_HOLIDAYS_2026,
  MPC_HOSTELS_8,
  MPC_NEP_GRADING_BANDS,
  MPC_PROGRAMMES_68,
} from "./mpcHandbookData";

export type ArticleCategory =
  | "Exams & Grading"
  | "Admissions & Fees"
  | "Campus & Hostels"
  | "Calendar & Rules"
  | "Scholarships & Awards";

export const ARTICLE_CATEGORIES: ("All" | ArticleCategory)[] = [
  "All",
  "Exams & Grading",
  "Admissions & Fees",
  "Campus & Hostels",
  "Calendar & Rules",
  "Scholarships & Awards",
];

export interface ArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
  ctaLink?: {
    label: string;
    to: string;
  };
}

export interface ArticleFaq {
  q: string;
  a: string;
}

export interface OfficialPortalLink {
  label: string;
  url: string;
  note: string;
}

export interface StudentArticle {
  author?: string; reviewer?: string; last_reviewed?: string; sources?: OfficialPortalLink[]; departmentIds?:string[];
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  category: ArticleCategory;
  readTime: string;
  updatedAt: string;
  quickAnswer: string;
  sections: ArticleSection[];
  faqs: ArticleFaq[];
  officialLinks?: OfficialPortalLink[];
  relatedDocPath: string;
  relatedDocLabel: string;
}

export const STUDENT_ARTICLES: StudentArticle[] = [
  {
    slug: "nep-2020-ug-exam-pattern-marks-passing-rules",
    title: "MPC Autonomous College NEP-2020 UG Exam Pattern, Marks & Passing Rules (2027-28)",
    seoTitle: "MPC UG NEP-2020 Exam Pattern & Passing Rules | MPC Questions",
    description:
      "Exact marks split, 100-mark term-end question pattern, 75% attendance rule, and Grade D passing rules for UG students at MPC Autonomous College.",
    category: "Exams & Grading",
    readTime: "4 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "Under NEP-2020 at M.P.C. (Autonomous) College, every 100-mark paper splits into Term-End Theory (60 without practical, 50 with practical), Mid-Semester (20 or 10+10), and Sessional marks (20 or 10). You need at least 40 marks out of 100 (Grade D) separately in Theory, Practical, and Project to pass, plus 75% attendance.",
    sections: [
      {
        heading: "How the 100 Marks Are Split",
        paragraphs: [
          "Every UG paper in B.A., B.Sc., B.Com., B.B.A., and B.C.A. is evaluated out of 100 marks, regardless of credit weight. Practical and non-practical papers split those 100 marks differently.",
        ],
        table: {
          headers: ["Course Type", "End-Sem Theory", "Sessional", "Mid-Sem Theory", "End-Sem Practical", "Mid-Sem Practical"],
          rows: [
            ["Without Practical (100)", "60", "20", "20", "-", "-"],
            ["With Practical (100)", "50", "10", "10", "20", "10"],
            ["No Internal Component (100)", "100", "-", "-", "-", "-"],
          ],
        },
      },
      {
        heading: "Term-End Question Paper Pattern (3 Hours)",
        paragraphs: [
          "Your semester-end theory exam runs for 3 hours and carries 100 raw marks (later scaled to 50 or 60 weightage). Here is the exact section breakdown:",
        ],
        table: {
          headers: ["Section", "Question Type & Word Limit", "Marks"],
          rows: [
            ["Part-I", "Objective (MCQ / One word / Science) - all compulsory", "1 x 10 = 10"],
            ["Part-II", "Very Short Type (max 50 words) - all compulsory", "2 x 9 = 18"],
            ["Part-III", "Short Type (max 150 words) - any 8 out of 10", "5 x 8 = 40"],
            ["Part-IV", "Long Type (max 500 words) - any 4 out of 5", "8 x 4 = 32"],
            ["Total", "3 Hours Duration", "100"],
          ],
        },
      },
      {
        heading: "Attendance, Mid-Sem & Passing Rules",
        paragraphs: [
          "Missing your Mid-Semester exam is treated as a fail in that component. You get only one extra chance before the Term-End exam, and there is no Mid-Sem improvement option.",
        ],
        bullets: [
          "Minimum 75% attendance is required separately in theory and practical classes (up to 15% condonation only for genuine medical or exceptional cases).",
          "Attendance sessional marks: Above 95% gets 5 marks, 85% to 94% gets 4 marks, and 75% to 84% gets 3 marks.",
          "Practical papers (2 hours) split 20 marks into Major Experiment (10), Record (5), and Viva Voce (5).",
          "To pass, you must score at least Grade D (40-44%) individually in Theory, Practical, and Project.",
        ],
        ctaLink: {
          label: "Practice with Real Previous-Year UG Papers",
          to: "/questions",
        },
      },
    ],
    faqs: [
      {
        q: "Is there any pass mark for the Mid-Semester exam at MPC College?",
        a: "There is no separate pass mark in the Mid-Semester exam, but appearing is mandatory. Absence is treated as fail unless cleared in the single special chance before Term-End exams.",
      },
      {
        q: "How many credits are needed for a 3-year UG degree vs 4-year Honours?",
        a: "A 3-year UG degree requires 126 credits (142 with NCC 'C' certificate), while a 4-year UG Honours degree requires 166 credits.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/ug-nep-2020-regulations",
    relatedDocLabel: "Read Full UG NEP-2020 Regulations",
    officialLinks: [
      {
        label: "Official College Website (Exam Notices & Time Tables)",
        url: "https://mpcautocollege.org.in/",
        note: "Check official Mid-Sem / End-Sem exam schedules, admit card notices, and syllabus updates.",
      },
    ],
  },
  {
    slug: "how-to-calculate-sgpa-cgpa-percentage-mpc-college",
    title: "How to Calculate SGPA, CGPA and Percentage at MPC Autonomous College (Official Formula)",
    seoTitle: "MPC SGPA, CGPA & Percentage Formula Guide | MPC Questions",
    description:
      "Official M.P.C. (Autonomous) College formula to convert marks to Grade Points, calculate SGPA and CGPA, and convert CGPA to Percentage.",
    category: "Exams & Grading",
    readTime: "3 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "Use the official MPC Autonomous College formula: Percentage = (CGPA - 0.50) x 10 (for CGPA above 4.5 and below 10). For example, an 8.00 CGPA equals 75.00%. Each paper's Credit Point = Credit x Grade Point.",
    sections: [
      {
        heading: "Step 1: Convert Marks to Grade Point",
        paragraphs: [
          "Every paper out of 100 maps to a 10-point letter grade. Passing starts at 40 marks (Grade D, Grade Point 4).",
        ],
        table: {
          headers: ["Marks (/100)", "Letter Grade", "Grade Point", "Qualification"],
          rows: MPC_NEP_GRADING_BANDS.slice(0, 8).map((b) => [
            b.markRangeLabel,
            b.grade,
            String(b.gradePoint),
            b.qualification,
          ]),
        },
      },
      {
        heading: "Step 2: Calculate SGPA and CGPA",
        paragraphs: [
          "Multiply each paper's Credit by its Grade Point to get the Credit Point. Add all Credit Points in a semester to get the Credit Index, then divide by Total Credits for that semester.",
        ],
        bullets: [
          "SGPA = (Sum of Credit x Grade Point in the semester) / (Total Semester Credits)",
          "CGPA = (Sum of Credit Index across all completed semesters) / (Total Credits across all semesters)",
          "Equivalent Percentage = (CGPA - 0.50) x 10 (applicable for 4.5 < CGPA < 10)",
          "Pass with Distinction (3-year): CGPA >= 5.5 on first appearance (no Hard Case, Back Paper, or MP).",
        ],
        ctaLink: {
          label: "Open Instant CGPA & SGPA Calculator",
          to: "/cgpa-calculator",
        },
      },
    ],
    faqs: [
      {
        q: "What is 7.5 CGPA in percentage at MPC Autonomous College?",
        a: "Using (CGPA - 0.50) x 10, a 7.50 CGPA equals (7.50 - 0.50) x 10 = 70.00%.",
      },
      {
        q: "What CGPA is needed for First Class Honours?",
        a: "In the 4-year Honours programme, CGPA 6.5 and above is classified as First Class Honours, and CGPA 5.0 to below 6.5 is Second Class Honours.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/ug-nep-2020-regulations",
    relatedDocLabel: "View Full Grading System Table",
    officialLinks: [
      {
        label: "MPC Official Portal (Results & Marksheets)",
        url: "https://mpcautocollege.org.in/",
        note: "Check semester exam results and provisional grade sheets published by the CoE Examination Cell.",
      },
    ],
  },
  {
    slug: "back-paper-improvement-readdition-xerox-rules",
    title: "Back Paper, Improvement Exam, Re-Addition & Answer Script Xerox Rules (UG & PG)",
    seoTitle: "MPC Back Paper, Improvement & Re-Addition Rules | MPC Questions",
    description:
      "Official deadlines and attempt limits for back papers, improvement exams, re-addition of marks, and Xerox answer scripts at MPC Autonomous College.",
    category: "Exams & Grading",
    readTime: "3 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "UG students get 3 chances to clear back papers within 7 years and 15 calendar days to apply for Re-addition. PG students get 4 academic years for back papers, 30 days for Re-addition, and 60 days to apply for Xerox copies of valued answer scripts.",
    sections: [
      {
        heading: "UG Back Paper, Improvement & Re-Addition (NEP-2020)",
        paragraphs: [
          "If you get Grade F in any UG paper, you must clear it as a back paper in subsequent semester exams. Keep these limits in mind:",
        ],
        bullets: [
          "Back Paper Limit: Maximum 3 chances at subsequent semester examinations within 7 academic years from admission.",
          "Improvement Exam: Allowed only once per passed paper in the immediate next semester examination.",
          "Re-addition & Photocopy: Apply through the Head of Institution within 15 calendar days of result publication. Results are intimated within 45 days.",
          "Distinction / Gold Medal impact: Students appearing for Back/Improvement/Hard Case lose eligibility for Distinction and University Gold Medals.",
        ],
      },
      {
        heading: "PG Repeat, Improvement & Xerox Script Rules",
        paragraphs: [
          "Postgraduate students follow separate deadlines under Chapter 08 of the M.P.C. (Autonomous) College Calendar (2027-28 reference):",
        ],
        bullets: [
          "Passing rule: 36% aggregate in theory and 40% in practical/seminar. Any paper scoring under 30% is excluded from aggregate and treated as failed.",
          "Repeat Exam: Failed papers must be cleared within 4 academic years from admission.",
          "PG Improvement: Allowed once within 2 years (only if you scored >= 30% in theory and >= 40% in practical).",
          "PG Re-addition: Apply within 30 days of result publication. Xerox copy of valued answer scripts: apply within 60 days.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I appear for Mid-Semester improvement if I got low marks?",
        a: "No. According to Clause 11.3.2, there is no provision to re-appear in the Mid-Semester examination for improvement.",
      },
      {
        q: "How many days do UG students get for Re-addition?",
        a: "UG students must apply within 15 calendar days from the date of result publication.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/pg-rules-and-regulations",
    relatedDocLabel: "Read Full PG Rules & Regulations",
    officialLinks: [
      {
        label: "MPC Official Portal (Results & Re-Addition Notices)",
        url: "https://mpcautocollege.org.in/",
        note: "Track result publication dates, 15-day UG / 30-day PG re-addition forms, and back-paper form fill-up notices.",
      },
    ],
  },
  {
    slug: "mpc-college-fee-structure-2027-28-regular-self-financing",
    title: "MPC Autonomous College Fee Structure 2027-28: Regular & Self-Financing Courses",
    seoTitle: "MPC College Fee Structure 2027-28 (UG, PG & SFC) | MPC Questions",
    description:
      "Verified 2027-28 admission fees, monthly tuition, annual dues, and Self-Financing fees for MCA, MBA, BCA, B.Sc. ITM, Data Science, and ITEP.",
    category: "Admissions & Fees",
    readTime: "4 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "Regular government-aided courses at MPC Autonomous College charge nominal tuition (Rs. 10 to Rs. 14/month) plus Rs. 450 College Development Fee and annual dues. Self-Financing (SFC) programmes range from Rs. 10,000/year (BBA, PMIR, Comp. Sc.) to Rs. 30,000/year (MCA, MBA, ITM, Data Science) and Rs. 45,000/year (4-Year ITEP B.Ed.).",
    sections: [
      {
        heading: "Regular UG & PG Fees at Admission",
        paragraphs: [
          "For regular aided streams, admission fees include Rs. 450.00 College Development Fee and Rs. 50.00 non-refundable Lab Deposit. Monthly tuition is Rs. 10.00 (UG Arts/Commerce), Rs. 11.00 (UG Science), Rs. 12.00 (PG Arts/Commerce), and Rs. 14.00 (PG Science), alongside itemized Annual Dues.",
        ],
      },
      {
        heading: "Self-Financing (SFC / PPP) Annual Fees 2027-28",
        paragraphs: [
          "Self-Financing courses are admitted only if at least 30% of sanctioned seats are filled by eligible applicants. Here are the annual fees listed in Chapter 06:",
        ],
        table: {
          headers: ["Level", "Programme", "Annual Fee"],
          rows: [
            ["UG", "4-Year ITEP B.Ed.", "Rs. 45,000 / annum"],
            ["UG", "B.Sc. Computer Science (H)", "Rs. 10,000 / annum"],
            ["UG", "BBA / PMIR", "Rs. 10,000 / annum"],
            ["UG", "BCA (PPP) / Tourism & Hospitality", "Rs. 15,000 / annum"],
            ["UG", "B.Sc. ITM (PPP) / Data Science (PPP)", "Rs. 30,000 / annum"],
            ["PG", "Microbiology / Biochemistry / PGDCA", "Rs. 20,000 / annum"],
            ["PG", "M.Com Entrepreneurship / MSW / JMC / M.Sc. ITM", "Rs. 25,000 / annum"],
            ["PG", "MBA / MCA / M.Sc. Computer Science (PPP)", "Rs. 30,000 / annum"],
          ],
        },
        ctaLink: {
          label: "See All 46 Annual Dues Items",
          to: "/docs/official-handbook/fee-structure-2027-28",
        },
      },
    ],
    faqs: [
      {
        q: "What is the hostel seat rent at MPC Autonomous College?",
        a: "At the college counter during hostel admission, Hostel Admission Fee is Rs. 2.00 and Hostel Seat Rent is Rs. 5.00 per month. Other hostel/mess dues are collected at the hostel.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/fee-structure-2027-28",
    relatedDocLabel: "Full 2027-28 Fee Structure Table",
    officialLinks: [
      {
        label: "MPC Official Portal (Admission & Fee Notices)",
        url: "https://mpcautocollege.org.in/",
        note: "Verify admission intimation letters, SAMS fee payment notices, and readmission schedules.",
      },
    ],
  },
  {
    slug: "mpc-college-courses-sanctioned-seat-matrix-2027-28",
    title: "MPC Autonomous College Courses & Sanctioned Seat Matrix 2027-28 (All 68 Programmes)",
    seoTitle: "MPC College 68 Courses & Seat Matrix 2027-28 | MPC Questions",
    description:
      "Complete 2027-28 list of all 68 UG, PG, Integrated B.Ed. (ITEP), MBA, MCA, BCA, and PGDCA programmes and seat counts at MPC Autonomous College.",
    category: "Admissions & Fees",
    readTime: "4 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "M.P.C. (Autonomous) College runs 68 sanctioned programmes for 2027-28: 35 Undergraduate programmes (including B.Com 320 seats, BCA 90, B.Sc. ITM 96, Computer Science 96, ITEP 100), 32 Postgraduate programmes (including M.Com 80, M.Sc. Comp. Sc. 72, MBA 60, MCA 60), and PGDCA (96 seats).",
    sections: [
      {
        heading: "Key Seat Capacities at a Glance",
        paragraphs: [
          "Below are the flagship high-intake programmes from Chapter 04 of the College Calendar (2027-28 session reference). You can view every single one of the 68 programmes in our Handbook table.",
        ],
        table: {
          headers: ["Programme", "Code", "Sanctioned Seats"],
          rows: MPC_PROGRAMMES_68.filter((p) =>
            [20, 21, 22, 25, 28, 29, 30, 31, 32, 34, 35, 54, 65, 66, 67, 68].includes(p.slNo)
          ).map((p) => [p.name, p.code, String(p.seats)]),
        },
        ctaLink: {
          label: "Browse Question Papers by Department",
          to: "/questions",
        },
      },
    ],
    faqs: [
      {
        q: "How many total courses are offered at MPC Autonomous College?",
        a: "There are 68 sanctioned programmes listed in the College Calendar across BA, B.Sc., B.Com., BCA, BBA, Int. B.Ed. (ITEP), MA, M.Sc., M.Com., MSW, MBA, MCA, and PGDCA.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/programmes-and-seats",
    relatedDocLabel: "View All 68 Programmes & Seats",
    officialLinks: [
      {
        label: "MPC Official Portal (Admission & Prospectus)",
        url: "https://mpcautocollege.org.in/",
        note: "Check official SAMS / spot admission notices, merit lists, and seat updates.",
      },
    ],
  },
  {
    slug: "mpc-college-holiday-list-2026-summer-puja-vacation",
    title: "MPC Autonomous College Holiday List 2026: Summer Vacation, Puja Holidays & Festival Dates",
    seoTitle: "MPC College Holiday List 2026 (72 Holidays) | MPC Questions",
    description:
      "Official 2026 holiday calendar for MPC Autonomous College, Baripada: 72 total holidays including Summer Vacation, Puja Vacation, Ratha Yatra, and Nuakhai.",
    category: "Calendar & Rules",
    readTime: "3 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "M.P.C. (Autonomous) College has 72 total holidays in 2026 across 30 entries, including Summer Vacation from 07-05-26 to 16-06-26 (35 days, excluding 6 Sundays) and Puja Vacation from 17-10-26 to 26-10-26 (8 days, excluding 2 Sundays), plus 2 Local Holidays.",
    sections: [
      {
        heading: "Major Vacations & Key 2026 Holidays",
        paragraphs: [
          "Here is the complete 2026 holiday table from Chapter 20 of the College Calendar:",
        ],
        table: {
          headers: ["Sl.", "Festival / Vacation", "Date", "Day", "Days"],
          rows: MPC_HOLIDAYS_2026,
        },
      },
    ],
    faqs: [
      {
        q: "When is Summer Vacation 2026 at MPC Autonomous College?",
        a: "Summer Vacation runs from 07-05-2026 (Thursday) to 16-06-2026 (Tuesday), accounting for 35 holiday days excluding 6 Sundays.",
      },
      {
        q: "When is Puja Vacation 2026?",
        a: "Puja Vacation runs from 17-10-2026 (Saturday) to 26-10-2026 (Monday), accounting for 8 holiday days excluding 2 Sundays.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/holiday-list-2026",
    relatedDocLabel: "View Full Holiday & Optional Holiday List",
    officialLinks: [
      {
        label: "MPC Official Portal (Official Notices & Calendar)",
        url: "https://mpcautocollege.org.in/",
        note: "Check updated 2027 holiday notifications, local holidays, and HED Odisha academic calendar circulars.",
      },
    ],
  },
  {
    slug: "mpc-college-hostel-admission-seat-capacity-gate-timings-mess-rules",
    title: "MPC Autonomous College Hostel Admission, Seat Capacity, Gate Timings & Mess Rules",
    seoTitle: "MPC College Hostels: Seats, Gate Timings & Mess Rules | MPC Questions",
    description:
      "Intake capacity for all 8 MPC Autonomous College hostels, gate closing timings (10:30 PM boys, 5:30 PM women), mess dues deadline, and rules.",
    category: "Campus & Hostels",
    readTime: "3 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "MPC Autonomous College has 8 hostels with over 1,180 seats. Boys hostel gates close at 10:30 PM and Women's hostel gates close at 5:30 PM. Mess dues must be cleared by the 15th of the next month, with a minimum billing of 40 meals per month.",
    sections: [
      {
        heading: "Hostel Intake Capacity (All 8 Hostels)",
        paragraphs: [
          "Seat allotment is handled by the Principal and Hostel Selection Committee based on merit and prescribed application forms:",
        ],
        table: {
          headers: ["Sl.", "Hostel Name", "Intake Capacity"],
          rows: MPC_HOSTELS_8,
        },
      },
      {
        heading: "Gate Timings, Visitors & Mess Rules",
        paragraphs: [
          "Hostels remain closed during Puja Holidays (special permission required to stay) and completely closed during Summer Vacation.",
        ],
        bullets: [
          "Gate Closing: Boys Hostels at 10:30 PM; Women's Hostels at 5:30 PM.",
          "Women Boarders Visitors: Authorised local guardians may meet women boarders only between 6:30 AM and 5:30 PM.",
          "Mess Dues: Clear outstanding dues by the 15th of the next month; otherwise meals stop on the morning of the 16th.",
          "Minimum Meals: Messing is compulsory; if you take fewer than 40 meals in a calendar month, you still pay for a minimum of 40 meals.",
          "No Room Cooking: Cooking inside rooms or using electric heaters/stoves/irons carries a Rs. 500 fine and disciplinary action.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can students stay in the hostel during Summer Vacation?",
        a: "No. Under Chapter 15 Hostel Rules, no student is allowed to stay in the hostel during Summer Vacation under any circumstances.",
      },
    ],
    relatedDocPath: "/docs/official-handbook/library-hostel-and-campus-rules",
    relatedDocLabel: "Read All Hostel, Library & Campus Rules",
    officialLinks: [
      {
        label: "MPC Official Portal (Hostel Allotment Lists)",
        url: "https://mpcautocollege.org.in/",
        note: "Check official hostel selection lists, admission dates, and hostel notices.",
      },
    ],
  },
  {
    slug: "campus-navigation-library-guide-takhatpur",
    title: "Campus Navigation & Library Guide: Finding Rooms, Labs & Library Rules at Takhatpur Campus",
    seoTitle: "MPC Takhatpur Campus Room & Library Guide | MPC Questions",
    description:
      "Find your classroom, Science Lab, 130-Seated Computer Lab (Room 218), IGNOU Block, Exam Cell, and Central Library timings at MPC Autonomous College.",
    category: "Campus & Hostels",
    readTime: "3 min read",
    updatedAt: "2026-12-17",
    quickAnswer:
      "The Takhatpur campus is organized into the Main Campus (Science, Arts, Administrative Blocks & Central Library) and the Composite Block (Commerce, Economics, English, B.Ed., IGNOU Block & 130-Seated A/C Computer Lab Room 218). Library transactions run 11:00 AM to 2:00 PM.",
    sections: [
      {
        heading: "Block-by-Block Room Directory",
        paragraphs: [
          "New students often confuse room numbers between the Main Campus (Rooms 1 to 166) and the Composite Block (Rooms 201 to 228). Here is the quick map:",
        ],
        table: {
          headers: ["Block & Floor", "Rooms", "Key Departments & Facilities"],
          rows: MPC_CAMPUS_BLOCKS,
        },
      },
      {
        heading: "Central Library Timings & Borrowing Limits",
        paragraphs: [
          "The Central Library (First Floor, Administrative Block, Room 26) holds 1,15,000+ text and reference books.",
        ],
        bullets: [
          "Transaction Hours: 11:00 AM to 2:00 PM (bring Identity Card + Library Pass Book).",
          "Borrowing Limit: UG Honours students can borrow 4 books for 14 days; PG students can borrow 6 books for 14 days.",
          "Late Fine: Re. 1.00 per day after 14 days. All books must be returned before filling Semester Exam forms.",
          "Duplicate Library Pass Book: Issued after depositing Rs. 50.00.",
        ],
      },
    ],
    faqs: [
      {
        q: "Where is the 130-Seated Computer Lab located?",
        a: "Room 218 on the First Floor of the Composite Block (adjacent to Geography Rooms 217 and 219).",
      },
      {
        q: "Where are the CoE Examination Cell and Principal's Office?",
        a: "Both are on the Ground Floor of the Administrative Block (Principal Room 1, Bursars Room 2A, CoE Exam Rooms 13/13A, Conference Hall Room 12).",
      },
    ],
    relatedDocPath: "/docs/official-handbook/campus-room-directory",
    relatedDocLabel: "Open Full Campus Room Directory",
    officialLinks: [
      {
        label: "MPC Official Website (Department & Library Updates)",
        url: "https://mpcautocollege.org.in/",
        note: "Official college portal for department notices, e-library links, and campus announcements.",
      },
    ],
  },
];

export function getArticleBySlug(slug: string): StudentArticle | undefined {
  return STUDENT_ARTICLES.find((a) => a.slug === slug);
}
