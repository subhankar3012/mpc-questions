import { motion } from "framer-motion";
import {
  Camera,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Users,
  Clock,
  ArrowUp,
} from "lucide-react";

/**
 * Polished Student Contribution Ingestion Pipeline Visual
 * Editorial, clean, and airy visual explanation of what happens after uploading a paper.
 * Features:
 * - Subtle ambient depth & peeking document graphic
 * - Live status indicator
 * - Unboxed vertical steps connected by a subtle dotted track
 * - Accurate technical metadata (WebP, R2 Edge Storage, public archive)
 */
export function UploadWorkflowVisual() {
  return (
    <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
      {/* Ambient background glow for visual depth */}
      <div
        className="pointer-events-none absolute -top-8 -right-6 h-64 w-64 rounded-full bg-blue-400/10 blur-3xl -z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-6 -left-6 h-48 w-48 rounded-full bg-blue-300/10 blur-2xl -z-0"
        aria-hidden="true"
      />

      {/* Peeking Document Illustration */}
      <div
        className="pointer-events-none absolute -top-5 sm:-top-6 -right-2 sm:-right-3 hidden sm:flex w-24 sm:w-28 h-28 sm:h-32 flex-col justify-between rounded-2xl border border-[#D9DEE5]/80 bg-white p-3.5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] rotate-6 -z-0 transition-transform duration-300"
        aria-hidden="true"
      >
        <div className="space-y-1.5">
          <div className="h-1.5 w-10 sm:w-12 rounded-full bg-blue-200" />
          <div className="h-1.5 w-14 sm:w-16 rounded-full bg-blue-100" />
          <div className="h-1.5 w-8 sm:w-10 rounded-full bg-blue-100" />
        </div>
        <div className="self-end">
          <div className="grid h-6 w-6 sm:h-7 sm:w-7 place-items-center rounded-full bg-[#2563EB] text-white shadow-xs">
            <ArrowUp className="h-3 w-3 sm:h-3.5 sm:w-3.5 stroke-[2.5]" />
          </div>
        </div>
      </div>

      {/* Main Ingestion Pipeline Card */}
      <div className="relative z-10 w-full rounded-2xl sm:rounded-3xl border border-[#D9DEE5]/90 bg-white p-5 sm:p-7 shadow-[0_12px_35px_rgba(15,23,42,0.05)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono text-xs font-bold tracking-wider text-[#081C2C] uppercase">
              LIVE INGESTION PIPELINE
            </span>
          </div>
          <span className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F1F3F5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#667085] uppercase tracking-wider">
            R2 EDGE STORAGE
          </span>
        </div>

        {/* Vertical Pipeline Steps connected with dotted line */}
        <div className="relative space-y-6 sm:space-y-7 my-2">
          {/* Subtle dotted connector line running through the circular badges */}
          <div
            className="pointer-events-none absolute left-[13px] sm:left-[15px] top-4 bottom-5 w-px border-l-2 border-dotted border-[#CBD5E1]"
            aria-hidden="true"
          />

          {/* Step 01: Capture & Upload */}
          <motion.div
            whileHover={{ x: 2 }}
            transition={{ duration: 0.15 }}
            className="group relative flex items-start gap-3 sm:gap-3.5 rounded-xl p-1.5 -mx-1.5 transition-colors hover:bg-[#F8FAFC]"
          >
            {/* Number marker */}
            <div className="relative z-10 grid h-7 w-7 sm:h-8 sm:w-8 shrink-0 place-items-center rounded-full border border-blue-200 bg-blue-50 font-mono text-[11px] font-bold text-[#2563EB] shadow-2xs">
              01
            </div>

            {/* Icon box */}
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl border border-blue-100 bg-blue-50/80 text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
              <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-[#081C2C]">
                  Capture & Upload
                </h4>
                <span className="rounded bg-blue-50 border border-blue-100/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB]">
                  Photos (JPG / PNG)
                </span>
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#667085] leading-relaxed">
                Choose Course, Semester, Subject and upload up to 12 clear pages.
              </p>
            </div>
          </motion.div>

          {/* Step 02: Optimize & Convert */}
          <motion.div
            whileHover={{ x: 2 }}
            transition={{ duration: 0.15 }}
            className="group relative flex items-start gap-3 sm:gap-3.5 rounded-xl p-1.5 -mx-1.5 transition-colors hover:bg-[#F8FAFC]"
          >
            {/* Number marker */}
            <div className="relative z-10 grid h-7 w-7 sm:h-8 sm:w-8 shrink-0 place-items-center rounded-full border border-amber-200 bg-amber-50 font-mono text-[11px] font-bold text-amber-700 shadow-2xs">
              02
            </div>

            {/* Icon box */}
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl border border-amber-100 bg-amber-50/80 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-[#081C2C]">
                  Optimize & Convert
                </h4>
                <span className="rounded bg-amber-50 border border-amber-100/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
                  Auto WebP
                </span>
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#667085] leading-relaxed">
                Auto-rendered into lightweight WebP for fast browsing on all devices.
              </p>
            </div>
          </motion.div>

          {/* Step 03: Publish to Archive */}
          <motion.div
            whileHover={{ x: 2 }}
            transition={{ duration: 0.15 }}
            className="group relative flex items-start gap-3 sm:gap-3.5 rounded-xl p-1.5 -mx-1.5 transition-colors hover:bg-[#F8FAFC]"
          >
            {/* Number marker */}
            <div className="relative z-10 grid h-7 w-7 sm:h-8 sm:w-8 shrink-0 place-items-center rounded-full border border-emerald-200 bg-emerald-50 font-mono text-[11px] font-bold text-emerald-700 shadow-2xs">
              03
            </div>

            {/* Icon box */}
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl border border-emerald-100 bg-emerald-50/80 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-[#081C2C]">
                  Publish to Archive
                </h4>
                <span className="rounded bg-emerald-50 border border-emerald-100/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                  Live in Bank
                </span>
              </div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#667085] leading-relaxed">
                Instantly searchable through smart search and course filters by all MPCians.
              </p>
            </div>
          </motion.div>
        </div>

        {/* Card Footer */}
        <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between flex-wrap gap-2 text-xs font-mono text-[#667085]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Zero Paywalls</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Users className="h-3.5 w-3.5 text-emerald-600" />
            <span>100% Free</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#081C2C]">
            <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>~60s upload time</span>
          </span>
        </div>
      </div>
    </div>
  );
}
