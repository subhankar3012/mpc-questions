import { useEffect } from "react";
import { getCanonicalUrl } from "@/config/routes";

const SITE = "MPC Questions";

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Sets document title, meta description, canonical link, and Open Graph tags per page. */
export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    const full = title ? `${title} — ${SITE}` : `${SITE} — Previous Year Questions, All in One Place`;
    document.title = full;
    const desc = description ?? "Find, view and share previous-year question papers from your college.";
    setMeta("name", "description", desc);
    setMeta("property", "og:title", full);
    setMeta("property", "og:description", desc);

    const pathname = window.location.pathname || "/";
    const search = window.location.search || "";
    const canonical = getCanonicalUrl(`${pathname}${search}`);
    setMeta("property", "og:url", canonical);

    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.setAttribute("rel", "canonical");
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonical;
  }, [title, description]);
}
