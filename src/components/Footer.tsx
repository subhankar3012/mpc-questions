import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const links = [
  { to: "/questions", label: "Question Bank" },
  { to: "/courses", label: "Courses" },
  { to: "/upload", label: "Upload" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/donate", label: "Donate" },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          {/* LEFT: Brand & Tagline */}
          <div>
            <Logo showSubtext={false} />
            <p className="mt-2 text-xs font-medium text-ink-muted">
              Previous Year Questions, All in One Place.
            </p>
          </div>

          {/* RIGHT: Navigation Links */}
          <nav aria-label="Footer Navigation">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium">
              {links.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-ink-secondary hover:text-academic-blue transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Subtle Divider */}
        <div className="mt-8 border-t border-line/70 pt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-ink-muted">
          <p>© 2026 MPC Questions</p>
          <p className="flex items-center gap-2">
            <span>Made for students of MPC Autonomous College, Baripada.</span>
            <span className="text-ink-faint">•</span>
            <Link
              to="/admin"
              className="text-ink-muted hover:text-navy hover:underline transition-colors"
            >
              Admin Portal
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
