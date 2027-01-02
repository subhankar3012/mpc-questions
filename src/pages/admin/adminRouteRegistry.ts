import {
  LayoutDashboard, Inbox, Files, GraduationCap, Newspaper, ChartNoAxesCombined, Settings,
  FileStack, ScanText, BookOpen, MessageSquare, Flag, Upload, School, Library, FileText,
  Megaphone, ShieldCheck, HeartHandshake, SlidersHorizontal, ClipboardCheck, type LucideIcon,
} from "lucide-react";
import { ADMIN_BASE_PATH as base } from "@/config/routes";

type Page = { id: string; label: string; to: string; icon: LucideIcon };
type Section = { label: string; icon: LucideIcon; pages: Page[] };
const page = (id: string, label: string, path: string, icon: LucideIcon): Page =>
  ({ id, label, to: base + path, icon });

export const sections: Section[] = [
  { label: "Today", icon: LayoutDashboard, pages: [
    page("today", "Overview", "", LayoutDashboard),
  ] },
  { label: "Inbox", icon: Inbox, pages: [
    page("uploads", "Uploads", "/uploads", Upload),
    page("reports", "Paper issues", "/settings?tab=reports", Flag),
    page("contacts", "Messages", "/settings?tab=contacts", MessageSquare),
  ] },
  { label: "Papers", icon: Files, pages: [
    page("papers", "Archive", "/papers", FileStack),
    page("ocr", "OCR queue", "/ocr-logs", ScanText),
    page("review", "Paper analysis", "/content?tab=review", ClipboardCheck),
  ] },
  { label: "Academics", icon: GraduationCap, pages: [
    page("departments", "Programmes", "/departments", School),
    page("syllabus", "Syllabi", "/content?tab=syllabus", BookOpen),
    page("extraction", "Syllabus queue", "/syllabus-logs", Library),
  ] },
  { label: "Publishing", icon: Newspaper, pages: [
    page("notices", "Notices", "/content?tab=notices", Megaphone),
    page("docs", "Documentation", "/content?tab=docs", FileText),
  ] },
  { label: "Reports", icon: ChartNoAxesCombined, pages: [
    page("submissions", "Donation submissions", "/settings?tab=donations&view=submissions", HeartHandshake),
  ] },
  { label: "Settings", icon: Settings, pages: [
    page("general", "Site & maintenance", "/settings?tab=general", SlidersHorizontal),
    page("donations", "Donations & UPI", "/settings?tab=donations", HeartHandshake),
    page("security", "Security", "/settings?tab=security", ShieldCheck),
  ] },
];

export const destinations = sections.flatMap(section => section.pages.map(item => ({ section, item })));

export function resolveAdminPage(pathname: string, search: string) {
  const path = pathname.slice(base.length).replace(/\/+$/, "");
  const editor = /^\/(papers|questions)\/[^/]+\/questions$/.test(path);
  const params = new URLSearchParams(search);
  let id = params.get("tab");
  if (path === "/settings" && id === "donations" && params.get("view") === "submissions") id = "submissions";
  const current = destinations.find(({ item }) =>
    item.to.split("?")[0] === base + (editor ? "/papers" : path) &&
    (!item.to.includes("?") || item.id === id)
  ) ?? destinations.find(({ item }) => item.id === (path === "/settings" ? "general" : "syllabus"))!;
  return { ...current, title: editor ? "Paper editor" : current.item.label };
}
