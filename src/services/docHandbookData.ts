import type { DocBlock, DocSection } from "./docService";
import {
  MPC_CAMPUS_BLOCKS,
  MPC_HOLIDAYS_2026,
  MPC_HOSTELS_8,
  MPC_NEP_GRADING_BANDS,
  MPC_OPTIONAL_HOLIDAYS_2026,
  MPC_PROGRAMMES_68,
} from "@/data/mpcHandbookData";

const SECTION_ID = "10000000-0000-0000-0000-000000000099";

export const HANDBOOK_DOC_SECTION: DocSection = {
  id: SECTION_ID,
  title: "Official College Handbook (2027-28 Reference)",
  slug: "official-handbook",
  sort_order: 2,
  status: "published",
  description:
    "Verified institutional reference data for M.P.C. (Autonomous) College (2027-28 session): all 68 programmes, fees, NEP-2020 & PG regulations, campus rooms, holidays, hostel rules, and official portal links.",
  docs: [
    {
      id: "20000000-0000-0000-0000-000000000101",
      section_id: SECTION_ID,
      title: "All 68 Programmes & Sanctioned Seat Matrix (2027-28)",
      slug: "programmes-and-seats",
      description:
        "Complete list of 68 sanctioned UG, PG, Integrated B.Ed. (ITEP), and Diploma programmes with programme codes and seat capacities.",
      status: "published",
      sort_order: 1,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000102",
      section_id: SECTION_ID,
      title: "Fee Structure 2027-28 (Regular, Annual Dues & Self-Financing)",
      slug: "fee-structure-2027-28",
      description:
        "Admission fees, monthly tuition, all 46 annual dues, Self-Financing PG & UG annual fees, and hostel admission/seat rent.",
      status: "published",
      sort_order: 2,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000103",
      section_id: SECTION_ID,
      title: "UG NEP-2020 Regulations, Exam Pattern & Grading System",
      slug: "ug-nep-2020-regulations",
      description:
        "3/4-year NEP-2020 credit framework (44/86/126/166 credits), Table-III, 75% attendance rule, 100-mark exam pattern, 10-point grading table, repeat and re-addition rules.",
      status: "published",
      sort_order: 3,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000104",
      section_id: SECTION_ID,
      title: "PG Rules and Regulations (Arts, Science & Commerce)",
      slug: "pg-rules-and-regulations",
      description:
        "Two-year 4-semester PG CBCS structure, semester marks distribution, 36%/40% passing criteria, division thresholds, re-addition (30 days), and Xerox script (60 days) rules.",
      status: "published",
      sort_order: 4,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000105",
      section_id: SECTION_ID,
      title: "Campus Room & Block Directory (Takhatpur Campus)",
      slug: "campus-room-directory",
      description:
        "Room numbers and department locations across Composite Block, Science Block, Arts Block, Administrative Block, Central Library, IGNOU Block, and 130-Seated Computer Lab.",
      status: "published",
      sort_order: 5,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000106",
      section_id: SECTION_ID,
      title: "Official Holiday List 2026 & Optional Holidays",
      slug: "holiday-list-2026",
      description:
        "All 30 official holidays (72 total days including Summer and Puja Vacations) plus 7 optional holidays for 2026.",
      status: "published",
      sort_order: 6,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000107",
      section_id: SECTION_ID,
      title: "Library, Hostel & Campus Discipline Rules",
      slug: "library-hostel-and-campus-rules",
      description:
        "Uniform dress code, 1,15,000+ books Central Library borrowing limits and timings, 8 hostels intake capacity, gate timings, mess rules, and Women Harassment Prevention Cell.",
      status: "published",
      sort_order: 7,
      updated_at: "2026-12-17T00:00:00Z",
    },
    {
      id: "20000000-0000-0000-0000-000000000108",
      section_id: SECTION_ID,
      title: "College History, Governance, Idol Award & Memorial Prizes",
      slug: "history-awards-and-governance",
      description:
        "Institutional history from 1948 to 2026, Governing Body structure, MPC Idol Award point matrix, and Memorial Prizes/Scholarships.",
      status: "published",
      sort_order: 8,
      updated_at: "2026-12-17T00:00:00Z",
    },
  ],
};

