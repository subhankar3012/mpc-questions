import { Calculator, ExternalLink, HelpCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { Container, Page } from "@/components/Layout";
import { MPC_NEP_GRADING_BANDS, type GradingBand } from "@/data/mpcHandbookData";
import { usePageMeta } from "@/hooks/usePageMeta";

type CalcTab = "cgpa-to-pct" | "sgpa" | "overall-cgpa";

interface PaperRow {
  id: number;
  name: string;
  credits: number;
  mode: "grade" | "marks";
  gradePoint: number;
  marks: string;
}

interface SemRow {
  id: number;
  label: string;
  sgpa: string;
  credits: number;
}

const GRADE_OPTIONS = MPC_NEP_GRADING_BANDS.slice(0, 8); // O down to F

function getBandForCgpa(cgpa: number): GradingBand {
  if (cgpa >= 9.5) return MPC_NEP_GRADING_BANDS[0];
  if (cgpa >= 8.5) return MPC_NEP_GRADING_BANDS[1];
  if (cgpa >= 7.5) return MPC_NEP_GRADING_BANDS[2];
  if (cgpa >= 6.5) return MPC_NEP_GRADING_BANDS[3];
  if (cgpa >= 5.5) return MPC_NEP_GRADING_BANDS[4];
  if (cgpa >= 5.0) return MPC_NEP_GRADING_BANDS[5];
  if (cgpa >= 4.0) return MPC_NEP_GRADING_BANDS[6];
  return MPC_NEP_GRADING_BANDS[7];
}

function marksToGradePoint(marks: number): number {
  if (marks >= 90) return 10;
  if (marks >= 80) return 9;
  if (marks >= 70) return 8;
  if (marks >= 60) return 7;
  if (marks >= 50) return 6;
  if (marks >= 45) return 5;
  if (marks >= 40) return 4;
  return 0;
}

function computeOfficialPercentage(cgpa: number): { value: number | null; note: string } {
  if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    return { value: null, note: "Enter a valid CGPA between 0.00 and 10.00." };
  }
  const pct = (cgpa - 0.5) * 10;
  if (cgpa > 4.5 && cgpa < 10) {
    return {
      value: Math.max(0, pct),
      note: "Calculated using official MPC formula: (CGPA - 0.50) x 10 (for 4.5 < CGPA < 10).",
    };
  }
  if (cgpa === 10) {
    return {
      value: 95.0,
      note: "Official formula (CGPA - 0.50) x 10 is specified for 4.5 < CGPA < 10 (10.00 gives 95.00%).",
    };
  }
  return {
    value: Math.max(0, pct),
    note: "Note: Official formula (CGPA - 0.50) x 10 applies strictly for 4.5 < CGPA < 10.",
  };
}

