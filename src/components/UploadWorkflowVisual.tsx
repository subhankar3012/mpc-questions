import { motion } from "framer-motion";
import { CheckCircle2, FileUp, ShieldCheck } from "lucide-react";

/**
 * Section 13: Visual stack of 3 paper sheets in HTML/CSS
 * Sheet 1: UPLOAD
 * Sheet 2: VERIFY
 * Sheet 3: ARCHIVE
 */
export function UploadWorkflowVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[340px] h-[220px] select-none">
      {/* Sheet 3: ARCHIVE (Bottom) */}
      <div
        className="absolute inset-x-6 top-8 rounded-2xl border border-[#D9DEE5] bg-[#F1F3F5] p-4 shadow-paper opacity-80"
        style={{ transform: "rotate(4deg) translateY(8px)" }}
      >
        <div className="flex items-center justify-between text-xs font-mono font-bold text-[#667085]">
          <span>03 / ARCHIVE</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        </div>
        <p className="mt-2 text-xs font-bold text-[#081C2C]">
          Live in Question Bank
        </p>
      </div>

      {/* Sheet 2: PROCESS (Middle) */}
      <div
        className="absolute inset-x-3 top-4 rounded-2xl border border-[#D9DEE5] bg-[#FAF9F5] p-4 shadow-paper"
        style={{ transform: "rotate(-2deg) translateY(4px)" }}
      >
        <div className="flex items-center justify-between text-xs font-mono font-bold text-[#667085]">
          <span>02 / PROCESS</span>
          <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
        </div>
        <p className="mt-2 text-xs font-bold text-[#081C2C]">
          Automated Pipeline & Storage
        </p>
      </div>

      {/* Sheet 1: UPLOAD (Top) */}
      <motion.div
        whileHover={{ translateY: -4 }}
        className="absolute inset-0 rounded-2xl border border-[#2563EB]/40 bg-white p-5 shadow-paper-elevated"
      >
        <div className="flex items-center justify-between text-xs font-mono font-bold text-[#2563EB]">
          <span>01 / UPLOAD</span>
          <FileUp className="h-4 w-4 text-[#2563EB]" />
        </div>
        <h4 className="mt-2 text-sm font-extrabold text-[#081C2C]">
          Upload PDF / Scan
        </h4>
        <p className="mt-1 text-[11px] text-[#667085] leading-relaxed">
          Course, Semester, Subject & clear photo
        </p>
        <div className="mt-3 inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-mono font-bold text-[#2563EB]">
          Instant Upload
        </div>
      </motion.div>
    </div>
  );
}
