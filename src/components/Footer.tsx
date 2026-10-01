import { Link } from "react-router-dom";
import { SOCIAL_LINKS } from "@/config/social";
import {
  IconGithub,
  IconInstagram,
  IconLinkedin,
  IconX,
  IconYoutube,
} from "./SocialIcons";
import { Logo } from "./Logo";

const links = [
  { to: "/questions", label: "Question Bank" },
  { to: "/courses", label: "Courses" },
  { to: "/upload", label: "Upload" },
  { to: "/docs", label: "Documentation" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/donate", label: "Donate" },
];

function SocialIcon({ icon }: { icon: string }) {
  switch (icon) {
    case "github":
      return <IconGithub size={15} />;
    case "instagram":
      return <IconInstagram size={15} />;
    case "linkedin":
      return <IconLinkedin size={15} />;
    case "youtube":
      return <IconYoutube size={15} />;
    case "twitter":
      return <IconX size={14} />;
    default:
      return null;
  }
}

export function Footer() {
  const activeSocials = SOCIAL_LINKS.filter((s) => Boolean(s.url?.trim()));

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

          {/* RIGHT: Navigation Links & Social Links */}
          <div className="flex flex-col items-start md:items-end gap-3">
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

            {activeSocials.length > 0 && (
              <div className="flex items-center gap-2 pt-1" aria-label="Social Media Links">
                {activeSocials.map((s) => (
                  <a
                    key={s.name}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.ariaLabel}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface text-ink-muted hover:border-academic-blue hover:text-academic-blue transition-colors focus:outline-none focus:ring-1 focus:ring-academic-blue"
                  >
                    <SocialIcon icon={s.icon} />
                  </a>
                ))}
              </div>
            )}
          </div>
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