export const HANDBOOK_SLUG_REDIRECTS: Record<string, { sectionSlug: string; docSlug: string }> = {
  "programmes-and-seats": { sectionSlug: "official-handbook", docSlug: "programmes-and-seats" },
  "fee-structure-2027-28": { sectionSlug: "official-handbook", docSlug: "fee-structure-2027-28" },
  "fee-structure-2026-27": { sectionSlug: "official-handbook", docSlug: "fee-structure-2027-28" },
  "ug-nep-2020-regulations": { sectionSlug: "official-handbook", docSlug: "ug-nep-2020-regulations" },
  "pg-rules-and-regulations": { sectionSlug: "official-handbook", docSlug: "pg-rules-and-regulations" },
  "campus-room-directory": { sectionSlug: "official-handbook", docSlug: "campus-room-directory" },
  "holiday-list-2026": { sectionSlug: "official-handbook", docSlug: "holiday-list-2026" },
  "library-hostel-and-campus-rules": { sectionSlug: "official-handbook", docSlug: "library-hostel-and-campus-rules" },
  "history-awards-and-governance": { sectionSlug: "official-handbook", docSlug: "history-awards-and-governance" },
};

export const HANDBOOK_DOC_CONTENT: Record<string, DocBlock[]> = {
  "programmes-and-seats": [
    {
      type: "callout",
      calloutType: "info",
      title: "2027-28 Sanctioned Seat Matrix & Official Portal",
      text: "M.P.C. (Autonomous) College offers <strong>68 sanctioned programmes</strong> across Undergraduate (BA, B.Sc., B.Com., BCA, BBA, Int. B.Ed. ITEP), Postgraduate (MA, M.Sc., M.Com, MBA, MCA, MSW), and PGDCA Diploma. For live admission &amp; merit list notices, visit <a href=\"https://mpcautocollege.org.in/\" target=\"_blank\" rel=\"noopener noreferrer\">mpcautocollege.org.in</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "ug-programmes",
      text: "Undergraduate Programmes (Sl. 1 to 35)",
    },
    {
      type: "table",
      caption: "Sanctioned UG Programmes & Seat Capacity",
      headers: ["Sl.", "Programme Name", "Code", "Sanctioned Seats"],
      rows: MPC_PROGRAMMES_68.filter((p) => p.slNo <= 35).map((p) => [
        String(p.slNo),
        p.name,
        p.code,
        String(p.seats),
      ]),
    },
    {
      type: "heading",
      level: 2,
      id: "pg-diploma-programmes",
      text: "Postgraduate & Diploma Programmes (Sl. 36 to 68)",
    },
    {
      type: "table",
      caption: "Sanctioned PG & Diploma Programmes & Seat Capacity",
      headers: ["Sl.", "Programme Name", "Code", "Sanctioned Seats"],
      rows: MPC_PROGRAMMES_68.filter((p) => p.slNo >= 36).map((p) => [
        String(p.slNo),
        p.name,
        p.code,
        String(p.seats),
      ]),
    },
  ],

  "fee-structure-2027-28": [
    {
      type: "callout",
      calloutType: "warning",
      title: "2027-28 Fee Reference & Official Notices",
      text: "The Fees Structure is subject to revision by college authorities. Total payable amount is mentioned in your admission intimation letter. Always confirm the latest fee circulars on <a href=\"https://mpcautocollege.org.in/\" target=\"_blank\" rel=\"noopener noreferrer\">mpcautocollege.org.in</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "admission-tuition-fees",
      text: "Admission & Monthly Tuition Fees",
    },
    {
      type: "table",
      headers: ["Category", "Particulars", "Amount (Rs.)"],
      rows: [
        ["Admission", "1. College Development Fee", "450.00"],
        ["Admission", "2. Laboratory Deposit Fee (P.G.) Non-Refundable", "50.00"],
        ["Admission", "3. U.G. Laboratory Deposit (Non-Refundable for each Dept.)", "50.00"],
        ["Monthly Tuition", "4(a) P.G. Arts / 4(b) P.G. Commerce", "12.00 / month"],
        ["Monthly Tuition", "4(c) P.G. Science", "14.00 / month"],
        ["Monthly Tuition", "4(d) U.G. Arts / 4(f) U.G. Commerce", "10.00 / month"],
        ["Monthly Tuition", "4(e) U.G. Science", "11.00 / month"],
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "annual-dues",
      text: "Annual Dues (Items 5 to 46)",
    },
    {
      type: "table",
      headers: ["Sl.", "Annual Due Particulars", "Amount (Rs.)"],
      rows: [
        ["5", "Magazine Fee", "40.00"],
        ["6", "Proctorial Fee", "15.00"],
        ["7", "Annual Abstract of Attendance Fee", "05.00"],
        ["8", "Physical Education Fee", "30.00"],
        ["9", "College Union Fee", "30.00"],
        ["10", "Internal Assessment Fee", "150.00"],
        ["11", "Cycle Token / Cycle Stand Fee", "20.00"],
        ["12", "Common Room Fee", "10.00"],
        ["13", "Commerce Society Fee (For Commerce students only)", "30.00"],
        ["14", "Calendar Fee", "15.00"],
        ["15", "Day Scholars' Association Fee", "10.00"],
        ["16", "Dramatic Society Fee", "10.00"],
        ["17", "Medical Examination Fee", "01.00"],
        ["18", "Printing of Time Table & Lesson Plan", "06.00"],
        ["19", "Faculty Society", "05.00"],
        ["20", "Library Catalogue", "01.00"],
        ["21", "NSS", "20.00"],
        ["22", "NCC", "05.00"],
        ["23", "Seminar for (U.G.)", "100.00"],
        ["24", "Social Service Guide Fee", "03.00"],
        ["25", "Science Society Fee (for Sc. Students)", "30.00"],
        ["26", "Teacher's Welfare Fund", "01.00"],
        ["27", "Identity Card Fee", "50.00"],
        ["28", "Youth Red Cross Fee", "20.00"],
        ["29", "Reading Room Fee", "10.00"],
        ["30", "Furniture Maintenance Fee", "10.00"],
        ["31", "Student Safety / General Insurance Fee", "15.00"],
        ["32", "University Sports Fee", "190.00"],
        ["33", "Registration & Recognition Fee", "70.00"],
        ["34", "Syllabus Fee (PG Arts/Sc./Comm. & UG Arts/Sc./Comm.)", "80.00 each"],
        ["35", "Migration Fee", "60.00"],
        ["36", "Co-operative Society Fee", "02.00"],
        ["37", "Rangers & Rovers Fee (Scout)", "12.00"],
        ["38", "Statue Fee", "02.00"],
        ["39", "Fee for Odia Sahitya Samaj (P.G. Odia, Odia Hons/Elective/MIL)", "10.00"],
        ["40", "Seminar Fee (P.G.)", "2000.00"],
        ["41", "Arts Society Fee", "30.00"],
        ["42", "Library Development Fee", "35.00"],
        ["43", "Library Pass Book", "15.00"],
        ["44", "Late Fine", "10.00"],
        ["45", "University College Development Fee", "10.00"],
        ["46", "Flag Day Fund", "05.00"],
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "self-financing-fees",
      text: "Self-Financing Courses (PG & UG) & Hostel Fees",
    },
    {
      type: "table",
      headers: ["Level", "Programme", "Annual Fee"],
      rows: [
        ["PG (SFC)", "Micro-biology", "Rs. 20,000 per annum"],
        ["PG (SFC)", "Bio-chemistry", "Rs. 20,000 per annum"],
        ["PG (SFC)", "MBA", "Rs. 30,000 per annum"],
        ["PG (SFC)", "MCA", "Rs. 30,000 per annum"],
        ["PG (SFC)", "M.Sc. Computer Science (PPP)", "Rs. 30,000 per annum"],
        ["PG (SFC)", "M.Com Entrepreneurship", "Rs. 25,000 per annum"],
        ["PG (SFC)", "M.S.W.", "Rs. 25,000 per annum"],
        ["PG (SFC)", "Journalism & Mass Communication", "Rs. 25,000 per annum"],
        ["PG (SFC)", "I.T.M. M.Sc.", "Rs. 25,000 per annum"],
        ["PG (SFC)", "P.G.D.C.A.", "Rs. 20,000 per annum"],
        ["UG (SFC)", "4-Year ITEP B.Ed.", "Rs. 45,000 per annum"],
        ["UG (SFC)", "Computer Science (H) 1st / 2nd / 3rd Yr", "Rs. 10,000 per annum"],
        ["UG (SFC)", "BBA", "Rs. 10,000 per annum"],
        ["UG (SFC)", "Tourism & Hospitality", "Rs. 15,000 per annum"],
        ["UG (SFC)", "BCA (PPP)", "Rs. 15,000 per annum"],
        ["UG (SFC)", "ITM (PPP)", "Rs. 30,000 per annum"],
        ["UG (SFC)", "Data Science (PPP)", "Rs. 30,000 per annum"],
        ["UG (SFC)", "PMIR", "Rs. 10,000 per annum"],
        ["Hostel", "Admission Fee to Hostel (College Counter)", "Rs. 02.00"],
        ["Hostel", "Hostel Seat Rent per Month (College Counter)", "Rs. 05.00"],
      ],
    },
    {
      type: "paragraph",
      text: "N.B. Applicants to a self-financing subject/course are admitted only if at least 30% of the sanctioned seat strength is filled by eligible applicants. Other hostel admission dues are collected at the respective hostel.",
    },
  ],

  "ug-nep-2020-regulations": [
    {
      type: "callout",
      calloutType: "info",
      title: "NEP-2020 Multiple Entry & Exit (2027-28 Reference)",
      text: "Applicable to UG B.A., B.Sc., B.Com., B.B.A., and B.C.A. programmes. Need to check your grade or percentage? Use the <a href=\"/cgpa-calculator\">MPC CGPA & SGPA Calculator</a>. For official exam schedules and results, check <a href=\"https://mpcautocollege.org.in/\" target=\"_blank\" rel=\"noopener noreferrer\">mpcautocollege.org.in</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "exit-credits",
      text: "Credit Requirements for Exit Options",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>UG Certificate (1 Year):</strong> 44 credits + 4-credit summer vocational course.",
        "<strong>UG Diploma (2 Years):</strong> 86 credits + 4-credit summer vocational course.",
        "<strong>3-Year UG Degree (Single Major & Two Minors):</strong> 126 credits (142 credits if opting for NCC 'C' certificate, which awards +16 credits).",
        "<strong>4-Year UG Honours:</strong> 166 credits (including 92 credits from a single Core-I Major subject).",
        "<strong>4-Year UG Honours with Research:</strong> 166 credits including 12 credits from a research project/dissertation (eligible if securing 7.5 CGPA and above in the first 6 semesters).",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "table-iii",
      text: "Table-III: 3-Year Degree Credit Matrix (Single Major & Two Minors)",
    },
    {
      type: "table",
      headers: ["Sem", "Core-I", "Core-II", "Core-III", "MDC", "AEC", "SEC", "VAC", "Field/Int.", "Total"],
      rows: [
        ["I", "2x4=8", "1x4=4", "-", "1x3=3", "1x4=4 (Odia)", "-", "1x3=3 (EVS & DM)", "-", "22"],
        ["II", "2x4=8", "-", "1x4=4", "1x3=3", "1x4=4 (Eng)", "1x3=3", "-", "-", "22"],
        ["III", "3x4=12", "1x4=4", "-", "1x3=3", "-", "-", "1x3=3", "-", "22"],
        ["IV", "3x4=12", "-", "1x4=4", "-", "-", "-", "-", "1x4=4", "20"],
        ["V", "3x4=12", "1x4=4", "-", "-", "-", "1x3=3", "1x3=3", "-", "22"],
        ["VI", "2x4=8", "-", "1x4=4", "-", "-", "1x3=3", "1x3=3", "-", "18"],
        ["Total", "60", "12", "12", "9", "8", "9", "12", "4", "126"],
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "attendance-and-marks",
      text: "Attendance, Marks Distribution & Term-End Pattern",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Attendance:</strong> Minimum 75% in theory and practical separately (15% condonation allowed for medical/exceptional cases; Sports/NCC/NSS deputation treated as presence with prior permission).",
        "<strong>Marks (Without Practical):</strong> 100 Total = 60 Semester-End Theory + 20 Sessional + 20 Mid-Semester Theory.",
        "<strong>Marks (With Practical):</strong> 100 Total = 50 Semester-End Theory + 10 Sessional + 10 Mid-Sem Theory + 20 Semester-End Practical + 10 Mid-Sem Practical.",
        "<strong>Sessional Marks (Attendance):</strong> Above 95% = 5 marks; 85%-94% = 4 marks; 75%-84% = 3 marks.",
        "<strong>Term-End Question Pattern (100 Marks, 3 Hours):</strong> Part-I Objective (1x10=10 compulsory), Part-II Very Short <=50 words (2x9=18 compulsory), Part-III Short <=150 words (5x8=40, any 8 of 10), Part-IV Long <=500 words (8x4=32, any 4 of 5).",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "grading-system",
      text: "Clause 13: 10-Point Grading System & Formula",
    },
    {
      type: "table",
      headers: ["Qualification", "Grade", "Marks (/100)", "Grade Point", "CGPA", "Hons. Classification"],
      rows: MPC_NEP_GRADING_BANDS.map((b) => [
        b.qualification,
        b.grade,
        b.markRangeLabel,
        String(b.gradePoint),
        b.cgpaRangeLabel,
        b.honsClassification,
      ]),
    },
    {
      type: "paragraph",
      text: "Equivalent Percentage Formula: (CGPA - 0.50) x 10 (applicable for CGPA > 4.5 and CGPA < 10). Minimum pass grade is D in Theory, Practical, and Project individually. Students get 3 chances to clear back papers within 7 academic years, 1 improvement chance in the next semester, and 15 calendar days from result publication to apply for Re-addition.",
    },
  ],

  "pg-rules-and-regulations": [
    {
      type: "callout",
      calloutType: "info",
      title: "Official Results, Re-Addition & Exam Notices",
      text: "Check PG semester results, form fill-up dates, and re-addition circulars on the official college website: <a href=\"https://mpcautocollege.org.in/\" target=\"_blank\" rel=\"noopener noreferrer\">mpcautocollege.org.in</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "pg-overview",
      text: "Duration, Eligibility & Attendance",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Duration:</strong> Two consecutive years across 4 Semesters (CBCS), to be completed within a maximum of 4 years from admission.",
        "<strong>Eligibility:</strong> Bachelor's degree with at least 40% marks in aggregate and in the concerned subject separately.",
        "<strong>Attendance:</strong> Minimum 75% in theory and practical classes separately (up to 15% condonation in exceptional cases, plus 5% for National/International competition representation).",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "pg-marks-structure",
      text: "Semester Marks Structure (500 Marks per Semester)",
    },
    {
      type: "table",
      headers: ["Stream", "Semesters I to III", "Semester IV", "Total"],
      rows: [
        ["Arts / Commerce", "5 Theory Papers x 100 = 500 each (Sem III includes Research Methodology)", "4 Theory Papers (400) + Paper XX Seminar/Project (100) = 500", "2,000"],
        ["Science", "4 Theory Papers (400) + 1 Practical Paper (100) = 500 each", "2 Theory Papers (200) + Paper XVIII Practical (200) + Paper XIX Project Work (100) = 500", "2,000"],
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "pg-passing-and-division",
      text: "Passing Criteria, Divisions, Repeat & Re-addition",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Passing Marks:</strong> 36% in aggregate of all theory papers and 40% in Practical/Seminar papers. If any paper has below 30% marks, those marks are excluded from aggregate computation.",
        "<strong>Division Classification:</strong> First Class >= 60%, Second Class >= 48% and < 60%, Third Class >= 36% and < 48%.",
        "<strong>Repeat & Improvement:</strong> Improvement allowed once within 2 years (if >= 30% theory / >= 40% practical). Failed papers (< 30% theory or < 40% practical/seminar) can be cleared within 4 academic years.",
        "<strong>Re-addition & Script Supply:</strong> Apply for Re-addition within 30 days and Xerox copies of valued answer scripts within 60 days of result publication.",
      ],
    },
  ],

  "campus-room-directory": [
    {
      type: "callout",
      calloutType: "tip",
      title: "Takhatpur Campus Navigation (Chapter 19)",
      text: "Use this block-by-block directory to locate classrooms, science laboratories, the Central Library, Examination Cell, and the 130-Seated A/C Computer Lab (Room 218).",
    },
    {
      type: "table",
      headers: ["Block & Floor", "Room Range", "Departments, Labs & Facilities"],
      rows: MPC_CAMPUS_BLOCKS,
    },
  ],

  "holiday-list-2026": [
    {
      type: "callout",
      calloutType: "info",
      title: "Total Holidays: 72 Days (Chapter 20)",
      text: "Includes 35 days of Summer Vacation (07-05-26 to 16-06-26, excluding 6 Sundays) and 8 days of Puja Vacation (17-10-26 to 26-10-26, excluding 2 Sundays). For 2027 holiday updates and urgent college notices, check <a href=\"https://mpcautocollege.org.in/\" target=\"_blank\" rel=\"noopener noreferrer\">mpcautocollege.org.in</a>.",
    },
    {
      type: "heading",
      level: 2,
      id: "general-holidays-2026",
      text: "Holidays List for the Year 2026",
    },
    {
      type: "table",
      headers: ["Sl.", "Name of the Festival", "Date", "Day of the Week", "Days"],
      rows: MPC_HOLIDAYS_2026,
    },
    {
      type: "heading",
      level: 2,
      id: "optional-holidays-2026",
      text: "Optional Holidays (Employees may avail any one)",
    },
    {
      type: "table",
      headers: ["Sl.", "Occasion", "Date", "Day of the Week", "Days"],
      rows: MPC_OPTIONAL_HOLIDAYS_2026,
    },
  ],

  "library-hostel-and-campus-rules": [
    {
      type: "heading",
      level: 2,
      id: "uniform-and-discipline",
      text: "College Uniform & Campus Rules (Chapter 10)",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Boys Uniform:</strong> Black Full Pants, Steel Grey Shirt, White Dhoti (plain without any design, stripe, or check).",
        "<strong>Girls Uniform:</strong> Steel Grey Kameez, White Salwar & Dupatta, or Steel Grey/White Saree (plain without design, stripe, or check).",
        "<strong>ID Card & Principal Meeting Hours:</strong> Students must carry Identity Cards daily. Students wishing to meet the Principal may do so between 2:30 PM and 3:30 PM on any working day.",
        "<strong>Zero Ragging Policy:</strong> Ragging is strictly prohibited on campus and in hostels; freshers facing ragging must report immediately to the Principal.",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "central-library",
      text: "Central Library Borrowing Rules (Chapter 11)",
    },
    {
      type: "paragraph",
      text: "The Central Library holds over 1,15,000 text and reference books. Transaction timings are 11:00 AM to 2:00 PM (with Identity Card and Library Pass Book). Duplicate Pass Book fee is Rs. 50.00. Tampering with a book barcode attracts a penalty of 10x the book price. Delayed returns attract Re. 1.00 per day for students (Rs. 2/day for teaching staff after 30 days).",
    },
    {
      type: "table",
      headers: ["Borrower Category", "Books Permitted", "Loan Period"],
      rows: [
        ["Teaching Staff (each)", "10", "30 days"],
        ["Ministerial Staff, Demonstrators, Librarian, P.E.T. (each)", "3", "15 days"],
        ["UG Honours Students (each)", "4", "14 days"],
        ["PG Students (each)", "6", "14 days"],
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "hostels-and-mess",
      text: "Hostel Capacity, Gate Timings & Mess Rules (Chapter 15)",
    },
    {
      type: "table",
      headers: ["Sl.", "Hostel Name", "Intake Capacity"],
      rows: MPC_HOSTELS_8,
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Gate Closing Timings:</strong> Boys Hostels close at 10:30 PM; Women's Hostels close at 5:30 PM. Authorised local guardians may meet women boarders in daytime between 6:30 AM and 5:30 PM.",
        "<strong>Prohibited Items:</strong> Heaters, stoves, irons, electrical cooking gadgets, and unprescribed drugs/intoxicants are prohibited. Cooking inside hostel rooms carries a Rs. 500 fine.",
        "<strong>Mess Dues & Minimum Meals:</strong> Outstanding mess dues must be cleared by the 15th of the next month (meals stop from the 16th). Messing is compulsory with a minimum billing of 40 meals per calendar month.",
      ],
    },
  ],

  "history-awards-and-governance": [
    {
      type: "heading",
      level: 2,
      id: "institutional-milestones",
      text: "Institutional Milestones (1948 to 2026)",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>10 July 1948:</strong> Established as a Government Intermediate College at Baripada.",
        "<strong>1956-57 & 1968:</strong> Honours teaching introduced; PG classes introduced in History (1972-73), Economics (1976-77), Commerce (1978-79), Chemistry (1979-80), and Physics (1980-81).",
        "<strong>September 1999:</strong> Conferred Autonomous Status by UGC (re-accredited by NAAC with 'B' Grade in 2016).",
        "<strong>08 June 2001:</strong> Moved to the sprawling Takhatpur campus (73 acres).",
      ],
    },
    {
      type: "heading",
      level: 2,
      id: "idol-award",
      text: "M.P.C. Autonomous College Idol Award (Chapter 12)",
    },
    {
      type: "table",
      headers: ["Sl.", "Competition Level", "1st Position", "2nd Position", "3rd Position"],
      rows: [
        ["01", "College (Inter Class) Level", "03 Points", "02 Points", "01 Point"],
        ["02", "Inter College (District Level)", "04 Points", "03 Points", "02 Points"],
        ["03", "Inter College (State Level)", "06 Points", "05 Points", "04 Points"],
        ["04", "Inter College (National Level)", "08 Points", "07 Points", "06 Points"],
        ["05", "Inter College (International Level)", "10 Points", "09 Points", "08 Points"],
      ],
    },
    {
      type: "paragraph",
      text: "Additional points: NCC/NSS/YRC/Rovers & Rangers Camp participation = 2 points; State Level (Rajya Puraskar) = 6 points; National Level (Rastrapati Puraskar) = 10 points. Academic score adds (Percentage / 10) points (e.g. 71% = 7.1 points). Students with academic arrears (Back Paper) or proven misconduct are not eligible.",
    },
    {
      type: "heading",
      level: 2,
      id: "memorial-prizes",
      text: "Memorial Prizes & Scholarships (Chapter 13)",
    },
    {
      type: "list",
      listType: "bullet",
      items: [
        "<strong>Kulamani & Parbatinath Memorial Prize:</strong> CHSE Arts & Science Toppers.",
        "<strong>Dr. Jyotiranjan Nayak Memorial Prize:</strong> Topper in Economics.",
        "<strong>Brundaban Chandra Mohanty Memorial Prize:</strong> Topper in Chemistry.",
        "<strong>Nirupama Mohanty Memorial Prize:</strong> Best Science Graduate.",
        "<strong>Uttamamani Kalia Memorial Prize:</strong> Topper in Zoology Hons. (Rs. 1,000 + certificate).",
        "<strong>Ramdas Marndi Memorial Scholarship:</strong> Best Science Graduate & Best ST Graduate.",
        "<strong>Sushila Batahari Jena Memorial Scholarship:</strong> Geology Hons. toppers across 1st, 2nd, and 3rd year.",
        "<strong>2024-25 New Prizes:</strong> Manisha Sharma Memorial Prize (B.Com/M.Com Toppers) and Gobinda Chandra Marandi Memorial Prize (History Department Toppers).",
      ],
    },
  ],
};
