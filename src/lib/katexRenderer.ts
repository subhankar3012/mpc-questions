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

/**
 * Safely renders LaTeX math notation ($...$ and $$...$$) and chemistry formulas inside HTML content.
 * Compatible with SSR/SSG and client-side rendering.
 * Preserves multi-language Unicode (Odia, Hindi, Sanskrit, English) without distortion.
 */
export function renderMathAndChemistry(rawContent: string): string {
  if (!rawContent) return "";

  // 1. Process chemical formulas
  let processed = formatChemicalFormulas(rawContent);

  // 2. Render block equations: $$...$$
  processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (_, math: string) => {
    try {
      const rendered = katex.renderToString(math.trim(), {
        displayMode: true,
        output: "html",
        strict: false,
        throwOnError: false,
      });
      return `<div class="katex-block-wrapper" role="region" aria-label="Mathematical Equation">${rendered}</div>`;
    } catch {
      return `<pre class="katex-fallback">${math}</pre>`;
    }
  });

  // 3. Render inline math: $...$
  // Avoid matching isolated dollar signs ($100, $5) by ensuring content between $ isn't just whitespace or prices
  processed = processed.replace(/(?<!\\)\$([^\$\n\r]+?)\$/g, (_, math: string) => {
    const trimmed = math.trim();
    if (!trimmed || /^\d+(\.\d+)?$/.test(trimmed)) {
      return `$${math}$`; // Literal price/number
    }
    try {
      return katex.renderToString(trimmed, {
        displayMode: false,
        output: "html",
        strict: false,
        throwOnError: false,
      });
    } catch {
      return `<code class="katex-inline-fallback">${trimmed}</code>`;
    }
  });

  return processed;
}
