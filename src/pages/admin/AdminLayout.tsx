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
    document.title = "Admin — MPC Questions";
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-[#f8f7f4]">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo to="/admin" suffix="Admin" />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                resetDemoData();
                toast("Demo data reset", "info");
              }}
              className="flex h-8 items-center gap-1.5 rounded border border-line px-2.5 text-xs font-medium text-muted hover:bg-black/5 hover:text-ink transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" /> <span>Reset demo</span>
            </button>
            <Link
              to="/"
              className="flex h-8 items-center gap-1.5 rounded border border-line bg-white px-2.5 text-xs font-medium text-ink hover:bg-black/5 transition-colors"
            >
              <span>View site</span> <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Mobile tabs */}
        <nav className="overflow-x-auto border-t border-line md:hidden" aria-label="Admin Navigation">
          <ul className="flex min-w-max gap-1 px-3">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    cn(
                      "flex h-10 items-center gap-1.5 border-b-2 px-3 text-xs font-medium transition-colors",
                      isActive ? "border-brand text-brand font-semibold" : "border-transparent text-muted hover:text-ink",
                    )
                  }
                >
                  <l.icon className="h-3.5 w-3.5" aria-hidden />
                  {l.label}
                  {l.to === "/admin/uploads" && pending > 0 && (
                    <span className="rounded bg-brand px-1.5 text-[10px] font-bold text-white">{pending}</span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mx-auto flex max-w-6xl gap-8 px-4 sm:px-6">
        {/* Desktop Sidebar */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-52 shrink-0 py-6 md:block">
          <nav aria-label="Admin Navigation">
            <ul className="space-y-1">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      cn(
                        "flex h-9 items-center gap-2.5 rounded-md px-3 text-xs font-medium transition-colors",
                        isActive
                          ? "bg-white text-brand font-semibold border border-line shadow-2xs"
                          : "text-ink-soft hover:bg-black/5 hover:text-ink",
                      )
                    }
                  >
                    <l.icon className="h-4 w-4" aria-hidden />
                    <span className="flex-1">{l.label}</span>
                    {l.to === "/admin/uploads" && pending > 0 && (
                      <span className="rounded bg-brand px-1.5 py-0.2 text-[10px] font-bold text-white">
                        {pending}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <main id="main" className="min-w-0 flex-1 py-6 pb-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminHeading({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
