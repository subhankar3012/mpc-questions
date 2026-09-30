import { ExternalLink, FileStack, Inbox, LayoutDashboard, RotateCcw, Tags } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { useToast } from "@/components/Toast";
import { resetDemoData } from "@/services/api";
import { store } from "@/services/store";
import { cn } from "@/utils/cn";

const LINKS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/uploads", label: "Pending Uploads", icon: Inbox },
  { to: "/admin/questions", label: "Question Papers", icon: FileStack },
  { to: "/admin/categories", label: "Categories", icon: Tags },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const toast = useToast();
  useSyncExternalStore(store.subscribe, store.version);
  const pending = store.get().uploads.filter((u) => u.status === "pending").length;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    document.title = "Admin Portal — MPC Questions";
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-40 border-b border-line bg-surface shadow-xs">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo to="/admin" suffix="Admin" />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                toast("Demo database reset to defaults", "info");
              }}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-ink-muted hover:bg-surface-soft hover:text-navy transition-colors shadow-2xs"
            >
              <RotateCcw className="h-3.5 w-3.5" /> <span>Reset demo</span>
            </button>

            <Link
              to="/"
              className="flex h-8 items-center gap-1.5 rounded-lg bg-surface-soft px-3 text-xs font-semibold text-navy hover:bg-blue-50 hover:text-academic-blue transition-colors"
            >
              <span>Student View</span> <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Mobile tabs */}
        <nav className="overflow-x-auto border-t border-line md:hidden bg-surface" aria-label="Admin Navigation">
          <ul className="flex min-w-max gap-1 px-3">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    cn(
                      "flex h-10 items-center gap-1.5 border-b-2 px-3 text-xs font-semibold transition-colors",
                      isActive
                        ? "border-academic-blue text-academic-blue"
                        : "border-transparent text-ink-muted hover:text-navy",
                    )
                  }
                >
                  <l.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{l.label}</span>
                  {l.to === "/admin/uploads" && pending > 0 && (
                    <span className="rounded-full bg-academic-blue px-1.5 text-[10px] font-bold text-white">
                      {pending}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 sm:px-6 lg:px-8">
        {/* Desktop Sidebar */}
        <aside className="sticky top-[70px] hidden h-[calc(100vh-70px)] w-56 shrink-0 py-8 md:block">
          <nav aria-label="Admin Navigation">
            <ul className="space-y-1.5">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      cn(
                        "flex h-10 items-center gap-2.5 rounded-xl px-3.5 text-xs font-semibold transition-all",
                        isActive
                          ? "bg-surface text-academic-blue border border-line shadow-xs"
                          : "text-ink-secondary hover:bg-surface-soft hover:text-navy",
                      )
                    }
                  >
                    <l.icon className="h-4 w-4" aria-hidden="true" />
                    <span className="flex-1">{l.label}</span>
                    {l.to === "/admin/uploads" && pending > 0 && (
                      <span className="rounded-full bg-academic-blue px-2 py-0.5 text-[10px] font-bold text-white">
                        {pending}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <main id="main" className="min-w-0 flex-1 py-8 pb-20">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-navy">{title}</h1>
        {description && <p className="mt-1 text-xs text-ink-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
