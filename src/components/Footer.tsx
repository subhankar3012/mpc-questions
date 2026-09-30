import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const links = [
  { to: "/questions", label: "Question Bank" },
  { to: "/courses", label: "Courses" },
  { to: "/upload", label: "Upload Paper" },
  { to: "/donate", label: "Support" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo />
            <p className="mt-1.5 text-xs text-muted">Previous Year Questions, All in One Place.</p>
          </div>
          <nav aria-label="Footer Navigation">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
              {links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-ink-soft hover:text-ink transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-6 flex flex-col gap-2 border-t border-line pt-4 text-xs text-muted sm:flex-row sm:justify-between">
          <p>© 2026 MPC Questions</p>
          <p>
            An open archive for students.{" "}
            <Link to="/admin" className="underline-offset-2 hover:text-ink hover:underline">
              Admin
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
