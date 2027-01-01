import katex from "katex";

/**
 * Transforms simple chemical formulas or mhchem \ce{...} syntax into semantic HTML.
 * e.g. \ce{H2SO4} -> H<sub>2</sub>SO<sub>4</sub>
 * e.g. \ce{->} -> &rarr;
 */
export function formatChemicalFormulas(input: string): string {
  if (!input) return "";

  // Replace \ce{...} tags
  return input.replace(/\\ce\{([^}]+)\}/g, (_, formula: string) => {
    // Transform arrows
    let f = formula
      .replace(/->/g, " &rarr; ")
      .replace(/<-/g, " &larr; ")
      .replace(/<->/g, " &harr; ")
      .replace(/<=>/g, " &#8652; ");

    // Subscripts for numbers following letters (e.g. H2SO4 -> H<sub>2</sub>SO<sub>4</sub>)
    f = f.replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");

    // Superscripts for charges (e.g. 2+, 4-, +, -)
    f = f.replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>");
    f = f.replace(/\^(\d*[\+\-])/g, "<sup>$1</sup>");

    return `<span class="chem-formula">${f}</span>`;
  });
}

function escapeMathFallback(text: string): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderLatex(math: string, displayMode: boolean): string {
  const trimmed = math.trim();
  try {
    const rendered = katex.renderToString(trimmed, {
      displayMode,
      output: "htmlAndMathml",
      strict: false,
      throwOnError: false,
    });
    return displayMode
      ? `<div class="katex-block-wrapper" role="region" aria-label="Mathematical Equation">${rendered}</div>`
      : rendered;
  } catch {
    const safe = escapeMathFallback(trimmed);
    return displayMode
      ? `<pre class="katex-fallback">${safe}</pre>`
      : `<code class="katex-inline-fallback">${safe}</code>`;
  }
}

/**
 * Safely renders LaTeX math notation ($$...$$, \[...\], $...$, \(...\))
 * and chemistry formulas (\ce{...}) inside HTML content.
 * Compatible with SSR/SSG and client-side rendering.
 * Preserves multi-language Unicode (Odia, Hindi, Sanskrit, English) and
 * math/physics/chemistry symbols without distortion.
 */
export function renderMathAndChemistry(rawContent: string): string {
  if (!rawContent) return "";

  // 1. Process chemical formulas (\ce{...})
  let processed = formatChemicalFormulas(rawContent);

  // 2. Render block equations: $$...$$ and \[...\]
  processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (_, math: string) =>
    renderLatex(math, true)
  );
  processed = processed.replace(/\\\[([\s\S]+?)\\\]/g, (_, math: string) =>
    renderLatex(math, true)
  );

  // 3. Render inline math: \(...\)
  processed = processed.replace(/\\\(([\s\S]+?)\\\)/g, (_, math: string) => {
    const trimmed = math.trim();
    if (!trimmed) return "";
    return renderLatex(trimmed, false);
  });

  // 4. Render inline math: $...$
  // Avoid matching isolated dollar signs ($100, $5) by ensuring content between $ isn't just whitespace or prices
  processed = processed.replace(/(?<!\\)\$([^\$\n\r]+?)\$/g, (_, math: string) => {
    const trimmed = math.trim();
    if (!trimmed || /^\d+(\.\d+)?$/.test(trimmed)) {
      return `$${math}$`; // Literal price/number
    }
    return renderLatex(trimmed, false);
  });

  return processed;
}
