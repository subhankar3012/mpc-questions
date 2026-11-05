import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ARCHIVE_DIR = path.join(ROOT_DIR, 'data', 'competitive-archive');
const MANIFEST_PATH = path.join(ARCHIVE_DIR, 'manifest.json');

// List of target downloads for Odisha Government and Entrances
const ODISHA_DOWNLOADS = [
  // --- OPSC OAS (06-opsc-civil-services/opsc-oas) ---
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Prelims)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/07/QP_OCS_2025_Prelim_Paper-I.pdf",
    filename: "OPSC-OAS-2023-Prelims-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "CSAT Paper 2 (Prelims)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/07/QP_OCS_2025_Prelim_Paper-II.pdf",
    filename: "OPSC-OAS-2023-Prelims-CSAT-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Prelims)",
    year: 2022,
    url: "https://objectiveias.in/wp-content/uploads/2025/10/072425_OCSE_P1.pdf",
    filename: "OPSC-OAS-2022-Prelims-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "CSAT Paper 2 (Prelims)",
    year: 2022,
    url: "https://objectiveias.in/wp-content/uploads/2025/10/072425_OCSE_P2.pdf",
    filename: "OPSC-OAS-2022-Prelims-CSAT-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Prelims)",
    year: 2021,
    url: "https://objectiveias.in/wp-content/uploads/2025/01/GS-Paper-I.pdf",
    filename: "OPSC-OAS-2021-Prelims-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "CSAT Paper 2 (Prelims)",
    year: 2021,
    url: "https://objectiveias.in/wp-content/uploads/2025/01/GS-Paper-II.pdf",
    filename: "OPSC-OAS-2021-Prelims-CSAT-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Prelims)",
    year: 2020,
    url: "https://objectiveias.in/wp-content/uploads/2024/11/072021_OCS-Pre-2020_Question_-General-Studies-Paper-I.pdf",
    filename: "OPSC-OAS-2020-Prelims-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "CSAT Paper 2 (Prelims)",
    year: 2020,
    url: "https://objectiveias.in/wp-content/uploads/2024/11/072021_OCS-Pre-2020_Question_General-Studies-Paper-II.pdf",
    filename: "OPSC-OAS-2020-Prelims-CSAT-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Prelims)",
    year: 2019,
    url: "https://objectiveias.in/wp-content/uploads/2024/11/46_111920_Pre_Question_GS-I.pdf",
    filename: "OPSC-OAS-2019-Prelims-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "CSAT Paper 2 (Prelims)",
    year: 2019,
    url: "https://objectiveias.in/wp-content/uploads/2024/11/111920_Pre_Question_GS-II.pdf",
    filename: "OPSC-OAS-2019-Prelims-CSAT-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "Essay (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/56_Essay.pdf",
    filename: "OPSC-OAS-2023-Mains-Essay.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 1 (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/88_GS_I.pdf",
    filename: "OPSC-OAS-2023-Mains-General-Studies-Paper-1.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 2 (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/13_GS_II.pdf",
    filename: "OPSC-OAS-2023-Mains-General-Studies-Paper-2.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 3 (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/GS_III.pdf",
    filename: "OPSC-OAS-2023-Mains-General-Studies-Paper-3.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "General Studies Paper 4 (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/GS_IV.pdf",
    filename: "OPSC-OAS-2023-Mains-General-Studies-Paper-4.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "Compulsory Odia Language (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/Odia_Language.pdf",
    filename: "OPSC-OAS-2023-Mains-Compulsory-Odia.pdf"
  },
  {
    exam_name: "OPSC OCS (Odisha Civil Services / OAS)",
    category: "06-opsc-civil-services",
    sub_category: "opsc-oas",
    subject: "Compulsory English Language (Mains)",
    year: 2023,
    url: "https://objectiveias.in/wp-content/uploads/2026/03/English_Language.pdf",
    filename: "OPSC-OAS-2023-Mains-Compulsory-English.pdf"
  },

  // --- ODISHA POLICE SI (05-odisha-police/police-si) ---
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 1 (English & Odia)",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/11/Odisha-Police-SI-2023-Paper-1-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-Police-SI-2023-Paper-1-English-Odia.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 1 Answer Key",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/11/Language-Paper-Answer-Key-2023.pdf",
    filename: "Odisha-Police-SI-2023-Paper-1-Language-Answer-Key.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 2 (General Studies)",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/11/Odisha-Police-SI-2023-Paper-2-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-Police-SI-2023-Paper-2-General-Studies.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 2 Answer Key",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/11/GS-Paper-Answer-Key-2023.pdf",
    filename: "Odisha-Police-SI-2023-Paper-2-GS-Answer-Key.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 1 (CBT Shift 1)",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Paper-1-1st-Shift-2-July-2022-By-Techofworld.In-.pdf",
    filename: "Odisha-Police-SI-2022-Paper-1-Shift-1.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 2 (CBT Shift 2)",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Paper-2-2nd-Shift-2-July-2022-By-Techofworld.In-.pdf",
    filename: "Odisha-Police-SI-2022-Paper-2-Shift-2.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 1 (English & Odia)",
    year: 2019,
    url: "https://techofworld.in/wp-content/uploads/2022/10/Odisha-Police-SI-2019-Paper-1-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-Police-SI-2019-Paper-1-English-Odia.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Paper 2 (General Studies)",
    year: 2019,
    url: "https://techofworld.in/wp-content/uploads/2022/10/Odisha-Police-SI-2019-Paper-2-Question-By-Techofworld.In-.docx.pdf",
    filename: "Odisha-Police-SI-2019-Paper-2-General-Studies.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Preliminary Examination",
    year: 2016,
    url: "https://techofworld.in/wp-content/uploads/2021/04/Odisha-Police-SI-2016-Preliminary-By-Techofworld.In_.pdf",
    filename: "Odisha-Police-SI-2016-Preliminary-Exam.pdf"
  },
  {
    exam_name: "Odisha Police Sub-Inspector (SI)",
    category: "05-odisha-police",
    sub_category: "police-si",
    subject: "Main Examination",
    year: 2015,
    url: "https://techofworld.in/wp-content/uploads/2021/04/Odisha-Police-SI-2015-Main-By-Techofworld.In_.pdf",
    filename: "Odisha-Police-SI-2015-Main-Exam.pdf"
  },

  // --- ODISHA POLICE CONSTABLE (05-odisha-police/police-constable) ---
  {
    exam_name: "Odisha Police Constable",
    category: "05-odisha-police",
    sub_category: "police-constable",
    subject: "Civil Constable Written Exam",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/03/Odisha_Police_Constable_Civil_2023_Question_Paper_By_Techofworld.pdf",
    filename: "Odisha-Police-Constable-Civil-2023-Question-Paper.pdf"
  },
  {
    exam_name: "Odisha Police Constable",
    category: "05-odisha-police",
    sub_category: "police-constable",
    subject: "Set C Official Answer Key",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/03/SET-C-ANSWER-KEY-Techofworld.In-.pdf",
    filename: "Odisha-Police-Constable-Civil-2023-Answer-Key-Set-C.pdf"
  },
  {
    exam_name: "Odisha Police Constable",
    category: "05-odisha-police",
    sub_category: "police-constable",
    subject: "Civil Constable Written Exam",
    year: 2018,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-Civil-Constable-2018-By-Techofworld.In_-.pdf",
    filename: "Odisha-Police-Constable-Civil-2018-Question-Paper.pdf"
  },
  {
    exam_name: "Odisha Police Constable",
    category: "05-odisha-police",
    sub_category: "police-constable",
    subject: "Battalion Constable Written Exam",
    year: 2017,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-Battalion-Police-Constable-2017-By-Techofworld.In_-.pdf",
    filename: "Odisha-Police-Constable-Battalion-2017-Question-Paper.pdf"
  },

  // --- OSSC CGL (04-ossc-recruitment/ossc-cgl) ---
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Preliminary Examination",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/05/OSSC-CGL-2023-Preliminary-Exam-Question-Paper-By-Techofworld.In-.pdf",
    filename: "OSSC-CGL-2023-Preliminary-Exam-Question-Paper.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Preliminary Exam Revised Answer Key",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/10/OSSC-CGL-Revised-Answer-Key-2023.pdf",
    filename: "OSSC-CGL-2023-Preliminary-Revised-Answer-Key.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Mains Examination (Mathematics)",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2024/01/OSSC-CGL-MAIN-2023-MATH-By-Techofworld.In-.pdf",
    filename: "OSSC-CGL-2023-Mains-Mathematics.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Mains Examination (General Knowledge)",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2024/01/OSSC-CGL-MAIN-2023-GK-By-Techofworld.In-.pdf",
    filename: "OSSC-CGL-2023-Mains-General-Knowledge.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Mains Examination (Odia and English)",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2024/01/OSSC-CGL-MAIN-2023-Odia-English-By-Techofworld.In-.pdf",
    filename: "OSSC-CGL-2023-Mains-Odia-and-English.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Prelims (11 Oct Shift 1)",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/10/OSSC-CGL-11-OCT-2022-1st-Shift-By-Techofworld.In_.pdf",
    filename: "OSSC-CGL-2022-Prelims-11-Oct-Shift-1.pdf"
  },
  {
    exam_name: "OSSC CGL (Combined Graduate Level)",
    category: "04-ossc-recruitment",
    sub_category: "ossc-cgl",
    subject: "Prelims (11 Oct Shift 2)",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/10/OSSC-CGL-11-OCT-2022-2nd-Shift-By-Techofworld.In_.pdf",
    filename: "OSSC-CGL-2022-Prelims-11-Oct-Shift-2.pdf"
  },

  // --- OSSSC RI & AMIN (03-osssc-recruitment/osssc-ri-amin) ---
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Paper 1 (General Knowledge)",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-RI-GK-2021-By-Techofworld.In_-.pdf",
    filename: "OSSSC-RI-2021-Paper-1-General-Knowledge.pdf"
  },
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Paper 1 (Mathematics)",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-RI-Math-2021-By-Techofworld.In_-.pdf",
    filename: "OSSSC-RI-2021-Paper-1-Mathematics.pdf"
  },
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Paper 2 (General English)",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-RI-English-2021-By-Techofworld.In_-.pdf",
    filename: "OSSSC-RI-2021-Paper-2-General-English.pdf"
  },
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Paper 2 (Odia Language)",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-RI-Odia-2021-By-Techofworld.In_-.pdf",
    filename: "OSSSC-RI-2021-Paper-2-Odia-Language.pdf"
  },
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Paper 2 (Computer Test)",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2022/09/Odisha-RI-Computer-2021-By-Techofworld.In_-.pdf",
    filename: "OSSSC-RI-2021-Paper-2-Computer-Test.pdf"
  },
  {
    exam_name: "OSSSC RI (Revenue Inspector)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-ri-amin",
    subject: "Official Answer Key",
    year: 2021,
    url: "https://techofworld.in/wp-content/uploads/2021/09/OSSSC-RI-2021-Official-Answer-Key-Techofworld.In_.pdf",
    filename: "OSSSC-RI-2021-Official-Answer-Key.pdf"
  },

  // --- OSSSC PEO & JA (03-osssc-recruitment/osssc-peo-ja) ---
  {
    exam_name: "OSSSC PEO & Junior Assistant (Combined)",
    category: "03-osssc-recruitment",
    sub_category: "osssc-peo-ja",
    subject: "Written Exam Question Paper and Explanation",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/07/OSSSC-PEO-Explanation-2023-By-Techofworld.In-.pdf",
    filename: "OSSSC-PEO-JA-2023-Question-Paper-with-Answer-Key.pdf"
  },

  // --- ODISHA B.ED (02-odisha-pg-entrances/odisha-bed) ---
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed Arts Entrance Paper",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/12/Odisha-B.Ed-ARTS-2023-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-BED-2023-Arts-Entrance-Paper.pdf"
  },
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed Arts & Science Answer Key",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/12/BED-Answer-Key-2023.pdf",
    filename: "Odisha-BED-2023-Official-Answer-Key.pdf"
  },
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed Science Entrance Paper",
    year: 2023,
    url: "https://techofworld.in/wp-content/uploads/2023/12/Odisha-B.Ed-SCIENCE-2023-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-BED-2023-Science-Entrance-Paper.pdf"
  },
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed Arts Entrance Paper",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/09/B.Ed-Arts-2022-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-BED-2022-Arts-Entrance-Paper.pdf"
  },
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed Science Entrance Paper",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2022/09/B.Ed-Science-2022-Question-By-Techofworld.In-.pdf",
    filename: "Odisha-BED-2022-Science-Entrance-Paper.pdf"
  },
  {
    exam_name: "Odisha B.Ed Entrance Exam",
    category: "02-odisha-pg-entrances",
    sub_category: "odisha-bed",
    subject: "B.Ed All Streams Official Answer Key",
    year: 2022,
    url: "https://techofworld.in/wp-content/uploads/2023/05/BED-ANSWER-KEY-All-2022-1.pdf",
    filename: "Odisha-BED-2022-Official-Answer-Key.pdf"
  }
];

