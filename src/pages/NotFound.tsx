import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileStack,
  Home,
  Megaphone,
  Search,
  Terminal,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function NotFound() {
  usePageMeta(
    "404: Page Not Found",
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
    <div className="min-h-[80vh] py-10 sm:py-16 px-4 sm:px-6 flex items-center justify-center bg-[#FBFBFA]">
      <div className="w-full max-w-3xl relative">
        <div className="relative rounded-3xl border border-[#D9DEE5] bg-white p-6 sm:p-10 lg:p-12 shadow-paper overflow-hidden text-center sm:text-left">
          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              <span>Error 404</span>
            </div>

            <div>
              <div className="font-mono text-6xl sm:text-8xl font-black tracking-tighter text-[#081C2C] leading-none select-none">
                4<span className="text-[#2563EB]">0</span>4
              </div>
              <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C]">
                Page not found
              </h1>
              <p className="mt-2 text-base text-[#4B5563] max-w-lg leading-relaxed">
                We couldn&apos;t find the page you&apos;re looking for.
              </p>
            </div>

            {/* Rule 48 Primary Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/questions"
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-3 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <FileStack className="h-4 w-4" />
                <span>Browse Question Papers</span>
              </Link>

              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-3 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs"
              >
                <Home className="h-4 w-4 text-[#667085]" />
                <span>Go Home</span>
              </Link>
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

            {/* Bottom Footer Note */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-[#E5E7EB] text-xs text-[#9CA3AF]">
              <div>
                If you believe this document should exist in the repository, you can{" "}
                <Link to="/contact" className="text-[#2563EB] font-semibold hover:text-[#1D4ED8] transition-colors">
                  contact our moderation team
                </Link>
                .
              </div>

              <span className="font-mono text-[11px] text-[#9CA3AF]">
                MPC Questions Digital Archive
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
