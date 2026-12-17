import {
  AlertCircle,
  AlertTriangle,
  CheckSquare,
  ChevronRight,
  Hash,
  Info,
  Lightbulb,
  Square,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { CalloutType, DocBlock } from "@/services/docService";
import { sanitizeHtml } from "@/utils/sanitizeHtml";

interface DocBlockRendererProps {
  blocks: DocBlock[];
}

export function DocBlockRenderer({ blocks }: DocBlockRendererProps) {
  const navigate = useNavigate();

  if (!blocks || blocks.length === 0) {
    return <p className="text-sm text-[#667085] italic">No content in this document yet.</p>;
  }

  // Intercept internal links for seamless React Router SPA navigation
  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest("a");
    if (!target) return;

    const href = target.getAttribute("href");
    if (!href) return;

    // Handle internal hash anchor jump smoothly
    if (href.startsWith("#")) {
      e.preventDefault();
      const element = document.getElementById(href.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
      return;
    }

    // Handle internal path links with React Router navigate without full page reload
    if (
      href.startsWith("/") &&
      !href.startsWith("//") &&
      !target.getAttribute("target")
    ) {
      e.preventDefault();
      navigate(href);
    }
  };

  return (
    <div
      onClick={handleContainerClick}
      className="space-y-6 text-[#1F2937] leading-relaxed select-text"
    >
      {blocks.map((block, index) => (
        <RenderSingleBlock key={index} block={block} index={index} />
      ))}
    </div>
  );
}

function RenderSingleBlock({ block }: { block: DocBlock; index: number }) {
  switch (block.type) {
    case "heading": {
      const slugId =
        block.id ||
        block.text
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");

      if (block.level === 3) {
        return (
          <h3
            id={slugId}
            className="group relative scroll-mt-24 pt-4 text-base sm:text-lg font-bold text-[#081C2C] flex items-center gap-2"
          >
            <span>{block.text}</span>
            <a
              href={`#${slugId}`}
              className="opacity-0 group-hover:opacity-100 text-[#9CA3AF] hover:text-[#2563EB] transition-opacity p-0.5"
              aria-label={`Link to ${block.text}`}
            >
              <Hash className="h-4 w-4" />
            </a>
          </h3>
        );
      }

      return (
        <h2
          id={slugId}
          className="group relative scroll-mt-24 pt-6 pb-2 text-xl sm:text-2xl font-extrabold text-[#081C2C] border-b border-[#E5E7EB] flex items-center justify-between"
        >
          <span>{block.text}</span>
          <a
            href={`#${slugId}`}
            className="opacity-0 group-hover:opacity-100 text-[#9CA3AF] hover:text-[#2563EB] transition-opacity p-0.5"
            aria-label={`Link to ${block.text}`}
          >
            <Hash className="h-4.5 w-4.5" />
          </a>
        </h2>
      );
    }

    case "paragraph": {
      const sanitized = sanitizeHtml(block.text);
      return (
        <div
          className="text-sm sm:text-[15px] text-[#374151] leading-relaxed space-y-3 prose-notice [&_a]:text-[#2563EB] [&_a]:font-semibold [&_a]:underline hover:[&_a]:text-[#1D4ED8] hover:[&_a]:decoration-2 [&_code]:bg-[#F1F3F5] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono [&_code]:text-[#081C2C]"
          dangerouslySetInnerHTML={{ __html: sanitized }}
        />
      );
    }

    case "list": {
      const Tag = block.listType === "ordered" ? "ol" : "ul";
      return (
        <Tag
          className={`space-y-2 text-sm sm:text-[15px] text-[#374151] pl-6 [&_a]:text-[#2563EB] [&_a]:font-semibold [&_a]:underline hover:[&_a]:text-[#1D4ED8] [&_code]:bg-[#F1F3F5] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono ${
            block.listType === "ordered" ? "list-decimal" : "list-disc"
          }`}
        >
          {block.items.map((item, i) => (
            <li
              key={i}
              className="leading-relaxed"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(item) }}
            />
          ))}
        </Tag>
      );
    }

    case "checklist": {
      return (
        <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm sm:text-[15px] [&_a]:text-[#2563EB] [&_a]:font-semibold [&_a]:underline">
          {block.items.map((item, i) => (
            <div key={i} className="flex items-start gap-2.5">
              {item.checked ? (
                <CheckSquare className="h-4.5 w-4.5 text-[#2563EB] mt-0.5 shrink-0" />
              ) : (
                <Square className="h-4.5 w-4.5 text-[#9CA3AF] mt-0.5 shrink-0" />
              )}
              <span
                className={item.checked ? "text-[#1F2937]" : "text-[#6B7280]"}
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.text) }}
              />
            </div>
          ))}
        </div>
      );
    }

    case "quote": {
      return (
        <blockquote className="my-5 rounded-xl border-l-4 border-[#2563EB] bg-[#F7F7F4] p-4 sm:p-5 italic text-[#1F2937]">
          <p className="text-sm sm:text-base leading-relaxed">"{block.text}"</p>
          {block.author && (
            <footer className="mt-2 text-xs font-semibold not-italic text-[#6B7280]">
              ({block.author})
            </footer>
          )}
        </blockquote>
      );
    }

    case "callout": {
      return <CalloutBlock block={block} />;
    }

    case "image": {
      return (
        <figure className="my-6 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB]">
          <img
            src={block.url}
            alt={block.alt || block.caption || "Documentation Illustration"}
            width={800}
            height={460}
            className="w-full max-h-[460px] object-contain object-center bg-white"
            loading="lazy"
          />
          {block.caption && (
            <figcaption className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-center text-xs text-[#6B7280] italic">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case "divider": {
      return <hr className="my-8 border-t border-[#E5E7EB]" />;
    }

    case "table": {
      if (!block.headers || !block.rows) return null;
      return (
        <div className="my-5 overflow-x-auto rounded-xl border border-[#D9DEE5] bg-white">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            {block.caption && (
              <caption className="border-b border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-left font-mono text-[11px] font-semibold text-[#4B5563]">
                {block.caption}
              </caption>
            )}
            <thead>
              <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4]">
                {block.headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#081C2C]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#F7F7F4]/60 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2.5 text-[#1F2937] align-top">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case "related": {
      if (!block.items || block.items.length === 0) return null;
      return (
        <div className="mt-10 pt-6 border-t border-[#E5E7EB] space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
            Related Articles & Guides
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {block.items.map((rel, i) => (
              <Link
                key={i}
                to={rel.path}
                className="group flex flex-col justify-between p-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#2563EB] hover:bg-white transition-all shadow-xs"
              >
                <div>
                  <div className="text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors flex items-center justify-between">
                    <span>{rel.title}</span>
                    <ChevronRight className="h-4 w-4 text-[#9CA3AF] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  {rel.description && (
                    <p className="mt-1 text-xs text-[#6B7280] line-clamp-2">
                      {rel.description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}

function CalloutBlock({
  block,
}: {
  block: { type: "callout"; calloutType: CalloutType; title?: string; text: string };
}) {
  const configs = {
    info: {
      border: "border-blue-200 bg-blue-50/70 text-blue-900",
      icon: <Info className="h-4.5 w-4.5 text-blue-600 shrink-0 mt-0.5" />,
      titleColor: "text-blue-950 font-bold",
    },
    tip: {
      border: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
      icon: <Lightbulb className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />,
      titleColor: "text-emerald-950 font-bold",
    },
    warning: {
      border: "border-amber-200 bg-amber-50/70 text-amber-900",
      icon: <AlertTriangle className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />,
      titleColor: "text-amber-950 font-bold",
    },
    important: {
      border: "border-purple-200 bg-purple-50/70 text-purple-900",
      icon: <AlertCircle className="h-4.5 w-4.5 text-purple-600 shrink-0 mt-0.5" />,
      titleColor: "text-purple-950 font-bold",
    },
  };

  const c = configs[block.calloutType] || configs.info;

  return (
    <div
      className={`my-4 flex items-start gap-3 rounded-xl border p-4 text-xs sm:text-sm ${c.border} [&_a]:text-[#2563EB] [&_a]:font-semibold [&_a]:underline hover:[&_a]:text-[#1D4ED8]`}
    >
      {c.icon}
      <div className="flex-1 space-y-1">
        {block.title && (
          <div className={`text-xs uppercase tracking-wide ${c.titleColor}`}>
            {block.title}
          </div>
        )}
        <div
          className="leading-relaxed"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.text) }}
        />
      </div>
    </div>
  );
}
