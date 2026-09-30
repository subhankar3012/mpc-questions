import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, FileUp, Heart, Layers, Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/utils/cn";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const { pathname } = useLocation();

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
    setSearchModalOpen(false);
  }, [pathname]);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const navLinks = [
    { label: "Question Bank", path: "/questions", icon: BookOpen },
    { label: "Courses", path: "/courses", icon: Layers },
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
          {/* LEFT: University Brand Identity */}
          <div className="flex items-center gap-6">
            <Logo />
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
              {/* Small search icon button */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#111827] hover:bg-[#E5E9EF] hover:text-[#2563EB] transition-colors"
                aria-label="Search question papers (Ctrl+K)"
                title="Search archive (Ctrl+K)"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Support Link */}
              <NavLink
                to="/donate"
                className={({ isActive }) =>
                  cn(
                    "hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors",
                    isActive
                      ? "text-[#2563EB] bg-blue-50"
                      : "text-[#667085] hover:text-[#081C2C] hover:bg-[#E5E9EF]",
                  )
                }
              >
                <Heart className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Support</span>
              </NavLink>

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

      {/* Quick Search Modal Overlay */}
      <AnimatePresence>
        {searchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 sm:pt-20">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchModalOpen(false)}
              className="absolute inset-0 bg-[#081C2C]/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -8 }}
              transition={{ duration: 0.16 }}
              className="relative w-full max-w-xl rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-paper-elevated"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#D9DEE5] mb-3">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#667085]">
                  Search University Archive
                </span>
                <button
                  type="button"
                  onClick={() => setSearchModalOpen(false)}
                  className="rounded p-1 text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <SearchBar
                autoFocus
                placeholder="Search subject, course acronym or year (e.g. DBMS, BCA, 2024)..."
                onNavigate={() => setSearchModalOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
              {navLinks.map((item) => (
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
                className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#667085] hover:bg-[#F1F3F5]"
              >
                <Heart className="h-4 w-4 text-[#2563EB]" />
                <span>Support the Archive</span>
              </NavLink>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
