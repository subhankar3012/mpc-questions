import { motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { cn } from "@/utils/cn";
import { AlertTriangle } from "lucide-react";
import { useSiteSettings } from "@/hooks/useSiteSettings";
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
  const isViewer = /^\/questions\/[^/]+$/.test(pathname);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      {settings.maintenanceMode && (
        <aside
          role="alert"
          aria-live="polite"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-amber-600 bg-amber-500 px-4 py-2 text-center text-xs font-semibold text-slate-950 shadow-xs"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-slate-950" />
          <span>{settings.maintenanceMessage}</span>
        </aside>
      )}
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
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function PageHeader({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pb-6 pt-6 sm:pb-8 sm:pt-8">
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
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
