import { useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SOCIAL_LINKS } from "@/config/social";
import { routes } from "@/config/routes";
import {
  IconGithub,
  IconInstagram,
  IconInstagramColor,
  IconLinkedin,
  IconX,
  IconYoutube,
} from "./SocialIcons";
import { Logo } from "./Logo";

const archiveLinks = [
  { to: "/", label: "Home" },
  { to: "/questions", label: "Question Bank" },
  { to: "/question-papers", label: "Question Papers Index" },
  { to: "/search", label: "Search Archive" },
  { to: "/years", label: "Examination Years" },
  { to: "/subjects", label: "Subjects & Topics" },
];

const academicLinks = [
  { to: "/colleges", label: "Colleges Directory" },
  { to: "/courses", label: "Courses & Syllabus" },
  { to: "/docs", label: "Documentation & Guides" },
  { to: "/upload", label: "Contribute Paper" },
  { to: "/about", label: "About Repository" },
  { to: "/contact", label: "Contact & Feedback" },
  { to: "/donate", label: "Support the Project" },
];

const legalLinks = [
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/terms", label: "Terms of Service" },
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

  const openCookiePreferences = () => {
    window.dispatchEvent(new CustomEvent("open-cookie-settings"));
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
    <footer className="mt-10 sm:mt-20 border-t border-line bg-surface">
      <div className="mx-auto w-full max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 py-8 sm:px-6 sm:py-12 lg:px-8 xl:px-10">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-12 lg:gap-10">
          {/* Column 1: Brand & Identity (Span 4) */}
          <div className="md:col-span-4 space-y-2.5 sm:space-y-3">
            <Logo showSubtext={false} />
            <p className="text-xs font-medium text-ink-muted leading-relaxed max-w-sm">
              Previous Year Questions, All in One Place. A digital, non-commercial academic repository built for students of MPC Autonomous College, Baripada.
            </p>
            {activeSocials.length > 0 && (
              <div className="pt-2 sm:pt-3 flex flex-wrap items-center gap-2 sm:gap-2.5" aria-label="Social Media Links">
                {activeSocials.map((s) => {
                  if (s.icon === "instagram") {
                    return (
                      <a
                        key={s.name}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={s.ariaLabel}
                        className="group inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-line bg-surface hover:border-[#d6249f]/40 hover:bg-gradient-to-r hover:from-amber-500/5 hover:via-pink-500/5 hover:to-purple-500/5 shadow-2xs hover:shadow-xs transition-all duration-200 min-h-[38px]"
                      >
                        <div className="shrink-0 rounded-[7px] overflow-hidden shadow-xs group-hover:scale-105 transition-transform duration-200">
                          <IconInstagramColor size={22} />
                        </div>
                        <div className="flex flex-col text-left">
                          <span className="text-xs font-bold text-ink group-hover:text-[#d6249f] transition-colors leading-tight">
                            @mpcquestions
                          </span>
                          <span className="text-[10px] font-medium text-ink-muted leading-tight">
                            Follow on Instagram
                          </span>
                        </div>
                      </a>
                    );
                  }
                  return (
                    <a
                      key={s.name}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.ariaLabel}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-ink-muted hover:border-[#081C2C] hover:text-[#081C2C] transition-colors focus:outline-none focus:ring-1 focus:ring-[#081C2C]"
                    >
                      <SocialIcon icon={s.icon} />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: Question Archive (Span 3) */}
          <div className="md:col-span-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-3">
              Question Archive
            </span>
            <ul className="space-y-2 text-xs">
              {archiveLinks.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all inline-block"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Academic & Community (Span 3) */}
          <div className="md:col-span-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-3">
              Academics & Support
            </span>
            <ul className="space-y-2 text-xs">
              {academicLinks.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all inline-block"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Legal & Policy (Span 2) */}
          <div className="md:col-span-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-3">
              Legal & Policy
            </span>
            <ul className="space-y-2 text-xs">
              {legalLinks.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all inline-block"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  className="text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all text-left cursor-pointer inline-block"
                >
                  Cookie Settings
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Subtle Bottom Bar */}
        <div className="mt-6 sm:mt-10 border-t border-line/70 pt-4 sm:pt-6 flex flex-col gap-2 sm:gap-3 sm:flex-row sm:items-center sm:justify-between text-[11px] sm:text-xs text-ink-muted">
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
              © {new Date().getFullYear()} MPC Questions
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