async function downloadItem(item) {
  const targetDir = path.join(ARCHIVE_DIR, item.category, item.sub_category);
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, item.filename);

  // Check if file already exists with non-zero size
  if (fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    if (stat.size > 1000) {
      console.log(`[SKIP] Already exists: ${item.filename} (${Math.round(stat.size / 1024)} KB)`);
      return {
        id: `${item.sub_category}-${item.year}-${item.filename.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        exam_name: item.exam_name,
        category: item.category,
        sub_category: item.sub_category,
        subject: item.subject,
        year: item.year,
        file_name: item.filename,
        relative_path: path.relative(ROOT_DIR, targetPath).replace(/\\/g, '/'),
        file_size_kb: Math.round(stat.size / 1024),
        source: item.url.includes('objectiveias') ? 'ObjectiveIAS Archive (objectiveias.in)' : 'Techofworld Odisha Archive (techofworld.in)',
        verified: true,
        downloaded_at: new Date().toISOString()
      };
    }
  }

  console.log(`[DOWNLOAD] Fetching: ${item.filename} from ${item.url}...`);
  try {
    const res = await fetch(item.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(30000)
    });

    if (!res.ok) {
      console.error(`[FAIL] HTTP ${res.status} for ${item.filename}`);
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
      console.error(`[INVALID] Not a PDF: ${item.filename}`);
      return null;
    }

    fs.writeFileSync(targetPath, buf);
    const sizeKb = Math.round(buf.length / 1024);
    console.log(`[SUCCESS] Saved ${item.filename} (${sizeKb} KB)`);

    return {
      id: `${item.sub_category}-${item.year}-${item.filename.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      exam_name: item.exam_name,
      category: item.category,
      sub_category: item.sub_category,
      subject: item.subject,
      year: item.year,
      file_name: item.filename,
      relative_path: path.relative(ROOT_DIR, targetPath).replace(/\\/g, '/'),
      file_size_kb: sizeKb,
      source: item.url.includes('objectiveias') ? 'ObjectiveIAS Archive (objectiveias.in)' : 'Techofworld Odisha Archive (techofworld.in)',
      verified: true,
      downloaded_at: new Date().toISOString()
    };
  } catch (err) {
    console.error(`[ERR] ${item.filename}: ${err.message}`);
    return null;
  }
}

async function run() {
  console.log(`Starting download of ${ODISHA_DOWNLOADS.length} Odisha government and entrance papers...`);
  let manifest = [];
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    } catch {
      manifest = [];
    }
  }

  let successCount = 0;
  for (let i = 0; i < ODISHA_DOWNLOADS.length; i++) {
    const item = ODISHA_DOWNLOADS[i];
    console.log(`\n[${i + 1}/${ODISHA_DOWNLOADS.length}] Processing ${item.filename}...`);
    const result = await downloadItem(item);
    if (result) {
      successCount++;
      // check if exists in manifest
      const existingIdx = manifest.findIndex(m => m.relative_path === result.relative_path);
      if (existingIdx >= 0) {
        manifest[existingIdx] = result;
      } else {
        manifest.push(result);
      }
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
    }
    // slight polite delay between requests
    await new Promise(r => setTimeout(r, 600));
  }

  console.log(`\n========================================`);
  console.log(`FINISHED: ${successCount}/${ODISHA_DOWNLOADS.length} files successfully stored and verified.`);
  console.log(`Total items currently in manifest.json: ${manifest.length}`);
  console.log(`========================================\n`);
}

run();
