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
export function usePageMeta(title: string, description?: string, ogTitle?: string) {
  useEffect(() => {
    let full = "";
    if (!title || title.trim() === "") {
      full = "MPC Questions | Previous Year Papers | MPC Autonomous College";
    } else if (title.includes("|") || title.startsWith("MPC Questions:")) {
      full = title;
    } else {
      full = `${title} | ${SITE}`;
    }

    document.title = full;
    const ogFull = ogTitle || full;
    const desc =
      description ??
      "Find previous-year question papers from MPC Autonomous College, Baripada. Search by course, semester, subject, year, and exam type.";

    setMeta("name", "description", desc);
    setMeta("property", "og:site_name", SITE);
    setMeta("property", "og:title", ogFull);
    setMeta("property", "og:description", desc);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", ogFull);
    setMeta("name", "twitter:description", desc);

    const pathname = window.location.pathname || "/";
    const canonical = getCanonicalUrl(pathname);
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
