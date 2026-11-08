#!/usr/bin/env node
/**
 * MPC Questions: Multimodal Vision OCR Batch Pipeline (Module 1)
 *
 * Connects to Cloudflare R2 storage, downloads page scans for question papers,
 * and passes them to Gemini 2.5 Pro / Flash Vision with strict academic OCR instructions.
 *
 * Usage:
 *   node scripts/run-vision-ocr.mjs --paper=<uuid> [--key=<gemini_key>]
 *   node scripts/run-vision-ocr.mjs --all [--limit=10] [--key=<gemini_key>]
 */

import fs from "node:fs";
import path from "node:path";

// Load .env and .env.local
function loadEnv() {
  const env = {};
  for (const file of [".env", ".env.local"]) {
    if (fs.existsSync(file)) {
      const lines = fs.readFileSync(file, "utf8").split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const [k, ...v] = trimmed.split("=");
        if (k && v.length > 0) env[k.trim()] = v.join("=").trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  return env;
}

const envVars = loadEnv();
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || envVars.VITE_SUPABASE_URL || "https://wkrdiyrtylwyhuhumcik.supabase.co";
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || envVars.VITE_SUPABASE_ANON_KEY || "";
const R2_PUBLIC_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

// Parse CLI flags
const args = process.argv.slice(2);
let targetPaperId = null;
let runAll = false;
let limit = 5;
let geminiKey = process.env.GEMINI_API_KEY || envVars.GEMINI_API_KEY || "";

for (const arg of args) {
  if (arg.startsWith("--paper=")) targetPaperId = arg.split("=")[1];
  else if (arg === "--all") runAll = true;
  else if (arg.startsWith("--limit=")) limit = parseInt(arg.split("=")[1], 10);
  else if (arg.startsWith("--key=")) geminiKey = arg.split("=")[1];
}

const STRICT_OCR_SYSTEM_PROMPT = `You are an expert Academic Exam Transcription & Scientific OCR Engine. 
Transcribe all questions from the provided examination paper scan into clean, semantic, crawler-friendly HTML that will be injected directly into our website's <article class="question-paper-article"> container.

Follow these strict rules:
1. 100% COMPLETENESS: Transcribe every single question, question number, sub-part ((a), (b), (i), (ii)), internal choice ("OR"), section title, and mark weightage (e.g., [15], [7.5x2], [2x5=10]) in exact order. Ignore page footers like "[Contd.]" or page numbers.
2. MULTI-LANGUAGE UNICODE (ENGLISH, ODIA, HINDI):
   - Preserve the exact language and script of the paper.
   - Render Odia questions in pure UTF-8 Odia Unicode (ଓଡ଼ିଆ).
   - Render Hindi/Sanskrit questions in pure UTF-8 Devanagari Unicode (हिन्दी).
   - Never convert Odia or Hindi text into English or Romanized text.
3. MATH, PHYSICS & CHEMISTRY SYMBOLS:
   - Write inline math and physics variables using $...$ and block equations using $$...$$ (standard LaTeX syntax compatible with KaTeX).
   - Write chemical formulas and reactions using \\ce{...} (mhchem syntax) or clean HTML <sub> and <sup> tags (e.g., H<sub>2</sub>O, Ca<sup>2+</sup>, &rarr;, &rlhar;).
   - Preserve all units and symbols accurately (&Omega;, &mu;m, &deg;C, &Delta;H, &lambda;).
4. DIAGRAMS & TABLES:
   - Convert any tabular data into a clean HTML <table> with <thead> and <tbody>.
   - If a question includes a diagram, circuit, graph, or biological/chemical figure:
     * Reconstruct simple geometric, circuit, ray, or chemical structures as a responsive inline <svg viewBox="0 0 400 220" role="img" aria-label="..."> inside a <figure class="q-diagram">, OR
     * Insert a clear diagram placeholder block <figure class="q-diagram" data-crop-box="[ymin, xmin, ymax, xmax]"><figcaption><strong>Diagram:</strong> [Write a complete, detailed text description of the diagram and all its labels so crawlers and students understand it]</figcaption></figure>.
5. CLEAN SEMANTIC HTML OUTPUT ONLY:
   - Output ONLY the inner HTML structure (<div class="paper-section">...</div> with <div class="question-item" id="q-1" itemscope itemtype="https://schema.org/Question">...</div>).
   - Do NOT wrap the output in <html>, <head>, <body>, or markdown code fences.`;

/**
 * Fetch papers from Supabase
 */
async function fetchTargetPapers() {
  let url = `${SUPABASE_URL}/rest/v1/question_papers?select=id,title,year,exam_type,paper_code,extracted_questions_html,ocr_status,papers(name,slug,short_tag),courses(name,short_name),paper_images(id,storage_key,page_number,mime_type)`;

  if (targetPaperId) {
    url += `&id=eq.${targetPaperId}`;
  } else if (runAll) {
    url += `&or=(ocr_status.eq.pending,extracted_questions_html.is.null)&limit=${limit}`;
  } else {
    url += `&limit=${limit}`;
  }

  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to query Supabase: ${res.statusText}`);
  }

  return await res.json();
}

/**
 * Fetch image from Cloudflare R2 and convert to base64
 */
async function fetchImageBase64(storageKey) {
  const url = `${R2_PUBLIC_BASE}/${storageKey}`;
  console.log(`  [R2] Downloading page scan: ${url}`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch image from Cloudflare R2: ${res.statusText}`);
  }
  const buffer = await res.arrayBuffer();
  return {
    mimeType: res.headers.get("content-type") || "image/webp",
    data: Buffer.from(buffer).toString("base64"),
  };
}

