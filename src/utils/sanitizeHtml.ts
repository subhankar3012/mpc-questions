/**
 * MPC Questions - Safe HTML Sanitizer
 * Strips all script execution, event handlers, and dangerous tags/protocols.
 * Allows only safe formatting elements: p, br, strong, b, em, i, u, h1-h4, ul, ol, li, a, blockquote, code.
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "span",
  "a",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel", "class"]),
  span: new Set(["class"]),
  p: new Set(["class"]),
  h1: new Set(["class"]),
  h2: new Set(["class"]),
  h3: new Set(["class"]),
  h4: new Set(["class"]),
  ul: new Set(["class"]),
  ol: new Set(["class"]),
  li: new Set(["class"]),
  blockquote: new Set(["class"]),
  code: new Set(["class"]),
};

/**
 * Validates URLs against safe HTTP/HTTPS protocols.
 * Strictly blocks javascript:, data:, vbscript:, and relative malicious vectors.
 */
export function isSafeUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("vbscript:") ||
    trimmed.startsWith("file:")
  ) {
    return false;
  }
  // Allow internal clean paths or safe external protocols
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:")
  );
}

/**
 * Sanitizes an untrusted HTML string using DOMParser in a sandboxed document.
 */
export function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml || typeof dirtyHtml !== "string") return "";

  // Parse into an inert DOM document
  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, "text/html");

  function cleanNode(node: Node) {
    // Process child nodes backwards to safely remove invalid nodes
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();

        // 1. Remove dangerous or disallowed tags
        if (!ALLOWED_TAGS.has(tag)) {
          // If it's a known dangerous tag (script, style, iframe, etc.), remove completely
          if (["script", "style", "iframe", "object", "embed", "form", "svg"].includes(tag)) {
            el.remove();
            continue;
          }
          // Otherwise, unwrap the contents (replace element with its text/children)
          while (el.firstChild) {
            node.insertBefore(el.firstChild, el);
          }
          el.remove();
          continue;
        }

        // 2. Sanitize attributes
        const allowedForTag = ALLOWED_ATTRS[tag] || new Set();
        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
          const attrName = attr.name.toLowerCase();

          // Block all inline event handlers (onclick, onload, onerror, etc.)
          if (attrName.startsWith("on")) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (!allowedForTag.has(attrName)) {
            el.removeAttribute(attr.name);
            continue;
          }

          // Special check for href attribute
          if (attrName === "href") {
            const val = attr.value;
            if (!isSafeUrl(val)) {
              el.removeAttribute("href");
            } else if (val.startsWith("http://") || val.startsWith("https://")) {
              el.setAttribute("target", "_blank");
              el.setAttribute("rel", "noopener noreferrer");
            }
          }
        }

        cleanNode(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  }

  cleanNode(doc.body);
  return doc.body.innerHTML;
}
