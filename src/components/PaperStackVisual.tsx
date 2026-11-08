import { motion } from "framer-motion";
import { FileText, Sparkles } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export function PaperStackVisual({
  paperCount,
  yearRange,
}: {
  paperCount?: number;
  yearRange?: string;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[440px] xl:max-w-[480px] select-none py-3 sm:py-8">
      {/* Decorative vertical blue accent line */}
      <div className="absolute -left-6 top-8 bottom-8 w-[2px] bg-gradient-to-b from-transparent via-[#2563EB] to-transparent opacity-50 hidden sm:block" />

      {/* Floating editorial tags */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="absolute -top-1 right-2 z-30 rounded-full border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3.5 sm:py-1 text-[10px] sm:text-[11px] font-mono font-bold tracking-wider text-[#081C2C] shadow-paper flex items-center gap-1.5"
      >
        <span className="text-[#2563EB]">●</span>{" "}
        {paperCount
          ? `${paperCount > 1 ? `${paperCount - 1}+` : paperCount} PAPERS ARCHIVED`
          : "DIGITAL ARCHIVE"}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="absolute -bottom-1.5 sm:-bottom-2 left-0 z-30 rounded-md border border-[#D9DEE5] bg-[#081C2C] px-2.5 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[10px] font-mono font-bold text-white shadow-paper tracking-widest"
      >
        {yearRange ? `${yearRange} ARCHIVE` : "AUTHENTIC PYQ ARCHIVE"}
      </motion.div>

      {/* STACK OF PAPERS */}
      <div className="relative h-[310px] sm:h-[420px] w-full">
        {/* Paper Sheet 3 (Bottom-most layer) */}
        <div
          className="absolute inset-x-4 sm:inset-x-6 top-4 sm:top-8 h-[275px] sm:h-[380px] rounded-2xl border border-[#CBD5E1] bg-[#F1F3F5] opacity-70 shadow-paper"
          style={{ transform: "rotate(-3deg) translateY(6px)" }}
        />

        {/* Paper Sheet 2 (Middle layer) */}
        <div
          className="absolute inset-x-2 sm:inset-x-3 top-2 sm:top-4 h-[290px] sm:h-[390px] rounded-2xl border border-[#D9DEE5] bg-[#FAF9F5] shadow-paper"
          style={{ transform: "rotate(1.5deg) translateY(3px)" }}
        >
          {/* Subtle printed exam watermark header */}
          <div className="p-4 sm:p-6 text-right opacity-30 font-mono text-[9px] sm:text-[10px] text-[#667085]">
            M.P.C. (AUTO.) COLL. • OPERATING SYSTEMS
          </div>
        </div>

        {/* Paper Sheet 1 (Top-most authentic paper, rotated 2 degrees) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          whileHover={{ rotate: 0, scale: 1.01 }}
          className="absolute inset-0 rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-7 shadow-paper-elevated transition-transform duration-200"
          style={{ transform: "rotate(2deg)" }}
        >
          {/* Paper Header matching authentic college question paper */}
          <div className="border-b border-[#D9DEE5] pb-2.5 sm:pb-4 text-center">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono text-[#667085] mb-1 sm:mb-2">
              <span>EXAM / 2025</span>
              <span>TIME: 3 HOURS</span>
              <span>FULL MARKS: 80</span>
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
              <BrandLogo variant="symbol" className="h-4 w-4 sm:h-5 sm:w-5 object-contain" />
              <h4 className="text-[11px] sm:text-xs font-mono font-extrabold tracking-wider sm:tracking-widest uppercase text-[#081C2C]">
                MPC Autonomous College, Baripada
              </h4>
            </div>
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#667085]">
              BCA: SEMESTER IV EXAMINATION, 2025
            </p>

            <div className="mt-1.5 sm:mt-2 inline-block rounded border border-[#2563EB]/40 bg-blue-50/60 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-[#2563EB]">
              DATABASE MANAGEMENT SYSTEMS
            </div>
            <p className="text-[9px] sm:text-[10px] font-mono text-[#667085] mt-0.5 sm:mt-1">
              REGULAR EXAMINATION
            </p>
          </div>

          {/* Authentic Question Paper Snippets */}
          <div className="mt-2.5 sm:mt-4 space-y-2 sm:space-y-3 font-serif text-[10px] sm:text-[11.5px] leading-snug sm:leading-relaxed text-[#111827]">
            <div className="border-l-2 border-[#2563EB] pl-2 sm:pl-2.5">
              <span className="font-sans font-bold text-[9px] sm:text-[10px] text-[#2563EB] uppercase block">
                GROUP A (Answer all questions)
              </span>
              <p className="mt-0.5 sm:mt-1">
                <strong>Q1.</strong> (a) Explain <strong>BCNF</strong> with a suitable relational schema and compare it with 3NF.
              </p>
              <p className="mt-0.5 sm:mt-1 text-[#667085]">
                (b) Discuss the <strong>ACID properties</strong> of a transaction with practical banking scenarios.
              </p>
            </div>

            <div className="border-l-2 border-[#D9DEE5] pl-2 sm:pl-2.5 pt-0.5 sm:pt-1">
              <span className="font-sans font-bold text-[9px] sm:text-[10px] text-[#667085] uppercase block">
                GROUP B (Answer any two)
              </span>
              <p className="mt-0.5 sm:mt-1">
                <strong>Q2.</strong> What is two-phase locking protocol? Explain concurrency control in DBMS.
              </p>
            </div>
          </div>

          {/* Bottom archive seal / stamp */}
          <div className="absolute bottom-2.5 right-3 sm:bottom-4 sm:right-5 flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-mono text-[#081C2C]">
            <BrandLogo variant="symbol" className="h-3 w-3 sm:h-3.5 sm:w-3.5 object-contain" />
            <span>VERIFIED ARCHIVE COPY</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
