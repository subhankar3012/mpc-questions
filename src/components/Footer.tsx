import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HOME_CONTAINER_CLASS } from "@/components/Layout";
import { routes } from "@/config/routes";
import { SOCIAL_LINKS } from "@/config/social";
import { cn } from "@/utils/cn";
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
  { to: "/questions", label: "Question Bank" },
  { to: "/syllabus", label: "Course Syllabi" },
  { to: "/upload", label: "Upload Paper" },
  { to: "/syllabus/upload", label: "Submit Syllabus" },
];

const guidesToolsLinks = [
  { to: "/articles", label: "Articles" },
  { to: "/docs", label: "Handbook" },
  { to: "/cgpa-calculator", label: "CGPA & SGPA Calculator" },
  { to: "/donate", label: "Support the Archive" },
];

const legalLinks = [
  {to:"/editorial-policy",label:"Editorial policy"},
  {to:"/copyright",label:"Copyright and takedown"},
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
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
  const navigate = useNavigate();
  const activeSocials = SOCIAL_LINKS.filter((s) => Boolean(s.url?.trim()));

  // Secret 6-click (desktop) / 5-tap or 3s long-press (mobile) on "© 2026 MPC Questions" -> Admin
  const rapidClicksRef = useRef(0);
  const rapidTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileTapCountRef = useRef(0);
  const mobileTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openAdmin = () => {
    try {
      navigate(routes.admin.dashboard());
    } catch {
      window.location.href = routes.admin.dashboard();
    }
  };

  const handleCopyrightClick = (e: React.MouseEvent) => {
    e.preventDefault();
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
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      openAdmin();
    }, 3000);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    mobileTapCountRef.current += 1;
    if (mobileTapCountRef.current === 1) {
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      mobileTapTimerRef.current = setTimeout(() => {
        mobileTapCountRef.current = 0;
      }, 3000);
    }
    if (mobileTapCountRef.current >= 5) {
      mobileTapCountRef.current = 0;
      if (mobileTapTimerRef.current) clearTimeout(mobileTapTimerRef.current);
      openAdmin();
    }
  };

  const openCookiePreferences = () => {
    window.dispatchEvent(new CustomEvent("open-cookie-settings"));
  };

  return (
    <footer className="mt-10 sm:mt-16 border-t border-[#D9DEE5] bg-white">
      <div className={cn(HOME_CONTAINER_CLASS, "py-6 sm:py-12")}>
        {/* Main Footer Grid: Compact 2-column on mobile, 12-column on md+ */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-8 md:grid-cols-12 lg:gap-10">
          {/* Column 1: Brand & Identity (Full width mobile, Span 5 desktop) */}
          <div className="col-span-2 md:col-span-5 space-y-2.5 sm:space-y-3">
            <Logo showSubtext={false} />
            <p className="text-xs font-medium text-[#4B5563] leading-relaxed max-w-sm">
              Previous-year question papers and official syllabi for students of Maharaja Purna Chandra (Autonomous) College, Baripada. Independent student-run repository, not affiliated with official college administration.
            </p>
            {activeSocials.length > 0 && (
              <div className="pt-1 sm:pt-3 flex flex-wrap items-center gap-2 sm:gap-2.5" aria-label="Social Media Links">
                {activeSocials.map((s) => {
                  if (s.icon === "instagram") {
                    return (
                      <a
                        key={s.name}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={s.ariaLabel}
                        className="group inline-flex min-h-[40px] items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-line bg-surface hover:border-[#d6249f]/40 hover:bg-gradient-to-r hover:from-amber-500/5 hover:via-pink-500/5 hover:to-purple-500/5 shadow-2xs hover:shadow-xs transition-all duration-200"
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
                      className="grid min-h-[40px] min-w-[40px] md:min-h-[36px] md:min-w-[36px] place-items-center rounded-lg border border-line bg-surface text-ink-muted hover:border-[#081C2C] hover:text-[#081C2C] transition-colors focus:outline-none focus:ring-1 focus:ring-[#081C2C]"
                    >
                      <SocialIcon icon={s.icon} />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: Archive (1 col mobile, Span 2 desktop) */}
          <div className="col-span-1 md:col-span-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-2 md:mb-3">
              Archive
            </span>
            <ul className="space-y-0.5 md:space-y-2 text-xs">
              {archiveLinks.map((l) => (
                <li key={`${l.to}-${l.label}`}>
                  <Link
                    to={l.to}
                    className="inline-flex py-1.5 md:py-0 items-center text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Guides & Tools (1 col mobile, Span 3 desktop) */}
          <div className="col-span-1 md:col-span-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-2 md:mb-3">
              Guides &amp; Tools
            </span>
            <ul className="space-y-0.5 md:space-y-2 text-xs">
              {guidesToolsLinks.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="inline-flex py-1.5 md:py-0 items-center text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Information & Legal (Full width 2-col grid on mobile, Span 2 desktop) */}
          <div className="col-span-2 md:col-span-2 border-t border-line/60 pt-4 md:border-t-0 md:pt-0">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] block mb-2 md:mb-3">
              Information &amp; Legal
            </span>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 md:grid-cols-1 md:space-y-2 text-xs">
              {legalLinks.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="inline-flex py-1.5 md:py-0 items-center text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  className="inline-flex !min-h-0 py-1.5 md:py-0 items-center text-[#4B5563] hover:text-[#081C2C] hover:translate-x-0.5 transition-all text-left cursor-pointer"
                >
                  Cookie Settings
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-5 sm:mt-10 border-t border-line/70 pt-4 sm:pt-6 flex flex-col gap-1.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between text-[11px] sm:text-xs text-ink-muted">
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
