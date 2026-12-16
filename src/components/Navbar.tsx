import { motion } from "framer-motion";
import { BookOpen, FileUp, GraduationCap, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { HOME_CONTAINER_CLASS } from "@/components/Layout";
import { cn } from "@/utils/cn";
import {
  AnimatedHeartSvg,
  NavbarHeartLink,
  NavbarSupportButton,
} from "./GlowingHeart";
import { Logo } from "./Logo";

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Global Ctrl+K / Cmd+K listener routes to Question Bank search
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate("/questions");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigate]);

  const navLinks = [
    { label: "Question Bank", path: "/questions", icon: BookOpen },
    { label: "Syllabus", path: "/syllabus", icon: GraduationCap },
    { label: "Upload", path: "/upload", icon: FileUp },
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b border-[#D9DEE5] transition-colors duration-150",
        isScrolled ? "bg-white/95 backdrop-blur-md shadow-xs" : "bg-[#F7F7F4]"
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[var(--z-toast)] focus:rounded-md focus:bg-white focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[#081C2C] focus:shadow-md focus:ring-2 focus:ring-[#2563EB]"
      >
        Skip to content
      </a>

      <div className={cn(HOME_CONTAINER_CLASS, "flex h-[58px] sm:h-[68px] items-center justify-between")}>
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-6">
          <Logo onClick={() => setMobileMenuOpen(false)} />
        </div>

        {/* Center & Right: Clean University Navigation */}
        <div className="flex items-center gap-3 sm:gap-8">
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Main Navigation"
          >
            {navLinks.map((item) => {
              const active = pathname === item.path || (item.path !== "/" && pathname.startsWith(item.path + "/"));
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "relative px-3.5 py-2 rounded-[8px] text-sm font-medium transition-colors duration-150 cursor-pointer",
                    active
                      ? "text-[#081C2C] font-semibold"
                      : "text-[#4B5563] hover:text-[#081C2C] hover:bg-[#E5E9EF]/60"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="mpc-navbar-active-pill"
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-[8px] border border-[#D9DEE5] bg-white shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/questions")}
              className="grid h-10 w-10 place-items-center rounded-[8px] border border-transparent text-[#0F172A] hover:border-[#D9DEE5] hover:bg-white hover:text-[#2563EB] transition-colors cursor-pointer"
              aria-label="Search question papers (Ctrl+K)"
              title="Search archive (Ctrl+K)"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
            </button>

            {/* Original Glowing Heart (mobile) + Support Pill (desktop) */}
            <NavbarHeartLink />
            <NavbarSupportButton />

            {/* Unique Theme-Matched 3-Bar Menu Toggle (mobile) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={cn(
                "grid h-10 w-10 place-items-center rounded-[10px] border md:hidden transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer",
                mobileMenuOpen
                  ? "border-[#1D4ED8]/40 bg-[#EFF6FF] text-[#0F172A]"
                  : "border-[rgba(8,28,44,0.12)] bg-white text-[#0F172A] hover:border-[rgba(8,28,44,0.24)] hover:bg-[#F7F7F4]"
              )}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              <span className="flex w-[18px] flex-col items-end justify-center gap-[4px]" aria-hidden="true">
                <span
                  className={cn(
                    "h-[1.75px] rounded-full bg-[#0F172A] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    mobileMenuOpen ? "w-[18px] translate-y-[5.75px] rotate-45" : "w-[18px]"
                  )}
                />
                <span
                  className={cn(
                    "h-[1.75px] rounded-full bg-[#1D4ED8] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    mobileMenuOpen ? "w-0 opacity-0" : "w-[12px] opacity-100"
                  )}
                />
                <span
                  className={cn(
                    "h-[1.75px] rounded-full bg-[#0F172A] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    mobileMenuOpen ? "w-[18px] -translate-y-[5.75px] -rotate-45" : "w-[15px]"
                  )}
                />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-[rgba(8,28,44,0.08)] bg-white px-4 py-3 md:hidden max-h-[calc(100dvh-56px)] overflow-y-auto">
          <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center justify-between rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors duration-200 min-h-[44px]",
                    isActive
                      ? "bg-[#0F172A] text-white"
                      : "text-[#0F172A] hover:bg-[#F7F7F4]"
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </span>
              </NavLink>
            ))}

            <div className="my-1 border-t border-[rgba(8,28,44,0.08)]" />

            <NavLink
              to="/donate"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between rounded-xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-600 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md animate-glowing-outline transition-all min-h-[44px]"
            >
              <span className="flex items-center gap-2.5">
                <AnimatedHeartSvg size={16} color="white" />
                <span>Support the Archive</span>
              </span>
              <span className="text-white/80 text-xs font-mono">→</span>
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}