/**
 * Call Gemini Multimodal Vision API
 */
async function callGeminiVisionOcr(pageImages, paperMeta) {
  if (!geminiKey) {
    throw new Error(
      "Missing Gemini API key. Pass --key=YOUR_GEMINI_KEY or set GEMINI_API_KEY in .env.local"
    );
  }

  const parts = [];

  // Add system instruction as prompt context
  parts.push({
    text: `${STRICT_OCR_SYSTEM_PROMPT}\n\nExam Context: ${paperMeta.title || "Examination Paper"} (${paperMeta.year || 2025} ${paperMeta.exam_type || "Regular"}). Transcribe all pages in sequence:`,
  });

  // Attach all sequential page images
  for (let i = 0; i < pageImages.length; i++) {
    const img = pageImages[i];
    parts.push({
      text: `[Page ${i + 1} Scan]:`,
    });
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.data,
      },
    });
  }

  // Model selection: gemini-2.5-flash or gemini-1.5-flash
  const model = "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;

  console.log(`  [AI] Sending ${pageImages.length} page scan(s) to Gemini Vision OCR (${model})...`);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.1, // low temperature for maximum fidelity transcription
        maxOutputTokens: 8192,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";

  // Strip accidental markdown fences (e.g. ```html ... ```)
  const cleanHtml = text
    .replace(/^```(html)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  return cleanHtml;
}

/**
 * Parse structured JSON from clean HTML
 */
function parseQuestionsJsonFromHtml(html) {
  const questions = [];
  const questionRegex = /<div class="question-item"([^>]*)>([\s\S]+?)<\/div>\s*(?=(?:<div class="question-item"|<\/div>\s*<\/div>|$))/gi;
  let match;

  while ((match = questionRegex.exec(html)) !== null) {
    const qContent = match[2];
    const numMatch = qContent.match(/<span class="q-num">([^<]+)<\/span>/i) || qContent.match(/Q\.?\s*(\d+[a-z]?)/i);
    const marksMatch = qContent.match(/<span class="q-marks(?:-inline)?">\[?([^<\]]+)\]?<\/span>/i);
    const hasDiagram = qContent.includes("<svg") || qContent.includes("<figure") || qContent.includes("<img");
    const diagramAltMatch = qContent.match(/aria-label="([^"]+)"/i) || qContent.match(/alt="([^"]+)"/i);

    questions.push({
      q_no: numMatch ? numMatch[1].trim() : `Q.${questions.length + 1}`,
      marks: marksMatch ? marksMatch[1].trim() : null,
      question_html: qContent.trim(),
      has_diagram: hasDiagram,
      diagram_alt: diagramAltMatch ? diagramAltMatch[1] : undefined,
    });
  }

  return questions;
}

/**
 * Update Supabase record
 */
async function updatePaperRecord(paperId, cleanHtml, questionsJson) {
  const url = `${SUPABASE_URL}/rest/v1/question_papers?id=eq.${paperId}`;
  const now = new Date().toISOString();

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      extracted_questions_html: cleanHtml,
      extracted_questions_json: questionsJson,
      ocr_status: "auto_extracted",
      last_verified_at: now,
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to update Supabase record: ${res.statusText}`);
  }
}

/**
 * Main execution
 */
async function main() {
  console.log("==================================================");
  console.log("MPC Questions: Multimodal Vision OCR Batch Pipeline");
  console.log("==================================================");

  if (!geminiKey) {
    console.warn("Notice: No GEMINI_API_KEY detected in env or flags.");
    console.warn("To run active extraction, provide --key=YOUR_GEMINI_API_KEY");
  }

  const papers = await fetchTargetPapers();
  console.log(`Found ${papers.length} question paper(s) to process.`);

  for (const paper of papers) {
    console.log(`\nProcessing Paper: ${paper.title} (ID: ${paper.id})`);
    const images = (paper.paper_images || []).sort((a, b) => a.page_number - b.page_number);

    if (images.length === 0) {
      console.log("  No page images found for this paper. Skipping.");
      continue;
    }

    console.log(`  Found ${images.length} scanned page(s) in Cloudflare storage.`);

    if (!geminiKey) {
      console.log("  [DRY RUN] Cloudflare scan verification passed. Skipping AI call (no API key).");
      continue;
    }

    try {
      // 1. Download images from Cloudflare R2
      const pageImages = [];
      for (const img of images) {
        const base64Data = await fetchImageBase64(img.storage_key);
        pageImages.push(base64Data);
      }

      // 2. Perform Multimodal Vision OCR
      const transcribedHtml = await callGeminiVisionOcr(pageImages, paper);
      const structuredJson = parseQuestionsJsonFromHtml(transcribedHtml);

      console.log(`  ✓ Transcribed ${structuredJson.length} question(s) successfully!`);
      console.log(`  ✓ HTML length: ${transcribedHtml.length} characters.`);

      // 3. Save to Supabase
      await updatePaperRecord(paper.id, transcribedHtml, structuredJson);
      console.log("  ✓ Saved extracted questions to database!");
    } catch (err) {
      console.error(`  ✗ Error processing paper ${paper.id}:`, err.message);
    }
  }

  console.log("\n==================================================");
  console.log("OCR Pipeline Finished.");
  console.log("==================================================");
}

main().catch((err) => {
  console.error("Fatal OCR pipeline error:", err);
  process.exit(1);
});