export default function CgpaCalculatorPage() {
  usePageMeta(
    "CGPA & SGPA Calculator | MPC Questions",
    "Instant CGPA to Percentage, SGPA, and Cumulative CGPA calculator using the official M.P.C. (Autonomous) College NEP-2020 grading formula."
  );

  useEffect(() => {
    const scriptId = "cgpa-calc-jsonld";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebApplication",
          name: "MPC Autonomous College CGPA & SGPA Calculator",
          url: "https://mpcquestions.com/cgpa-calculator",
          applicationCategory: "EducationalApplication",
          operatingSystem: "All",
          description:
            "Official M.P.C. (Autonomous) College NEP-2020 CGPA to Percentage, SGPA, and Cumulative CGPA calculator.",
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://mpcquestions.com/" },
            { "@type": "ListItem", position: 2, name: "CGPA Calculator", item: "https://mpcquestions.com/cgpa-calculator" },
          ],
        },
      ],
    });
    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, []);

  const [tab, setTab] = useState<CalcTab>("cgpa-to-pct");

  // Tab 1: CGPA to Percentage
  const [cgpaInput, setCgpaInput] = useState("8.00");
  const parsedCgpa = parseFloat(cgpaInput);
  const cgpaPct = useMemo(() => computeOfficialPercentage(parsedCgpa), [parsedCgpa]);
  const cgpaBand = useMemo(
    () => (!Number.isNaN(parsedCgpa) && parsedCgpa >= 0 && parsedCgpa <= 10 ? getBandForCgpa(parsedCgpa) : null),
    [parsedCgpa]
  );

  // Tab 2: SGPA Calculator
  const [papers, setPapers] = useState<PaperRow[]>([
    { id: 1, name: "Paper 1 (Core)", credits: 4, mode: "grade", gradePoint: 9, marks: "82" },
    { id: 2, name: "Paper 2 (Core)", credits: 4, mode: "grade", gradePoint: 8, marks: "75" },
    { id: 3, name: "Paper 3 (Minor)", credits: 4, mode: "grade", gradePoint: 8, marks: "72" },
    { id: 4, name: "Paper 4 (MDC/AEC)", credits: 3, mode: "grade", gradePoint: 9, marks: "85" },
    { id: 5, name: "Paper 5 (SEC/VAC)", credits: 3, mode: "grade", gradePoint: 8, marks: "74" },
  ]);

  const sgpaStats = useMemo(() => {
    let totalCredits = 0;
    let creditIndex = 0;
    for (const p of papers) {
      const gp = p.mode === "marks" ? marksToGradePoint(Number(p.marks) || 0) : p.gradePoint;
      totalCredits += p.credits;
      creditIndex += p.credits * gp;
    }
    const sgpa = totalCredits > 0 ? creditIndex / totalCredits : 0;
    return {
      totalCredits,
      creditIndex,
      sgpa,
      pct: computeOfficialPercentage(sgpa),
    };
  }, [papers]);

  // Tab 3: Overall CGPA Calculator
  const [sems, setSems] = useState<SemRow[]>([
    { id: 1, label: "Semester 1", sgpa: "7.80", credits: 22 },
    { id: 2, label: "Semester 2", sgpa: "8.10", credits: 22 },
    { id: 3, label: "Semester 3", sgpa: "7.95", credits: 22 },
    { id: 4, label: "Semester 4", sgpa: "8.20", credits: 20 },
    { id: 5, label: "Semester 5", sgpa: "8.05", credits: 22 },
    { id: 6, label: "Semester 6", sgpa: "8.30", credits: 18 },
  ]);

  const overallStats = useMemo(() => {
    let totalCredits = 0;
    let totalIndex = 0;
    for (const s of sems) {
      const val = parseFloat(s.sgpa);
      if (!Number.isNaN(val) && val >= 0 && val <= 10 && s.credits > 0) {
        totalCredits += s.credits;
        totalIndex += val * s.credits;
      }
    }
    const cgpa = totalCredits > 0 ? totalIndex / totalCredits : 0;
    return {
      totalCredits,
      cgpa,
      band: getBandForCgpa(cgpa),
      pct: computeOfficialPercentage(cgpa),
    };
  }, [sems]);

  return (
    <Page>
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-10 bg-archive-grid">
        <Container className="max-w-4xl">
          <div className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
            <Link to="/" className="hover:text-[#081C2C]">Home</Link>
            <span>/</span>
            <span className="text-[#2563EB]">CGPA Calculator</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-[#081C2C]">
            MPC CGPA &amp; SGPA Calculator
          </h1>
          <p className="mt-2 text-xs sm:text-base text-[#4B5563]">
            Simple, instant calculation using the official M.P.C. (Autonomous) College NEP-2020 grading formula (2027-28 reference).
          </p>
        </Container>
      </section>

      <Container className="max-w-4xl py-8 sm:py-10 space-y-8">
        {/* Simple 3-Step How-to-Use Guide */}
        <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#081C2C]">
              <HelpCircle className="h-4 w-4 text-[#2563EB]" />
              <span>How to Use This Calculator (3 Simple Steps)</span>
            </div>
            <a
              href="https://mpcautocollege.org.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              <span>Check Official Result Portal</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs text-[#4B5563]">
            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F7F7F4] p-3">
              <p className="font-semibold text-[#081C2C]">1. Already have CGPA?</p>
              <p className="mt-1 leading-relaxed">
                Stay on Tab 1, type your CGPA (e.g. <span className="font-mono">8.00</span>), and see your Percentage (<span className="font-mono">75.00%</span>) and Honours class instantly.
              </p>
            </div>
            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F7F7F4] p-3">
              <p className="font-semibold text-[#081C2C]">2. Need 1 Semester SGPA?</p>
              <p className="mt-1 leading-relaxed">
                Open Tab 2, pick each paper&rsquo;s Credits (<span className="font-mono">4</span> for Core/Minor, <span className="font-mono">3</span> for MDC/SEC/VAC) and enter Marks or Grade.
              </p>
            </div>
            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F7F7F4] p-3">
              <p className="font-semibold text-[#081C2C]">3. Need Overall CGPA?</p>
              <p className="mt-1 leading-relaxed">
                Open Tab 3, type each semester&rsquo;s SGPA and total credits (usually <span className="font-mono">22, 22, 22, 20, 22, 18</span>) to get your final CGPA.
              </p>
            </div>
          </div>
        </div>

        {/* 3-Tab Switcher */}
        <div className="flex flex-wrap gap-2 border-b border-[#D9DEE5] pb-3" role="tablist">
          {[
            { id: "cgpa-to-pct" as const, label: "1. CGPA to Percentage" },
            { id: "sgpa" as const, label: "2. SGPA Calculator" },
            { id: "overall-cgpa" as const, label: "3. Overall CGPA" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-[8px] border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? "border-[#081C2C] bg-[#081C2C] text-white"
                  : "border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: CGPA TO PERCENTAGE */}
        {tab === "cgpa-to-pct" && (
          <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-5 sm:p-6 space-y-5">
            <div>
              <label htmlFor="cgpa-input" className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#081C2C]">
                Enter Your CGPA (0.00 - 10.00)
              </label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  id="cgpa-input"
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  value={cgpaInput}
                  onChange={(e) => setCgpaInput(e.target.value)}
                  className="h-11 w-44 rounded-[8px] border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 font-mono text-lg font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCgpaInput("8.00")}
                  className="inline-flex h-11 items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-3 font-mono text-xs text-[#4B5563] hover:border-[#081C2C] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {cgpaPct.value !== null && cgpaBand ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
                  <span className="font-mono text-[11px] uppercase text-[#1D4ED8]">Equivalent Percentage</span>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#081C2C]">
                    {cgpaPct.value.toFixed(2)}%
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-4">
                  <span className="font-mono text-[11px] uppercase text-[#667085]">Letter Grade &amp; Band</span>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#081C2C]">
                    {cgpaBand.grade} ({cgpaBand.qualification})
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-4">
                  <span className="font-mono text-[11px] uppercase text-[#667085]">4-Yr Hons. Classification</span>
                  <p className="mt-1 text-sm font-semibold text-[#081C2C]">
                    {cgpaBand.honsClassification === "-" ? "Pass / Below Hons. Cutoff" : cgpaBand.honsClassification}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F7F7F4] p-3.5 text-xs text-[#4B5563] space-y-1">
              <p className="font-medium text-[#081C2C]">{cgpaPct.note}</p>
              <p>
                3-Year Pass with Distinction: Eligible if aggregate CGPA &gt;= 5.5 (Semester I to VI) on first appearance without Back Paper Clearance, Hard Case, or MP.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: SGPA CALCULATOR */}
        {tab === "sgpa" && (
          <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm text-[#4B5563]">
                Select Credits and either choose your Letter Grade or enter Marks (/100).
              </p>
              <button
                type="button"
                onClick={() =>
                  setPapers((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      name: `Paper ${prev.length + 1}`,
                      credits: 4,
                      mode: "grade",
                      gradePoint: 8,
                      marks: "75",
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#081C2C] px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#2563EB] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Paper</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {papers.map((row, idx) => {
                const rowGp =
                  row.mode === "marks" ? marksToGradePoint(Number(row.marks) || 0) : row.gradePoint;
                return (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F7F7F4] p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={row.name}
                      aria-label={`Paper ${idx + 1} name`}
                      onChange={(e) =>
                        setPapers((prev) =>
                          prev.map((p) => (p.id === row.id ? { ...p, name: e.target.value } : p))
                        )
                      }
                      className="h-9 w-full rounded-[6px] border border-[#D9DEE5] bg-white px-2.5 text-xs font-medium text-[#081C2C]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      aria-label={`Paper ${idx + 1} credits`}
                      value={row.credits}
                      onChange={(e) =>
                        setPapers((prev) =>
                          prev.map((p) =>
                            p.id === row.id ? { ...p, credits: Number(e.target.value) } : p
                          )
                        )
                      }
                      className="h-9 w-full rounded-[6px] border border-[#D9DEE5] bg-white px-2 font-mono text-xs text-[#081C2C]"
                    >
                      <option value={4}>4 Cr (Core)</option>
                      <option value={3}>3 Cr (MDC/SEC)</option>
                      <option value={2}>2 Cr</option>
                      <option value={6}>6 Cr</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      aria-label={`Paper ${idx + 1} input mode`}
                      value={row.mode}
                      onChange={(e) =>
                        setPapers((prev) =>
                          prev.map((p) =>
                            p.id === row.id
                              ? { ...p, mode: e.target.value as "grade" | "marks" }
                              : p
                          )
                        )
                      }
                      className="h-9 w-full rounded-[6px] border border-[#D9DEE5] bg-white px-2 font-mono text-xs text-[#081C2C]"
                    >
                      <option value="grade">By Grade</option>
                      <option value="marks">By Marks</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    {row.mode === "grade" ? (
                      <select
                        aria-label={`Paper ${idx + 1} grade`}
                        value={row.gradePoint}
                        onChange={(e) =>
                          setPapers((prev) =>
                            prev.map((p) =>
                              p.id === row.id ? { ...p, gradePoint: Number(e.target.value) } : p
                            )
                          )
                        }
                        className="h-9 w-full rounded-[6px] border border-[#D9DEE5] bg-white px-2 font-mono text-xs text-[#081C2C]"
                      >
                        {GRADE_OPTIONS.map((g) => (
                          <option key={g.grade} value={g.gradePoint}>
                            {g.grade} ({g.gradePoint}) - {g.qualification}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label={`Paper ${idx + 1} marks`}
                        value={row.marks}
                        onChange={(e) =>
                          setPapers((prev) =>
                            prev.map((p) => (p.id === row.id ? { ...p, marks: e.target.value } : p))
                          )
                        }
                        placeholder="Marks / 100"
                        className="h-9 w-full rounded-[6px] border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs text-[#081C2C]"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                    <span className="rounded bg-white px-2 py-1 font-mono text-[11px] font-semibold text-[#081C2C] border border-[#D9DEE5]">
                      GP: {rowGp}
                    </span>
                    <button
                      type="button"
                      disabled={papers.length <= 1}
                      aria-label={`Remove Paper ${idx + 1}`}
                      onClick={() => setPapers((prev) => prev.filter((p) => p.id !== row.id))}
                      className="grid h-9 w-9 place-items-center rounded-[6px] border border-[#D9DEE5] bg-white text-[#667085] hover:border-red-300 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-3.5">
                <span className="font-mono text-[10px] uppercase text-[#667085]">Total Credits</span>
                <p className="mt-1 font-mono text-lg font-semibold text-[#081C2C]">{sgpaStats.totalCredits}</p>
              </div>
              <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-3.5">
                <span className="font-mono text-[10px] uppercase text-[#667085]">Credit Index</span>
                <p className="mt-1 font-mono text-lg font-semibold text-[#081C2C]">{sgpaStats.creditIndex}</p>
              </div>
              <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
                <span className="font-mono text-[10px] uppercase text-[#1D4ED8]">Semester SGPA</span>
                <p className="mt-1 font-mono text-xl font-bold text-[#081C2C]">{sgpaStats.sgpa.toFixed(2)}</p>
              </div>
              <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-3.5">
                <span className="font-mono text-[10px] uppercase text-[#667085]">Equiv. Percentage</span>
                <p className="mt-1 font-mono text-lg font-semibold text-[#081C2C]">
                  {sgpaStats.pct.value !== null ? `${sgpaStats.pct.value.toFixed(2)}%` : "-"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: OVERALL CGPA CALCULATOR */}
        {tab === "overall-cgpa" && (
          <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm text-[#4B5563]">
                Enter each semester&rsquo;s SGPA and total credits (Sem 1 to Sem 6/8).
              </p>
              {sems.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    setSems((prev) => [
                      ...prev,
                      {
                        id: Date.now(),
                        label: `Semester ${prev.length + 1}`,
                        sgpa: "8.00",
                        credits: 20,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#081C2C] px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#2563EB] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Semester</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sems.map((s, idx) => (
                <div
                  key={s.id}
                  className="flex items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F7F7F4] p-3"
                >
                  <span className="w-24 shrink-0 font-mono text-xs font-semibold text-[#081C2C]">
                    {s.label}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    aria-label={`${s.label} SGPA`}
                    value={s.sgpa}
                    onChange={(e) =>
                      setSems((prev) =>
                        prev.map((row) => (row.id === s.id ? { ...row, sgpa: e.target.value } : row))
                      )
                    }
                    className="h-9 w-24 rounded-[6px] border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs text-[#081C2C]"
                    placeholder="SGPA"
                  />
                  <input
                    type="number"
                    min="1"
                    max="40"
                    aria-label={`${s.label} Credits`}
                    value={s.credits}
                    onChange={(e) =>
                      setSems((prev) =>
                        prev.map((row) =>
                          row.id === s.id ? { ...row, credits: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="h-9 w-20 rounded-[6px] border border-[#D9DEE5] bg-white px-2.5 font-mono text-xs text-[#081C2C]"
                    placeholder="Credits"
                  />
                  <button
                    type="button"
                    disabled={sems.length <= 1}
                    aria-label={`Remove ${s.label || idx + 1}`}
                    onClick={() => setSems((prev) => prev.filter((row) => row.id !== s.id))}
                    className="ml-auto grid h-9 w-9 place-items-center rounded-[6px] border border-[#D9DEE5] bg-white text-[#667085] hover:border-red-300 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
                <span className="font-mono text-[11px] uppercase text-[#1D4ED8]">Cumulative CGPA</span>
                <p className="mt-1 font-mono text-2xl font-bold text-[#081C2C]">
                  {overallStats.cgpa.toFixed(2)}
                </p>
              </div>
              <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-4">
                <span className="font-mono text-[11px] uppercase text-[#667085]">Equivalent Percentage</span>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#081C2C]">
                  {overallStats.pct.value !== null ? `${overallStats.pct.value.toFixed(2)}%` : "-"}
                </p>
              </div>
              <div className="rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] p-4">
                <span className="font-mono text-[11px] uppercase text-[#667085]">Total Credits / Band</span>
                <p className="mt-1 font-mono text-sm font-semibold text-[#081C2C]">
                  {overallStats.totalCredits} Credits ({overallStats.band.grade})
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Official Grading Table Reference */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-serif text-xl font-medium text-[#081C2C]">
              Official MPC NEP-2020 Grading Table (Clause 13)
            </h2>
          </div>
          <div className="overflow-x-auto rounded-[12px] border border-[#D9DEE5] bg-white">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4]">
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">Qualification</th>
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">Grade</th>
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">Marks (/100)</th>
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">Grade Point</th>
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">CGPA</th>
                  <th className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase text-[#081C2C]">4-Yr Hons.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {MPC_NEP_GRADING_BANDS.map((b) => (
                  <tr key={b.grade} className="hover:bg-[#F7F7F4]/60">
                    <td className="px-3.5 py-2 text-[#1F2937]">{b.qualification}</td>
                    <td className="px-3.5 py-2 font-mono font-semibold text-[#081C2C]">{b.grade}</td>
                    <td className="px-3.5 py-2 font-mono text-[#374151]">{b.markRangeLabel}</td>
                    <td className="px-3.5 py-2 font-mono text-[#374151]">{b.gradePoint}</td>
                    <td className="px-3.5 py-2 font-mono text-[#374151]">{b.cgpaRangeLabel}</td>
                    <td className="px-3.5 py-2 text-[#374151]">{b.honsClassification}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <AdSlot format="horizontal" />
      </Container>
    </Page>
  );
}
