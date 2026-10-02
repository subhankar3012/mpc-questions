import { motion } from "framer-motion";
import {
  Camera,
  Sparkles,
  CheckCircle2,
  ArrowDown,
  ShieldCheck,
  Clock,
} from "lucide-react";

/**
 * Enhanced Student Contribution Workflow Showcase
 * Displays the 3-phase automated pipeline (Capture -> Auto-Optimize -> Live Publish)
 * Eliminates empty space with a clean, responsive academic pipeline card.
 */
export function UploadWorkflowVisual() {
  return (
    <div className="relative mx-auto w-full rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-6 shadow-paper-elevated">
      {/* Pipeline Status Header */}
      <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3.5 mb-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <span className="font-mono text-xs font-bold text-[#081C2C] tracking-wide">
            LIVE INGESTION PIPELINE
          </span>
        </div>
        <span className="inline-flex items-center rounded-md bg-[#F1F3F5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#667085]">
          R2 EDGE STORAGE
        </span>
      </div>

      {/* 3 Step Interactive Workflow Cards */}
      <div className="space-y-2.5">
        {/* Step 1: Upload */}
        <motion.div
          whileHover={{ translateY: -2 }}
          className="group relative flex items-start gap-3.5 rounded-xl border border-[#D9DEE5] bg-[#FAF9F5] p-3.5 transition-all hover:border-[#2563EB]/60 hover:bg-white hover:shadow-xs"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-[#2563EB] border border-blue-100 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
            <Camera className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                01 / CAPTURE
              </span>
              <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB]">
                Photos or PDF
              </span>
            </div>
            <h4 className="mt-0.5 text-xs sm:text-sm font-bold text-[#081C2C]">
              Select Paper & Details
            </h4>
            <p className="mt-0.5 text-[11px] text-[#667085] leading-relaxed">
              Choose Course, Semester, Subject and upload up to 12 clear pages.
            </p>
          </div>
        </motion.div>

        {/* Step Divider / Connector 1 */}
        <div className="flex items-center justify-center -my-1 text-[#98A2B3]">
          <div className="flex items-center gap-1.5 rounded-full bg-[#F1F3F5] px-2.5 py-0.5 text-[10px] font-mono font-medium text-[#667085]">
            <ArrowDown className="h-3 w-3 text-[#2563EB]" />
            <span>Instant client conversion</span>
          </div>
        </div>

        {/* Step 2: Optimize */}
        <motion.div
          whileHover={{ translateY: -2 }}
          className="group relative flex items-start gap-3.5 rounded-xl border border-[#D9DEE5] bg-[#FAF9F5] p-3.5 transition-all hover:border-amber-400/60 hover:bg-white hover:shadow-xs"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700 border border-amber-200 group-hover:bg-amber-600 group-hover:text-white transition-colors">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                02 / OPTIMIZE
              </span>
              <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                Auto WebP
              </span>
            </div>
            <h4 className="mt-0.5 text-xs sm:text-sm font-bold text-[#081C2C]">
              Contrast & Compression
            </h4>
            <p className="mt-0.5 text-[11px] text-[#667085] leading-relaxed">
              Auto-rendered into lightweight WebP to save mobile data for studying students.
            </p>
          </div>
        </motion.div>

        {/* Step Divider / Connector 2 */}
        <div className="flex items-center justify-center -my-1 text-[#98A2B3]">
          <div className="flex items-center gap-1.5 rounded-full bg-[#F1F3F5] px-2.5 py-0.5 text-[10px] font-mono font-medium text-[#667085]">
            <ArrowDown className="h-3 w-3 text-emerald-600" />
            <span>Published to database</span>
          </div>
        </div>

        {/* Step 3: Publish */}
        <motion.div
          whileHover={{ translateY: -2 }}
          className="group relative flex items-start gap-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 transition-all hover:border-emerald-400 hover:bg-emerald-50/80 hover:shadow-xs"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                03 / PUBLISH
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                Live in Bank
              </span>
            </div>
            <h4 className="mt-0.5 text-xs sm:text-sm font-bold text-[#081C2C]">
              Searchable Archive
            </h4>
            <p className="mt-0.5 text-[11px] text-[#667085] leading-relaxed">
              Instantly discoverable through smart search and course filters by all MPCians.
            </p>
          </div>
        </motion.div>
      </div>

      {/* Card Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-[#D9DEE5] pt-3 text-[11px] font-mono text-[#667085]">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Zero Ads • 100% Free
        </span>
        <span className="flex items-center gap-1 font-semibold text-[#081C2C]">
          <Clock className="h-3 w-3 text-[#2563EB]" />
          ~60s upload time
        </span>
      </div>
    </div>
  );
}
