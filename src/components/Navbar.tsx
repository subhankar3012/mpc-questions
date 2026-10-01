import { AnimatePresence, motion } from "framer-motion";
import { BookMarked, BookOpen, FileUp, Home, Layers, Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/utils/cn";
import {
  AnimatedHeartSvg,
  GlowingHeart,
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
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Global Ctrl+K / Cmd+K listener routes straight to dedicated Search page
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate("/search");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigate]);

  const navLinks = [
    { label: "Home", path: "/", icon: Home },
    { label: "Question Bank", path: "/questions", icon: BookOpen },
    { label: "Courses", path: "/courses", icon: Layers },
    { label: "Docs", path: "/docs", icon: BookMarked },
    { label: "Upload", path: "/upload", icon: FileUp },
  ];

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 w-full transition-all duration-200 border-b border-[#D9DEE5]",
          isScrolled
            ? "bg-white/95 backdrop-blur-md shadow-xs"
            : "bg-[#F7F7F4]",
        )}
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[#081C2C] focus:shadow-md focus:ring-2 focus:ring-[#2563EB]"
        >
          Skip to content
        </a>

        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* LEFT: University Brand Identity & Home Button */}
          <div className="flex items-center gap-6">
            <Logo onClick={() => setMobileMenuOpen(false)} />
          </div>

          {/* CENTER & RIGHT: Clean University Navigation */}
          <div className="flex items-center gap-6 sm:gap-8">
            <nav
              className="hidden md:flex items-center gap-6"
              aria-label="Main Navigation"
            >
              {navLinks.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      "group relative py-1 text-[14px] font-semibold transition-colors",
                      isActive
                        ? "text-[#2563EB]"
                        : "text-[#111827] hover:text-[#2563EB]",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="nav-underline"
                          className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#2563EB] rounded-full"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2.5">
              {/* Dedicated search page button */}
              <button
                type="button"
                onClick={() => navigate("/search")}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#111827] hover:bg-[#E5E9EF] hover:text-[#2563EB] transition-colors"
                aria-label="Search question papers (Ctrl+K)"
                title="Search archive (Ctrl+K)"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Animated Heart — mobile only (next to search) */}
              <NavbarHeartLink />

              {/* Support Button — desktop/tablet with glowing outline and animated heart */}
              <NavbarSupportButton />

              {/* Mobile menu toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#D9DEE5] text-[#081C2C] hover:bg-[#E5E9EF] md:hidden transition-colors"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="border-b border-[#D9DEE5] bg-white px-5 py-5 md:hidden shadow-paper"
          >
            <nav className="flex flex-col space-y-2" aria-label="Mobile Navigation">
              <NavLink
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold transition-colors",
                    isActive
                      ? "bg-blue-50 text-[#2563EB]"
                      : "text-[#081C2C] hover:bg-[#F1F3F5]",
                  )
                }
              >
                <span className="flex items-center gap-3">
                  <Home className="h-4 w-4 text-[#667085]" />
                  <span>Home</span>
                </span>
                <span className="text-[#667085] text-xs font-mono">→</span>
              </NavLink>

              {navLinks
                .filter((item) => item.path !== "/")
                .map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold transition-colors",
                      isActive
                        ? "bg-blue-50 text-[#2563EB]"
                        : "text-[#081C2C] hover:bg-[#F1F3F5]",
                    )
                  }
                >
                  <span className="flex items-center gap-3">
                    <item.icon className="h-4 w-4 text-[#667085]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[#667085] text-xs font-mono">→</span>
                </NavLink>
              ))}

              <div className="my-2 border-t border-[#D9DEE5]" />

              <NavLink
                to="/donate"
                className="flex items-center justify-between rounded-xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-600 px-4 py-3 text-sm font-bold text-white shadow-md animate-glowing-outline transition-all"
              >
                <span className="flex items-center gap-3">
                  <AnimatedHeartSvg size={18} color="white" />
                  <span>Support the Archive ❤️</span>
                </span>
                <span className="text-white/80 text-xs font-mono">→</span>
              </NavLink>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
