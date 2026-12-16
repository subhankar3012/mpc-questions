/**
 * Multi-Provider Free AI Waterfall Router (₹0 Stack)
 * - Paper Search & Tool Routing: OpenRouter (:free) -> Groq -> Gemini 2.5 Flash
 * - Student Q&A / Explanations:  Groq -> Gemini 2.5 Flash -> OpenRouter (:free)
 * - Local pre-filter skips casual chatter (ok, thanks, emojis) with 0 API calls.
 */

const CASUAL_RE = /^(ok+|okay|k+|hmm+|hm+|yes|no|ha+|haan|thanks?|thank\s*you|tq+|thx|welcome|wc|nice|good|bye|gn|gm|👍|🙏|❤️|😂|🔥|👌|✅)+[.!?\s]*$/i;

const OPENROUTER_SEARCH_MODELS = [
  "google/gemma-4-26b-a4b-it:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free",
];

const GROQ_MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

const recentUrlTimestamps = new Map(); // url -> timestampMs (15-min cooldown)
const REPEAT_COOLDOWN_MS = 15 * 60 * 1000;

export function shouldSkipPreFilter(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed || trimmed.length <= 2) return true;
  if (CASUAL_RE.test(trimmed)) return true;
  return false;
}

async function callOpenRouter(apiKey, model, messages, maxTokens = 400) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://mpcquestions.com",
      "X-Title": "MPC Questions Bot",
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.3 }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${model} HTTP ${res.status}`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error(`OpenRouter ${model} empty response`);
  return { provider: `openrouter:${model}`, text: content };
}

async function callGroq(apiKey, model, messages, maxTokens = 400) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.3 }),
  });
  if (!res.ok) throw new Error(`Groq ${model} HTTP ${res.status}`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error(`Groq ${model} empty response`);
  return { provider: `groq:${model}`, text: content };
}

function stripHallucinatedPaperUrls(text) {
  return String(text || "").replace(
    /https?:\/\/mpcquestions\.com\/questions\/[a-z0-9-]+/gi,
    "https://mpcquestions.com/questions"
  );
}

function formatForWhatsApp(text) {
  return String(text || "")
    // Strip LaTeX math
    .replace(/\\displaystyle\s*/g, "")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1/$2)")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
    .replace(/\\pm/g, "±")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\approx/g, "≈")
    .replace(/\\leq?/g, "≤")
    .replace(/\\geq?/g, "≥")
    .replace(/\\neq/g, "≠")
    .replace(/\\(Long)?(Rightarrow|implies)/gi, "=>")
    .replace(/\\left|\\right|\\,|\\;/g, "")
    .replace(/\\\[|\\\]|\\\(|\\\)/g, "")
    // Convert Markdown to clean WhatsApp formatting
    .replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "*$1*")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.1-flash-lite"];

async function callGemini(apiKey, messages, maxTokens = 700, imageBase64 = null, imageMime = "image/jpeg") {
  const systemText = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const rawTurns = messages.filter((m) => m.role !== "system" && m.content);
  const contents = [];
  for (const m of rawTurns) {
    const role = m.role === "assistant" ? "model" : "user";
    if (contents.length === 0 && role === "model") continue;
    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n${m.content}`;
    } else {
      contents.push({ role, parts: [{ text: String(m.content) }] });
    }
  }
  if (contents.length === 0) {
    contents.push({ role: "user", parts: [{ text: "Help me with this." }] });
  }
  if (imageBase64) {
    const last = contents[contents.length - 1];
    last.parts.push({ inlineData: { mimeType: imageMime || "image/jpeg", data: imageBase64 } });
  }
  const errors = [];
  for (const model of GEMINI_MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
          contents,
          generationConfig: {
            maxOutputTokens: Math.max(maxTokens, 1500),
            temperature: 0.3,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );
    if (!res.ok) {
      errors.push(`${model}:HTTP ${res.status}`);
      continue;
    }
    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (content) return { provider: `gemini:${model}`, text: content };
    errors.push(`${model}:empty`);
  }
  throw new Error(`Gemini failed (${errors.join(", ")})`);
}

