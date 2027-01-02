import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, ChevronDown, ChevronRight, Clock3, LogOut, Menu, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Badge, Tabs } from "@/components/admin/AdminUI";
import { ADMIN_BASE_PATH } from "@/config/routes";
import { supabase } from "@/lib/supabase";
import { store } from "@/services/store";
import { destinations, resolveAdminPage, sections } from "./adminRouteRegistry";

type Panel = "drawer" | "account" | "search";
type Props = {
  email?: string;
  minutes: number;
  refreshing: boolean;
  onRefresh: () => void;
  onLogout: () => void;
  children: ReactNode;
};

export default function AdminNavigation({ email, minutes, refreshing, onRefresh, onLogout, children }: Props) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { section, item, title } = resolveAdminPage(pathname, search);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [term, setTerm] = useState("");
  const [pending, setPending] = useState<number | null>(null);
  const version = useSyncExternalStore(store.subscribe, store.version);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let current = true;
    setPending(null);
    async function loadCount() {
      try {
        const { count, error } = await supabase.from("question_papers")
          .select("id", { count: "exact", head: true }).eq("status", "pending");
        if (current && !error) setPending(count);
      } catch { /* Omit the badge if the source is unavailable. */ }
    }
    if (!refreshing) void loadCount();
    return () => { current = false; };
  }, [version, pathname, search, refreshing]);

  useEffect(() => {
    setPanel(null);
    window.scrollTo(0, 0);
  }, [pathname, search]);

  function open(next: Panel) {
    trigger.current = document.activeElement as HTMLElement;
    setTerm("");
    setPanel(next);
  }

  useEffect(() => {
    const node = dialog.current;
    if (!panel || !node) return;
    node.showModal();
    if (panel === "search") node.querySelector("input")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = previous;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [panel]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
          !document.querySelector('dialog[open], [role="dialog"]')) {
        event.preventDefault();
        open("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const menu = <nav aria-label="Admin navigation" className="workspace-links">
    {sections.map(group => (
      <Link key={group.label} to={group.pages[0].to} onClick={() => setPanel(null)}
        aria-current={group === section ? "page" : undefined}>
        <group.icon size={19} aria-hidden />
        {group.label}
        {group.label === "Inbox" && pending != null && pending > 0 &&
          <span className="font-mono" aria-label={pending + " pending uploads"}>{pending}</span>}
      </Link>
    ))}
  </nav>;

  const account = <>
    <Link to={ADMIN_BASE_PATH + "/settings?tab=security"} onClick={() => setPanel(null)}>
      <ShieldCheck size={17} />Security
    </Link>
    <Link to="/" target="_blank" rel="noopener noreferrer" onClick={() => setPanel(null)}>
      <ArrowUpRight size={17} />Student view
    </Link>
    <button type="button" onClick={() => { setPanel(null); onLogout(); }}>
      <LogOut size={17} />Logout
    </button>
  </>;
  const query = term.trim();
  const results = destinations.filter(({section, item}) =>
    (section.label + " " + item.label).toLowerCase().includes(query.toLowerCase()));
  const initials = email?.slice(0, 1).toUpperCase() || "A";

  return (
    <div className="workspace-grid">
      <aside className="workspace-rail">
        <div className="workspace-brand"><Logo to={ADMIN_BASE_PATH} suffix="Admin" /></div>
        {menu}
        <div className="workspace-health">Service health <Badge status="unknown">Not checked</Badge></div>
      </aside>
      <div className="workspace-body">
        <header className="workspace-header">
          <button type="button" className="workspace-trigger" aria-label="Open navigation menu"
            aria-expanded={panel === "drawer"} onClick={() => open("drawer")}><Menu size={21} /></button>
          <nav aria-label="Breadcrumb">
            <span>{section.label}<ChevronRight size={15} /></span>
            <strong>{title}</strong>
          </nav>
          <button className="workspace-search" type="button" onClick={() => open("search")} aria-label="Search admin and papers">
            <Search size={17} /><span>Search pages or papers</span><kbd>Ctrl K</kbd>
          </button>
          <span className="workspace-timer" data-low={minutes <= 5} title="Time until inactivity sign-out">
            <Clock3 size={16} /><span className="font-mono">{minutes <= 1 ? "<1" : minutes}m</span>
            <span>left</span>
          </span>
          <button type="button" className="workspace-refresh" aria-label="Refresh repository data"
            disabled={refreshing} onClick={onRefresh}>
            <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
          </button>
          <button type="button" className="workspace-profile" aria-label="Profile menu" aria-expanded={panel === "account"}
            onClick={() => open("account")}><span>{initials}</span><ChevronDown size={15} /></button>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10 py-4 sm:py-6 pb-20">
          {section.pages.length > 1 && (
            <Tabs label={section.label} items={section.pages} value={item.id}
              onChange={id => navigate(section.pages.find(page => page.id === id)!.to)} />
          )}
          {children}
        </main>
      </div>
      {panel && (
        <dialog ref={dialog} data-panel={panel} className="workspace-dialog" aria-labelledby="workspace-dialog-title"
          onCancel={() => setPanel(null)} onClick={event => {
            if (event.target === event.currentTarget) setPanel(null);
          }}>
          <div className="workspace-panel">
            <div className="workspace-panel-title">
              <strong id="workspace-dialog-title">{panel === "drawer" ? "MPC Questions" : panel === "account" ? "Your account" : "Search admin and papers"}</strong>
              <button type="button" aria-label="Close menu" onClick={() => setPanel(null)}><X size={20} /></button>
            </div>
            {panel === "drawer" && menu}
            {panel !== "search" ? (
              <div className="workspace-account">
                <div>{email || "Administrator"}</div>
                {panel === "drawer" && <button type="button" onClick={onRefresh} disabled={refreshing}>
                  <RefreshCw size={17} />Refresh repository data
                </button>}
                {account}
              </div>
            ) : (
              <form onSubmit={event => {
                event.preventDefault();
                if (!query) return;
                setPanel(null);
                navigate(ADMIN_BASE_PATH + "/papers?" + new URLSearchParams({ q: query }));
              }}>
                <input type="search" className="admin-input" value={term} autoComplete="off"
                  placeholder="Page, paper title or code" aria-label="Search term"
                  onChange={e => setTerm(e.target.value)} />
                {query && <button type="submit"><Search size={17} />Search papers for “{query}”</button>}
                {results.map(({section, item}) => <Link key={item.id} to={item.to} onClick={() => setPanel(null)}>
                  <item.icon size={17} />{item.label}<small>{section.label}</small>
                </Link>)}
              </form>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
