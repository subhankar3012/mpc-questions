import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileStack,
  Home,
  Lock,
  Megaphone,
  Search,
  Terminal,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ADMIN_BASE_PATH, routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function NotFound() {
  usePageMeta(
    "404 — Page Not Found",
    "The requested page or question paper could not be found in the MPC Questions archive."
  );

  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <div className="min-h-[85vh] py-10 sm:py-16 px-4 sm:px-6 flex items-center justify-center bg-[#FBFBFA]">
      <div className="w-full max-w-4xl relative">
        {/* Architectural Framing Box with Technical Crosshair Corners */}
        <div className="relative rounded-3xl border border-[#D9DEE5] bg-white p-6 sm:p-12 lg:p-14 shadow-xs overflow-hidden">
          {/* Subtle Technical Blueprint Grid Background */}
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(#081C2C 1px, transparent 1px), linear-gradient(90deg, #081C2C 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Precision Crosshair Corner Accents */}
          <div className="absolute top-3 left-4 font-mono text-[11px] font-bold text-[#9CA3AF] select-none">
            + [SYS_404_VOID]
          </div>
          <div className="absolute top-3 right-4 font-mono text-[11px] font-bold text-[#9CA3AF] select-none">
            [NODE: ARCHIVE_V2] +
          </div>
          <div className="absolute bottom-3 left-4 font-mono text-[11px] font-bold text-[#9CA3AF] select-none">
            + [REF: 0x404_INDEX_MISS]
          </div>
          <div className="absolute bottom-3 right-4 font-mono text-[11px] font-bold text-[#9CA3AF] select-none">
            [STATUS: TERMINATED] +
          </div>

          <div className="relative z-10 space-y-8 pt-4 pb-2">
            {/* Top Telemetry Header Badge */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                <Terminal className="h-3.5 w-3.5" />
                <span>Error 404 • Deviation Detected</span>
              </div>
              <div className="font-mono text-xs text-[#6B7280]">
                Maharaja Purna Chandra Autonomous College
              </div>
            </div>

            {/* Giant Typographic 404 Display */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <div className="font-mono text-7xl sm:text-9xl font-black tracking-tighter text-[#081C2C] leading-none select-none">
                  4<span className="text-[#2563EB]">0</span>4
                </div>
                <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                  Page / Record Missing from Archive
                </h1>
                <p className="mt-2 text-sm sm:text-base text-[#4B5563] max-w-xl leading-relaxed">
                  The examination paper, semester syllabus, or page URL you are attempting to locate
                  does not exist, has been re-indexed, or was moved in our digital archives.
                </p>
              </div>

              {/* Technical Telemetry Readout Box */}
              <div className="w-full md:w-72 shrink-0 rounded-2xl border border-[#D9DEE5] bg-[#F8FAFC] p-3.5 font-mono text-[11px] space-y-1.5 shadow-2xs">
                <div className="text-[10px] uppercase font-bold text-[#6B7280] pb-1 border-b border-[#E2E8F0]">
                  System Telemetry
                </div>
                <div className="flex justify-between text-[#4B5563]">
                  <span>CODE:</span>
                  <span className="font-bold text-red-600">HTTP_404_NOT_FOUND</span>
                </div>
                <div className="flex justify-between text-[#4B5563]">
                  <span>PROTOCOL:</span>
                  <span className="text-[#081C2C]">HTTP/2 • SECURE</span>
                </div>
                <div className="text-[#4B5563] truncate">
                  <span>UNRESOLVED_PATH:</span>
                  <div className="text-[#2563EB] truncate font-bold" title={location.pathname}>
                    {location.pathname}
                  </div>
                </div>
                <div className="flex justify-between text-[#4B5563] pt-1 border-t border-[#E2E8F0]">
                  <span>INDEX_STATE:</span>
                  <span className="text-emerald-700 font-bold">11 PAPERS ONLINE</span>
                </div>
              </div>
            </div>

            {/* In-Page Instant Search Console */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-[#F9FAFB] p-4 sm:p-5">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#081C2C] mb-2 font-mono">
                Looking for a specific subject or question paper?
              </span>
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by subject name (e.g. DBMS, C Programming, Corporate Accounting)..."
                    className="w-full rounded-xl border border-[#D9DEE5] bg-white pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#081C2C] placeholder-[#9CA3AF] focus:border-[#2563EB] focus:outline-none shadow-2xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  <span>Search Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>

            {/* Fast Recovery Action Badges */}
            <div className="space-y-3 pt-2">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                Quick Recovery Routes:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-all shadow-2xs cursor-pointer group"
                >
                  <ArrowLeft className="h-4 w-4 text-[#6B7280] group-hover:text-[#2563EB] group-hover:-translate-x-0.5 transition-transform" />
                  <span>Go Back</span>
                </button>

                <Link
                  to="/"
                  className="flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-all shadow-2xs group"
                >
                  <Home className="h-4 w-4 text-[#6B7280] group-hover:text-[#2563EB]" />
                  <span>Repository Home</span>
                </Link>

                <Link
                  to="/questions"
                  className="flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-all shadow-2xs group"
                >
                  <FileStack className="h-4 w-4 text-[#6B7280] group-hover:text-[#2563EB]" />
                  <span>Question Bank</span>
                </Link>

                <Link
                  to="/notices"
                  className="flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white p-3 text-xs font-semibold text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] transition-all shadow-2xs group"
                >
                  <Megaphone className="h-4 w-4 text-[#6B7280] group-hover:text-[#2563EB]" />
                  <span>Exam Notices</span>
                </Link>
              </div>
            </div>

            {/* Bottom Footer Note with Discreet Admin Login link */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-[#E5E7EB] text-xs text-[#9CA3AF]">
              <div>
                If you believe this document should exist in the repository, you can{" "}
                <Link to="/contact" className="text-[#2563EB] font-semibold hover:underline">
                  contact our moderation team
                </Link>
                .
              </div>

              {/* Discreet Administrator Entry Gateway */}
              <Link
                to={ADMIN_BASE_PATH}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9CA3AF] hover:text-[#081C2C] transition-colors"
                title="Authorized Administrator Portal"
              >
                <Lock className="h-3 w-3" />
                <span>Admin Console</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
