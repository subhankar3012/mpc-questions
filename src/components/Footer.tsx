import { useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SOCIAL_LINKS } from "@/config/social";
import { routes } from "@/config/routes";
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
  const navigate = useNavigate();

  // Desktop Shortcut State:
  // 1. Press Ctrl + Shift + A (arms secret trigger for 20 seconds)
  // 2. Click "© 2026 MPC Questions" exactly 4 times -> Navigates to Admin
  const desktopArmedRef = useRef(false);
  const desktopClicksRef = useRef(0);
  const armTimeoutRef = useRef<any>(null);

  // Mobile Shortcut State (No physical keyboard):
  // 1. Tap "© 2026 MPC Questions" 7 times within 3 seconds (Android Developer Mode style) OR
  // 2. Long-press (touch & hold) for 3.5 seconds
  const mobileTapCountRef = useRef(0);
  const mobileTapTimerRef = useRef<any>(null);
  const longPressTimerRef = useRef<any>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "a" || e.key === "A")) {
        desktopArmedRef.current = true;
        desktopClicksRef.current = 0;
        if (armTimeoutRef.current) clearTimeout(armTimeoutRef.current);
        armTimeoutRef.current = setTimeout(() => {
          desktopArmedRef.current = false;
          desktopClicksRef.current = 0;
        }, 20000);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (armTimeoutRef.current) clearTimeout(armTimeoutRef.current);
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const handleCopyrightClick = () => {
    // 1. Desktop Check: if armed by Ctrl + Shift + A
    if (desktopArmedRef.current) {
      desktopClicksRef.current += 1;
      if (desktopClicksRef.current >= 4) {
        desktopArmedRef.current = false;
        desktopClicksRef.current = 0;
        navigate(routes.admin.dashboard());
        return;
      }
    }

    // 2. Mobile / Touch Check: 7 rapid taps
    mobileTapCountRef.current += 1;
    if (mobileTapCountRef.current === 1) {
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      mobileTapTimerRef.current = setTimeout(() => {
        mobileTapCountRef.current = 0;
      }, 3000);
    }

    if (mobileTapCountRef.current >= 7) {
      mobileTapCountRef.current = 0;
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      navigate(routes.admin.dashboard());
    }
  };

  const handleTouchStart = () => {
    // Mobile long press: hold for 3.5 seconds
    longPressTimerRef.current = setTimeout(() => {
      navigate(routes.admin.dashboard());
    }, 3500);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
  };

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
          <p>
            <span
              onClick={handleCopyrightClick}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
              className="select-none cursor-default"
            >
              © 2026 MPC Questions
            </span>
          </p>
          <p className="flex items-center gap-2">
            <span>Made for students of MPC Autonomous College, Baripada.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
