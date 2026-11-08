import { motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { cn } from "@/utils/cn";
import { ADMIN_BASE_PATH } from "@/config/routes";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import MaintenanceModePage from "@/pages/MaintenanceModePage";
import { ActiveNoticeModal } from "./ActiveNoticeModal";
import { CookieConsent } from "./CookieConsent";
import { FloatingShareButton } from "./FloatingShareButton";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

export function SiteLayout() {
  const { pathname } = useLocation();
  const { settings } = useSiteSettings();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Full-page institutional lockout when Maintenance Mode is active:
  // Public visitors cannot access any public content; they see the dedicated MaintenanceModePage.
  // The Admin Portal (on ADMIN_BASE_PATH) remains completely accessible to administrators.
  if (settings.maintenanceMode && !pathname.startsWith(ADMIN_BASE_PATH)) {
    return <MaintenanceModePage settings={settings} />;
  }

  const isViewer = /^\/questions\/[^/]+$/.test(pathname);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <Navbar />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      {!isViewer && <Footer />}
      <FloatingShareButton />
      <ActiveNoticeModal />
      <CookieConsent />
    </div>
  );
}

/** Subtle page enter transition */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  const hasNarrowConstraint =
    className && /\bmax-w-(?:xs|sm|md|lg|xl|2xl|3xl|4xl|5xl)\b/.test(className);

  return (
    <div
      className={cn(
        "mx-auto w-full px-3.5 sm:px-6 lg:px-8 xl:px-10",
        hasNarrowConstraint
          ? className
          : cn(
              "max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px]",
              (className || "").replace(/\bmax-w-7xl\b/g, "")
            )
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pb-4 pt-4 sm:pb-8 sm:pt-8">
      <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-ink">{title}</h1>
      {description && <p className="mt-1 sm:mt-1.5 max-w-2xl text-xs sm:text-sm text-muted leading-relaxed">{description}</p>}
      {children}
    </header>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 className="text-sm font-semibold tracking-tight text-ink">{title}</h2>
      {action}
    </div>
  );
}
