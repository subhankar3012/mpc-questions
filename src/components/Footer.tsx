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
  // 1. Press Ctrl + Shift + A (arms secret trigger for 35 seconds)
  // 2. Click "© 2026 MPC Questions" 4 times -> Navigates to Admin
  const desktopArmedRef = useRef(false);
  const desktopClicksRef = useRef(0);
  const armTimeoutRef = useRef<any>(null);

  // Safety Fallback (6 rapid clicks in 3 seconds)
  const rapidClicksRef = useRef(0);
  const rapidTimerRef = useRef<any>(null);

  // Mobile Shortcut State (No physical keyboard):
  // 1. Tap "© 2026 MPC Questions" 5 times on touch release
  // 2. Long-press (touch & hold) for 3 seconds
  const mobileTapCountRef = useRef(0);
  const mobileTapTimerRef = useRef<any>(null);
  const longPressTimerRef = useRef<any>(null);

  const openAdmin = () => {
    try {
      navigate(routes.admin.dashboard());
    } catch {
      window.location.href = routes.admin.dashboard();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isA = e.key === "a" || e.key === "A" || e.code === "KeyA";
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && isA) {
        // Prevent browser native "Search tabs" menu on Windows/Chrome
        e.preventDefault();
        e.stopPropagation();
        desktopArmedRef.current = true;
        desktopClicksRef.current = 0;
        if (armTimeoutRef.current) clearTimeout(armTimeoutRef.current);
        armTimeoutRef.current = setTimeout(() => {
          desktopArmedRef.current = false;
          desktopClicksRef.current = 0;
        }, 35000);
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      if (armTimeoutRef.current) clearTimeout(armTimeoutRef.current);
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (rapidTimerRef.current) clearTimeout(rapidTimerRef.current);
    };
  }, []);

  const handleCopyrightClick = (e: React.MouseEvent) => {
    e.preventDefault();

    // 1. Desktop Check: if armed by Ctrl + Shift + A
    if (desktopArmedRef.current) {
      desktopClicksRef.current += 1;
      if (desktopClicksRef.current >= 4) {
        desktopArmedRef.current = false;
        desktopClicksRef.current = 0;
        openAdmin();
        return;
      }
    }

    // 2. Safety Fallback: 6 rapid clicks in 3 seconds
    rapidClicksRef.current += 1;
    if (rapidClicksRef.current === 1) {
      if (rapidTimerRef.current) clearTimeout(rapidTimerRef.current);
      rapidTimerRef.current = setTimeout(() => {
        rapidClicksRef.current = 0;
      }, 3000);
    }

    if (rapidClicksRef.current >= 6) {
      rapidClicksRef.current = 0;
      if (rapidTimerRef.current) clearTimeout(rapidTimerRef.current);
      openAdmin();
    }
  };

  const handleTouchStart = () => {
    // Mobile long press: hold for 3 seconds
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      openAdmin();
    }, 3000);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }

    // Direct touch tap counting on mobile
    mobileTapCountRef.current += 1;
    if (mobileTapCountRef.current === 1) {
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      mobileTapTimerRef.current = setTimeout(() => {
        mobileTapCountRef.current = 0;
      }, 3500);
    }

    if (mobileTapCountRef.current >= 5) {
      mobileTapCountRef.current = 0;
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      openAdmin();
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
              tabIndex={-1}
              style={{ touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}
              className="select-none cursor-default outline-none"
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