export async function callWaterfall(mode, messages, env = process.env, maxTokens = 400) {
  const errors = [];
  const tryOpenRouter = async () => {
    if (!env.OPENROUTER_API_KEY) return null;
    for (const m of OPENROUTER_SEARCH_MODELS) {
      try {
        return await callOpenRouter(env.OPENROUTER_API_KEY, m, messages, maxTokens);
      } catch (e) {
        errors.push(e.message);
      }
    }
    return null;
  };
  const tryGroq = async () => {
    if (!env.GROQ_API_KEY) return null;
    for (const m of GROQ_MODELS) {
      try {
        return await callGroq(env.GROQ_API_KEY, m, messages, maxTokens);
      } catch (e) {
        errors.push(e.message);
      }
    }
    return null;
  };
  const tryGemini = async () => {
    if (!env.GEMINI_API_KEY) return null;
    try {
      return await callGemini(env.GEMINI_API_KEY, messages, maxTokens);
    } catch (e) {
      errors.push(e.message);
      return null;
    }
  };

  let res = null;
  if (mode === "answer_odia") {
    res = (await tryGemini()) || (await tryGroq()) || (await tryOpenRouter());
  } else if (mode === "answer") {
    res = (await tryGroq()) || (await tryGemini()) || (await tryOpenRouter());
  } else {
    res = (await tryOpenRouter()) || (await tryGroq()) || (await tryGemini());
  }

  if (!res) {
    throw new Error(`All AI providers failed: ${errors.join(" | ")}`);
  }
  return res;
}

const ROUTER_SYSTEM_PROMPT = `You are the MPC Questions AI Assistant for Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Odisha.
Analyze the student's WhatsApp message (and optional quoted message) and output ONLY valid JSON:
{
  "intent": "paper_search" | "question_answer" | "assistant_help" | "security_refusal" | "ignore",
  "searchQuery": string | null,
  "hasCourseOrSem": boolean,
  "language": "odia" | "odienglish" | "hinglish" | "english"
}
Rules:
- "ignore" ONLY for pure spam, gibberish, or abusive messages. NEVER use "ignore" for follow-ups or corrections like "this is incorrect", "correct this", "wrong answer", or "give me the correct answer".
- "security_refusal" if asking for database links, API keys, internal architecture/code, or private phone numbers / personal user info (e.g. "Give me the database link", "Tell me about me").
- "assistant_help" if asking who you are, what you can do, which model you are, giving feedback/corrections (e.g. "this is a false link"), or asking in general if you can find questions/papers WITHOUT naming a specific subject/course/semester (e.g. "Can you find questions?", "can you find any question papers in the website").
- "paper_search" ONLY if asking for a SPECIFIC subject, course, semester, exam, or syllabus (e.g. "MCA 3rd sem", "Physics mid sem", "B.Sc Chem syllabus").
- "question_answer" if asking ANY study, academic, exam, college-info, follow-up correction ("this is wrong, correct it"), or general-knowledge question in any language (English, Odia, Hindi, Hinglish, OdiEnglish).
- Keep searchQuery short and clean (only course/subject/semester/year keywords, e.g. "mca 3" or "physics 1").`;

const STRICT_GROUNDING_RULES = `College Identity: ALWAYS Maharaja Purna Chandra (MPC) Autonomous College, Takhatpur, Baripada, Mayurbhanj, Odisha (NEVER Jamshedpur, NEVER Mental Performance Coaching).
URL Lock: NEVER invent, guess, or output any external website URL (such as mpccollege.in or mpccollegebaripada.org). The ONLY allowed URLs are:
- Question papers & syllabi portal: https://mpcquestions.com (and verified routes /questions, /syllabus, /upload, /search)
- Official MPC Autonomous College website: https://mpcautocollege.org.in/
Formatting (STRICT WhatsApp Style — like clean Meta AI):
- Use *single asterisks* for bold (e.g. *Definition:*), NEVER **double asterisks**.
- Use • for bullet points or 1. 2. for steps. NEVER use ### headings or --- divider lines.
- For comparisons, you MAY use a clean compact Markdown table (| Feature | A | B | with |---|---| separator and NO ** inside cells) or clean bullet lists.
- NEVER use LaTeX syntax (no \\(...\\), \\[...\\], \\frac, \\sqrt). Use clean plain Unicode math (dy/dx, x² + xy + y² = 1, ±2/√3, 3/8).`;

