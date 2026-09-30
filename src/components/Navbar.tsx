import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, FileUp, Heart, Layers, Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/utils/cn";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-xs">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:shadow-md"
        >
          Skip to content
        </a>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Logo />
            {/* Desktop Navigation */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main Navigation">
              <NavLink
                to="/questions"
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    isActive ? "text-brand bg-brand-soft" : "text-ink-soft hover:text-ink hover:bg-black/5",
                  )
                }
              >
                Question Bank
              </NavLink>
              <NavLink
                to="/courses"
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    isActive ? "text-brand bg-brand-soft" : "text-ink-soft hover:text-ink hover:bg-black/5",
                  )
                }
              >
                Courses
              </NavLink>
              <NavLink
                to="/upload"
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    isActive ? "text-brand bg-brand-soft" : "text-ink-soft hover:text-ink hover:bg-black/5",
                  )
                }
              >
                Upload
              </NavLink>
            </nav>
          </div>

          {/* Right Action Area */}
          <div className="flex items-center gap-3">
            {/* Desktop Quick Search */}
            <div className="hidden lg:block w-56">
              <SearchBar placeholder="Search papers..." />
            </div>

            <Link
              to="/search"
              className="grid h-8 w-8 place-items-center rounded-md text-ink-soft hover:bg-black/5 hover:text-ink lg:hidden"
              aria-label="Search question papers"
            >
              <Search className="h-4 w-4" />
            </Link>

            {/* Subtle Support link on the far right as required by specification */}
            <NavLink
              to="/donate"
              className={({ isActive }) =>
                cn(
                  "hidden sm:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors border",
                  isActive
                    ? "border-brand text-brand bg-brand-soft"
                    : "border-line text-muted hover:text-ink hover:border-line-strong hover:bg-black/5",
                )
              }
            >
              Support
            </NavLink>

            {/* Mobile menu trigger */}
            <button
              onClick={() => setOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-md text-ink hover:bg-black/5 md:hidden"
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              className="absolute inset-0 bg-ink/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.2 }}
              className="absolute inset-y-0 right-0 flex w-[82%] max-w-xs flex-col bg-white p-5 shadow-lg border-l border-line"
            >
              <div className="flex items-center justify-between pb-4 border-b border-line">
                <Logo />
                <button
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-md hover:bg-black/5 text-ink-soft"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="my-4">
                <SearchBar onNavigate={() => setOpen(false)} suggestions={false} placeholder="Search papers..." />
              </div>

              {/* Exact Mobile Menu Links required by Prompt 5:
                  Question Bank
                  Courses
                  Upload Paper
                  About
                  Contact
                  ────────────
                  Support MPC Questions
              */}
              <nav className="flex flex-col gap-1 text-sm font-medium">
                <NavLink
                  to="/questions"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
                      isActive ? "bg-brand-soft text-brand font-semibold" : "text-ink hover:bg-black/5",
                    )
                  }
                >
                  <BookOpen className="h-4 w-4" />
                  Question Bank
                </NavLink>
                <NavLink
                  to="/courses"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
                      isActive ? "bg-brand-soft text-brand font-semibold" : "text-ink hover:bg-black/5",
                    )
                  }
                >
                  <Layers className="h-4 w-4" />
                  Courses
                </NavLink>
                <NavLink
                  to="/upload"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
                      isActive ? "bg-brand-soft text-brand font-semibold" : "text-ink hover:bg-black/5",
                    )
                  }
                >
                  <FileUp className="h-4 w-4" />
                  Upload Paper
                </NavLink>
                <NavLink
                  to="/about"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
                      isActive ? "bg-brand-soft text-brand font-semibold" : "text-ink hover:bg-black/5",
                    )
                  }
                >
                  About
                </NavLink>
                <NavLink
                  to="/contact"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
                      isActive ? "bg-brand-soft text-brand font-semibold" : "text-ink hover:bg-black/5",
                    )
                  }
                >
                  Contact
                </NavLink>

                <div className="my-2 border-t border-line" />

                <NavLink
                  to="/donate"
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-muted hover:text-ink hover:bg-black/5",
                      isActive && "text-brand font-semibold",
                    )
                  }
                >
                  Support MPC Questions
                </NavLink>
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
