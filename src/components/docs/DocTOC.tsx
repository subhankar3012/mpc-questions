import { useEffect, useState } from "react";
import { PanelRightClose } from "lucide-react";
import type { DocBlock } from "@/services/docService";

interface DocTOCProps {
  blocks: DocBlock[];
  onCollapse?: () => void;
}

interface TOCItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function DocTOC({ blocks, onCollapse }: DocTOCProps) {
  const [activeId, setActiveId] = useState<string>("");

  const headings: TOCItem[] = blocks
    .filter((b): b is Extract<DocBlock, { type: "heading" }> => b.type === "heading")
    .map((h) => ({
      id:
        h.id ||
        h.text
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
      text: h.text,
      level: h.level,
    }));

  useEffect(() => {
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-80px 0% -60% 0%" }
    );

    headings.forEach((h) => {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav className="flex flex-col h-full space-y-3" aria-label="Table of contents">
      <div className="flex items-center justify-between pb-1 shrink-0">
        <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#6B7280]">
          On This Page
        </h3>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            title="Collapse table of contents"
            aria-label="Collapse table of contents"
          >
            <PanelRightClose className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto docs-scrollbar pr-1 max-h-[calc(100vh-10rem)]">
        <ul className="space-y-1.5 text-xs">
          {headings.map((item) => {
            const isActive = activeId === item.id;
            return (
              <li
                key={item.id}
                className={`${item.level === 3 ? "pl-3 text-[11.5px]" : "font-medium"}`}
              >
                <a
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const target = document.getElementById(item.id);
                    if (target) {
                      target.scrollIntoView({ behavior: "smooth", block: "start" });
                      window.history.pushState(null, "", `#${item.id}`);
                      setActiveId(item.id);
                    }
                  }}
                  className={`block py-1 transition-colors leading-snug ${
                    isActive
                      ? "font-semibold text-[#2563EB]"
                      : "text-[#64748B] hover:text-[#081C2C]"
                  }`}
                >
                  {item.text}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
