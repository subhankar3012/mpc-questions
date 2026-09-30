// Resolves page URLs. Real URLs (https://…) pass straight through; `mock://`
// URLs are rendered as lightweight SVG "scanned" question paper pages.
import { GENERIC_TOPICS, TOPICS } from "@/data/mock";

type PageMeta = {
  college?: string;
  subject: string;
  subjectShort: string;
  course: string;
  semester: number;
  year: number;
  examType: string;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function wrap(text: string, max = 78) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  words.forEach((w) => {
    if ((line + " " + w).trim().length > max) {
      lines.push(line.trim());
      line = w;
    } else line += " " + w;
  });
  if (line.trim()) lines.push(line.trim());
  return lines;
}

const cache = new Map<string, string>();

export function renderMockPage(url: string, meta: PageMeta): string {
  const key = url + meta.examType + (meta.college ?? "");
  const hit = cache.get(key);
  if (hit) return hit;

  const [, pageStr] = url.replace("mock://", "").split(/\/(?=\d+$)/);
  const page = Number(pageStr) || 1;
  const seed = hash(url);
  const topics = TOPICS[meta.subjectShort] ?? GENERIC_TOPICS;
  const pick = (n: number) => topics[(seed + n * 7) % topics.length];
  const verbs = ["Explain", "Define", "Discuss", "Describe", "Differentiate between", "Write short notes on", "What do you mean by", "Illustrate"];
  const verb = (n: number) => verbs[(seed + n * 3) % verbs.length];

  const collegeName = meta.college === "FM" ? "FAKIR MOHAN AUTONOMOUS COLLEGE" : meta.college === "Dharanidhar" ? "DHARANIDHAR UNIVERSITY" : "MPC AUTONOMOUS COLLEGE";

  const W = 820;
  const H = 1160;
  let y = 90;
  const parts: string[] = [];
  const text = (x: number, t: string, opts = "") => {
    parts.push(`<text x="${x}" y="${y}" ${opts}>${esc(t)}</text>`);
  };

  if (page === 1) {
    parts.push(`<text x="${W - 70}" y="60" text-anchor="end" font-size="15">Roll No. ☐☐☐☐☐☐☐☐</text>`);
    y = 120;
    text(W / 2, collegeName, 'text-anchor="middle" font-size="24" font-weight="700" letter-spacing="1"');
    y += 34;
    text(W / 2, `${meta.examType.toUpperCase()} EXAMINATION — ${meta.year}`, 'text-anchor="middle" font-size="18" font-weight="600"');
    y += 30;
    text(W / 2, `${meta.course} • Semester ${meta.semester}`, 'text-anchor="middle" font-size="17"');
    y += 34;
    text(W / 2, meta.subject.toUpperCase(), 'text-anchor="middle" font-size="21" font-weight="700"');
    y += 36;
    const full = meta.examType === "Mid Semester" || meta.examType === "Internal" ? "30" : "80";
    const time = full === "30" ? "1 Hour" : "3 Hours";
    text(70, `Time: ${time}`, 'font-size="16" font-weight="600"');
    text(W - 70, `Full Marks: ${full}`, 'text-anchor="end" font-size="16" font-weight="600"');
    y += 16;
    parts.push(`<line x1="70" y1="${y}" x2="${W - 70}" y2="${y}" stroke="#222" stroke-width="1.5"/>`);
    y += 30;
    text(W / 2, "The figures in the right-hand margin indicate marks.", 'text-anchor="middle" font-size="14" font-style="italic"');
    y += 22;
    text(W / 2, "Candidates are required to answer in their own words as far as practicable.", 'text-anchor="middle" font-size="14" font-style="italic"');
    y += 48;
    text(W / 2, "GROUP – A", 'text-anchor="middle" font-size="17" font-weight="700"');
    y += 32;
    text(70, "1. Answer all questions.", 'font-size="16" font-weight="600"');
    text(W - 70, "[2 × 10]", 'text-anchor="end" font-size="15"');
    y += 32;
    "abcdefghij".split("").forEach((l, i) => {
      const lines = wrap(`(${l}) ${verb(i)} ${pick(i)}.`, 80);
      lines.forEach((ln, li) => {
        text(li === 0 ? 96 : 122, ln, 'font-size="15.5"');
        y += 26;
      });
      y += 4;
    });
  } else {
    y = 90;
    const group = page === 2 ? "GROUP – B" : "GROUP – C";
    text(W / 2, group, 'text-anchor="middle" font-size="17" font-weight="700"');
    y += 34;
    text(70, page === 2 ? "Answer any FOUR questions." : "Answer any TWO questions.", 'font-size="16" font-weight="600" font-style="italic"');
    y += 44;
    const start = page === 2 ? 2 : 2 + 6 + (page - 3) * 4;
    const count = page === 2 ? 6 : 4;
    for (let q = 0; q < count; q++) {
      const n = start + q;
      const lines = wrap(`${n}. ${verb(n + 1)} ${pick(n)}. Also ${verb(n + 4).toLowerCase()} ${pick(n + 3)} with suitable examples.`, 72);
      lines.forEach((ln, li) => {
        text(li === 0 ? 70 : 96, ln, 'font-size="16"');
        if (li === 0) text(W - 70, page === 2 ? "[6]" : "[10]", 'text-anchor="end" font-size="15"');
        y += 28;
      });
      y += 26;
      if (y > H - 140) break;
    }
  }

  parts.push(`<text x="${W / 2}" y="${H - 50}" text-anchor="middle" font-size="14" fill="#555">( ${page} )</text>`);
  const tilt = ((seed % 7) - 3) * 0.08;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fffdf8"/><rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#efe9dc" stroke-width="10"/><g transform="rotate(${tilt} ${W / 2} ${H / 2})" font-family="'Times New Roman', Georgia, serif" fill="#1b1b1b">${parts.join("")}</g></svg>`;
  const out = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, out);
  return out;
}

export function resolvePageSrc(url: string, meta: PageMeta): string {
  return url.startsWith("mock://") ? renderMockPage(url, meta) : url;
}