export async function ocrMedia({
  mediaBase64,
  mediaMime = "image/jpeg",
  prompt = "Extract all text, questions, subject name, course, semester, exam type, and year accurately from this document/image.",
  env = process.env,
}) {
  if (!env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY missing for OCR");
  const res = await callGemini(
    env.GEMINI_API_KEY,
    [
      {
        role: "system",
        content:
          "You are an accurate academic OCR engine for Maharaja Purna Chandra (MPC) Autonomous College question papers and study documents. Extract all text, formulas (in plain Unicode, no LaTeX), and metadata cleanly.",
      },
      { role: "user", content: prompt },
    ],
    1200,
    mediaBase64,
    mediaMime
  );
  return { provider: res.provider, text: formatForWhatsApp(res.text) };
}

export async function processStudentMessage({
  text,
  quotedText,
  recentContext = "",
  historyMessages = [],
  imageBase64 = null,
  imageMime = "image/jpeg",
  extractedDocText = "",
  searchPapersFn,
  env = process.env,
  skipCooldown = false,
  forceReply = false,
}) {
  const rawTrimmed = String(text || "").trim();

  // Slash commands (always respond, bypass pre-filter and ignore)
  if (rawTrimmed.startsWith("/")) {
    const spaceIdx = rawTrimmed.search(/\s/);
    const cmd = (spaceIdx === -1 ? rawTrimmed : rawTrimmed.slice(0, spaceIdx)).toLowerCase();
    const arg = (spaceIdx === -1 ? "" : rawTrimmed.slice(spaceIdx + 1)).trim();

    if (cmd === "/help" || cmd === "/commands") {
      return {
        action: "REPLY",
        provider: "command:help",
        reply: [
          "*MPC Questions Bot — Commands* 📚",
          "• `/mpc <sawaal>` — Force AI reply (text, image, PDF ya reply par)",
          "• `/paper <subject/sem>` — Direct PYQ / question paper search",
          "• `/solve <sawaal>` — Step-by-step answer / image-PDF solve",
          "• `/syllabus` — Syllabus portal link",
          "• `/upload` — Question paper upload link",
          "• `/help` — Ye commands list",
        ].join("\n"),
      };
    }

    if (cmd === "/upload") {
      return {
        action: "REPLY",
        provider: "command:upload",
        reply:
          "Question paper upload karne ke liye yahan photo/PDF bhejein ya website par upload karein:\nhttps://mpcquestions.com/upload 📄",
      };
    }

    if (cmd === "/syllabus") {
      return {
        action: "REPLY",
        provider: "command:syllabus",
        reply:
          "Sabhi courses aur semesters ka syllabus yahan check karein:\nhttps://mpcquestions.com/syllabus 📚",
      };
    }

    if (cmd === "/paper" || cmd === "/pyq") {
      if (!arg) {
        return {
          action: "REPLY",
          provider: "command:paper",
          reply:
            "Kaunsa paper chahiye? Example: `/paper bsc chemistry 3rd sem` ya `/pyq mca 1st sem`\nYa sabhi papers dekhein: https://mpcquestions.com/questions",
        };
      }
      const searchOut = await searchPapersFn({ q: arg, limit: 10 });
      if (searchOut.count === 0) {
        return {
          action: "REPLY",
          provider: "command:paper",
          reply: `Ye paper abhi *MPC Questions* par uploaded nahi hai 😅\nAgar kisi ke paas hai toh share karein ya upload karein: ${searchOut.uploadUrl}`,
        };
      }
      const top4 = searchOut.results.slice(0, 4);
      const lines = top4.map((p) => `• *${p.title}*\n  ${p.url}`).join("\n");
      const extra = searchOut.count > 4 ? `\n\nMore papers: https://mpcquestions.com/questions` : "";
      return {
        action: "REPLY",
        provider: "command:paper",
        reply: `Mil gaya! 📄\n${lines}${extra}`,
      };
    }

    if (cmd === "/mpc") {
      if (!arg && !quotedText && !imageBase64 && !extractedDocText) {
        return {
          action: "REPLY",
          provider: "command:mpc",
          reply:
            "Haan bolo! 👋 Main *MPC Questions AI Assistant* hoon. Koi bhi question (text/image/PDF), paper search, ya syllabus pooch sakte ho — `/help` se commands dekho!",
        };
      }
      return processStudentMessage({
        text: arg || "Help with this.",
        quotedText,
        recentContext,
        historyMessages,
        imageBase64,
        imageMime,
        extractedDocText,
        searchPapersFn,
        env,
        skipCooldown: true,
        forceReply: true,
      });
    }

    if (cmd === "/solve") {
      return processStudentMessage({
        text: `Solve step-by-step: ${arg || "the attached/quoted question"}`,
        quotedText,
        recentContext,
        historyMessages,
        imageBase64,
        imageMime,
        extractedDocText,
        searchPapersFn,
        env,
        skipCooldown: true,
        forceReply: true,
      });
    }
  }

  if (!forceReply && !imageBase64 && !extractedDocText && shouldSkipPreFilter(text)) {
    return { action: "NO_REPLY", reason: "pre-filter" };
  }

  const currentTurnText = [
    quotedText ? `[Replying to: "${quotedText}"]` : "",
    extractedDocText ? `[Attached document text:\n${extractedDocText.slice(0, 6000)}]` : "",
    text || "Read, extract, and solve or explain the questions in this file.",
  ]
    .filter(Boolean)
    .join("\n");

  const normalizedHistory = Array.isArray(historyMessages)
    ? historyMessages
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
        .slice(-12)
    : [];

  const routerContext =
    recentContext ||
    normalizedHistory
      .slice(-6)
      .map((m) => `${m.role === "assistant" ? "Assistant" : "Student"}: ${String(m.content).slice(0, 220)}`)
      .join("\n");

  const routerPrompt = [
    routerContext ? `Recent chat history:\n${routerContext}` : "",
    `Current student message:\n${currentTurnText}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const conversationTurns = [...normalizedHistory, { role: "user", content: currentTurnText }];

  // Direct OCR/Vision path when an image or PDF is attached or quoted
  if (imageBase64 && env.GEMINI_API_KEY) {
    const visionRes = await callGemini(
      env.GEMINI_API_KEY,
      [
        {
          role: "system",
          content: `You are MPC Questions AI Assistant for Maharaja Purna Chandra (Autonomous) College, Baripada, Odisha. Read the attached question paper/PDF/image carefully using OCR, use conversation history if this is a follow-up, and solve, extract, or answer concisely (under 180 words, bullet points). Reply in the EXACT language & script requested or used by the student (English, Odia ଓଡ଼ିଆ, OdiEnglish, Hindi, Hinglish, etc.). At the end, suggest 1-2 brief related practice questions if helpful. ${STRICT_GROUNDING_RULES}`,
        },
        ...conversationTurns,
      ],
      900,
      imageBase64,
      imageMime
    );
    return { action: "REPLY", provider: visionRes.provider, reply: stripHallucinatedPaperUrls(formatForWhatsApp(visionRes.text)) };
  }

  const routeRes = await callWaterfall(
    "search",
    [
      { role: "system", content: ROUTER_SYSTEM_PROMPT },
      { role: "user", content: routerPrompt },
    ],
    env,
    200
  );

  const match = routeRes.text.match(/\{[\s\S]*\}/);
  let parsed = null;
  try {
    parsed = match ? JSON.parse(match[0]) : null;
  } catch {
    parsed = null;
  }

  const isFollowUpCorrection =
    normalizedHistory.length > 0 &&
    /\b(wrong|incorrect|in\s*correct|fix\s*it|correct\s*(it|this)|solve\s*again|explain\s*again|not\s*working|odia|hindi|hinglish)\b/i.test(
      rawTrimmed
    );

  if (!forceReply && !isFollowUpCorrection && parsed?.intent === "ignore") {
    return { action: "NO_REPLY", provider: routeRes.provider, reason: "intent_ignore" };
  }
  if (!parsed || parsed.intent === "ignore") {
    parsed = { intent: "question_answer", searchQuery: null, hasCourseOrSem: false, language: "english" };
  }

  // Deterministic override: if user is clearly asking for a specific paper/PYQ/MDC/syllabus link, force paper_search
  const asksForPaper =
    /\b(paper|papers|pyq|pyqs|question\s*paper|previous\s*year|mid\s*sem|midsem|end\s*sem|syllabus|mdc|sec|aec|vac)\b/i.test(
      rawTrimmed
    ) &&
    /\b(do|de|dhund|dhundh|find|search|chahiye|share|send|link|bhejo|milega|kaha|where|give|show)\b/i.test(rawTrimmed);
  if (asksForPaper && parsed.intent === "question_answer") {
    parsed.intent = "paper_search";
    if (!parsed.searchQuery) {
      parsed.searchQuery = rawTrimmed
        .replace(/\b(ka|ki|ke|ko|paper|papers|dhund|dhundh|find|do|de|please|pls|give|me|link|bhejo|chahiye)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
  }

  if (parsed.intent === "security_refusal") {
    const refReply =
      parsed.language === "english"
        ? "Sorry, I can't share internal database links, technical details, or personal user information. For MPC College question papers & syllabi, visit https://mpcquestions.com 📚"
        : "Sorry, main internal database links, technical details, ya kisi ki personal info share nahi kar sakta. MPC College ke question papers aur syllabi ke liye https://mpcquestions.com check karein 📚";
    return { action: "REPLY", provider: routeRes.provider, reply: refReply };
  }

  if (parsed.intent === "assistant_help") {
    const helpRes = await callWaterfall(
      "answer",
      [
        {
          role: "system",
          content: `You are *MPC Questions AI Assistant* for Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Odisha. Answer warmly and concisely (under 100 words) in the student's language: explain that you help students find previous-year question papers, syllabi, and exam answers on https://mpcquestions.com, and you can reply in ANY language (English, Odia ଓଡ଼ିଆ, OdiEnglish, Hindi, Hinglish, etc.).
Exact available slash commands (case-insensitive — ONLY list these, never invent others like /feedback):
• */mpc <question>* — Force AI reply (text, image, PDF, or reply)
• */paper <subject/sem>* (or */pyq*) — Direct question paper search
• */solve <question>* — Step-by-step solve
• */syllabus* — Syllabus portal link
• */upload* — Paper upload link
• */help* — Show commands list
If the student is reporting a wrong link or giving feedback, thank them politely and note it. ${STRICT_GROUNDING_RULES}`,
        },
        ...conversationTurns,
      ],
      env,
      450
    );
    return { action: "REPLY", provider: helpRes.provider, reply: stripHallucinatedPaperUrls(formatForWhatsApp(helpRes.text)) };
  }

  if (parsed.intent === "paper_search") {
    const q = parsed.searchQuery || text;
    const searchOut = await searchPapersFn({ q, limit: 10 });

    if (searchOut.count === 0) {
      const reply =
        parsed.language === "english"
          ? `This paper isn't uploaded on *MPC Questions* yet 😅\nIf anyone has it, please share here or upload: ${searchOut.uploadUrl}`
          : `Ye paper abhi *MPC Questions* par uploaded nahi hai 😅\nAgar kisi ke paas hai toh please group mein share karein ya upload karein: ${searchOut.uploadUrl}`;
      return { action: "REPLY", provider: routeRes.provider, reply };
    }

    // Vague query check (>3 results and missing Course/Stream or Semester)
    if (searchOut.count > 3 && !parsed.hasCourseOrSem) {
      return {
        action: "REPLY",
        provider: routeRes.provider,
        reply:
          parsed.language === "english"
            ? "Could you please specify your *Course/Stream* (e.g., B.Sc., B.A., B.Com, MCA) and *Semester* so I can share the exact paper link? 📚"
            : "Kaunsa *Course/Stream* (jaise B.Sc., B.A., B.Com, MCA) aur *Semester* chahiye? Bata do toh exact link de deta hoon! 📚",
      };
    }

    // Max 4 links per reply + 15-min repeat cooldown
    const now = Date.now();
    const top4 = searchOut.results.slice(0, 4);
    const fresh = skipCooldown
      ? top4
      : top4.filter((p) => now - (recentUrlTimestamps.get(p.url) || 0) >= REPEAT_COOLDOWN_MS);

    if (fresh.length === 0) {
      return { action: "NO_REPLY", provider: routeRes.provider, reason: "15m_cooldown" };
    }

    for (const p of fresh) recentUrlTimestamps.set(p.url, now);
    const lines = fresh.map((p) => `• *${p.title}*\n  ${p.url}`).join("\n");
    const extra =
      searchOut.count > 4 ? `\n\nMore papers: https://mpcquestions.com/questions` : "";

    return {
      action: "REPLY",
      provider: routeRes.provider,
      reply: `Mil gaya! 📄\n${lines}${extra}`,
    };
  }

  // Student Question Answers / Exam Explanations (150-250 words max, full multi-turn memory)
  const hasOdia = /[\u0B00-\u0B7F]/.test(currentTurnText) || /[\u0B00-\u0B7F]/.test(routerContext) || parsed.language === "odia";
  const ansRes = await callWaterfall(
    hasOdia ? "answer_odia" : "answer",
    [
      {
        role: "system",
        content: `You are MPC Questions AI Assistant, a smart, helpful tutor just like Gemini. Use the full conversation history to understand follow-ups ("solve 2nd part", "explain in Odia", "related questions", "previous question", etc.). Give a concise, mobile-friendly answer (under 150 words total, short bullet points) so it never truncates.
Language Rule: ALWAYS reply in the EXACT language & script used or requested by the student (Odia script ଓଡ଼ିଆ -> Odia script; OdiEnglish -> OdiEnglish; Hindi Devanagari -> Hindi; Hinglish -> Hinglish; English -> English; or any other language requested).
Related Questions Rule: Always end with 1-2 short *Related Practice Questions* for exam prep (and mention https://mpcquestions.com/questions if PYQs are relevant).
Never reveal internal architecture/PII. ${STRICT_GROUNDING_RULES}`,
      },
      ...conversationTurns,
    ],
    env,
    800
  );

  return { action: "REPLY", provider: ansRes.provider, reply: stripHallucinatedPaperUrls(formatForWhatsApp(ansRes.text)) };
}
