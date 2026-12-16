import crypto from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pino from "pino";
import qrcode from "qrcode-terminal";
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { createClient } from "@supabase/supabase-js";
import { useSupabaseAuthState } from "./supabaseAuthState.js";
import { processStudentMessage } from "./aiRouter.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(rootDir, ".env") });
dotenv.config({ path: path.join(rootDir, ".env.local"), override: true });

const PORT = Number(process.env.PORT || process.env.WA_BRIDGE_PORT || 3847);
const HOST = process.env.RENDER ? "0.0.0.0" : "127.0.0.1";
const BRIDGE_AUTH_SECRET = (process.env.BRIDGE_SHARED_SECRET || process.env.BRIDGE_AUTH_SECRET || "").trim();
const SITE_BASE_URL = (process.env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
const AUTH_DIR = path.join(__dirname, "auth_info");
const MESSAGES_FILE = path.join(__dirname, "recent_messages.json");
const ALLOWED_GROUP_FILE = path.join(__dirname, "allowed_group.json");
const CONFIG_FILE = path.join(__dirname, "config.json");
const MEDIA_DIR = path.join(__dirname, "incoming_media");
const MAX_MESSAGES = 250;
const MIN_SEND_GAP_MS = 10_000;

function loadBridgeConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
      const testChatIds = new Set(
        [
          ...(Array.isArray(parsed?.testChatIds) ? parsed.testChatIds : []),
          ...(typeof parsed?.testChatId === "string" ? [parsed.testChatId] : []),
        ].map((j) => String(j).trim()).filter(Boolean)
      );
      return {
        adminJids: new Set(Array.isArray(parsed?.adminJids) ? parsed.adminJids.map((j) => String(j).trim()) : []),
        testChatId: typeof parsed?.testChatId === "string" ? parsed.testChatId.trim() : null,
        testChatIds,
        mediaBatchWindowMs: Number(parsed?.mediaBatchWindowMs || 45_000),
      };
    }
  } catch {
    // Ignore corrupt config
  }
  return { adminJids: new Set(), testChatId: null, testChatIds: new Set(), mediaBatchWindowMs: 45_000 };
}

const bridgeConfig = loadBridgeConfig();

const MAX_PENDING_SENDS = 6;
let pendingSendCount = 0;
let lastSendTimeMs = 0;
let sendQueueTail = Promise.resolve();

function enqueueSend(fn) {
  if (pendingSendCount >= MAX_PENDING_SENDS) {
    return Promise.reject(new Error("Outgoing queue full (max 6 pending replies)"));
  }
  pendingSendCount++;
  const run = sendQueueTail.then(async () => {
    const now = Date.now();
    const waitMs = Math.max(0, lastSendTimeMs + MIN_SEND_GAP_MS - now);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    try {
      const result = await fn();
      lastSendTimeMs = Date.now();
      return result;
    } finally {
      pendingSendCount = Math.max(0, pendingSendCount - 1);
    }
  });
  sendQueueTail = run.catch(() => {});
  return run;
}

function loadAllowedGroupId() {
  if (process.env.WA_ALLOWED_GROUP_ID) {
    return process.env.WA_ALLOWED_GROUP_ID.trim();
  }
  try {
    if (fs.existsSync(ALLOWED_GROUP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ALLOWED_GROUP_FILE, "utf8"));
      return typeof parsed?.groupId === "string" ? parsed.groupId.trim() : null;
    }
  } catch {
    // Ignore corrupt config
  }
  return null;
}

let allowedGroupId = loadAllowedGroupId();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

let sock = null;
let connectionState = "starting"; // starting | qr | connected | disconnected | logged_out
let latestQr = null;
let lastError = null;
const rawMessagesById = new Map();
const botSentIds = new Set();
const revokedIds = new Set();
const pendingMediaBatches = new Map(); // senderJid -> { timer, items: [] }
const readyMediaBatches = [];
let recentMessages = loadPersistedMessages();

function loadPersistedMessages() {
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MESSAGES_FILE, "utf8"));
      return Array.isArray(parsed) ? parsed.slice(-MAX_MESSAGES) : [];
    }
  } catch {
    // Ignore corrupt cache on startup
  }
  return [];
}

function redactPhoneNumbers(str) {
  return String(str || "").replace(/(?:\+?\d{1,3}[-\s]?)?\b[6-9]\d{9}\b/g, "[REDACTED_PHONE]");
}

function cleanupOldMedia(maxAgeMs = 30 * 60 * 1000) {
  try {
    if (!fs.existsSync(MEDIA_DIR)) return;
    const cutoff = Date.now() - maxAgeMs;
    for (const file of fs.readdirSync(MEDIA_DIR)) {
      if (file.endsWith(".json")) continue;
      const fp = path.join(MEDIA_DIR, file);
      const st = fs.statSync(fp);
      if (st.isFile() && st.mtimeMs < cutoff) {
        fs.unlinkSync(fp);
      }
    }
  } catch {
    // Non-fatal
  }
}

function persistMessages() {
  try {
    // Privacy lock: NEVER persist live group member messages to disk; only keep testChatIds history
    const safeList = recentMessages
      .filter((m) => bridgeConfig.testChatIds.has(m.chatId))
      .slice(-MAX_MESSAGES)
      .map((m) => ({ ...m, senderJid: m.isAdmin ? "admin" : "member" }));
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(safeList, null, 2));
  } catch {
    // Non-fatal
  }
}

function extractMessageText(msg) {
  const m = msg.message;
  if (!m) return "";
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ""
  ).trim();
}

function extractQuotedContext(msg) {
  const m = msg.message;
  if (!m) return null;
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.documentMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;

  const q = ctx.quotedMessage;
  const qText = (
    q.conversation ||
    q.extendedTextMessage?.text ||
    q.imageMessage?.caption ||
    q.documentMessage?.caption ||
    ""
  ).trim();

  return {
    id: ctx.stanzaId || null,
    participant: ctx.participant || null,
    text: qText,
  };
}

function handleRevoke(msg) {
  const proto = msg.message?.protocolMessage;
  // type 0 = REVOKE
  if (!proto || proto.type !== 0 || !proto.key?.id) return false;
  const targetId = proto.key.id;
  revokedIds.add(targetId);

  for (const m of recentMessages) {
    if (m.id === targetId) m.revoked = true;
  }
  persistMessages();

  for (const [senderJid, batch] of pendingMediaBatches.entries()) {
    batch.items = batch.items.filter((item) => item.id !== targetId);
    if (batch.items.length === 0) {
      clearTimeout(batch.timer);
      pendingMediaBatches.delete(senderJid);
    }
  }
  return true;
}

function enqueueMediaForBatch(senderJid, entry) {
  if (!entry.media || entry.media.downloadError) return;
  const existing = pendingMediaBatches.get(senderJid);
  if (existing) {
    clearTimeout(existing.timer);
    existing.items.push(entry);
  } else {
    pendingMediaBatches.set(senderJid, { items: [entry], timer: null });
  }
  const batch = pendingMediaBatches.get(senderJid);
  batch.timer = setTimeout(() => {
    pendingMediaBatches.delete(senderJid);
    const validItems = batch.items.filter((item) => !revokedIds.has(item.id));
    if (validItems.length > 0) {
      readyMediaBatches.push({
        senderJid,
        senderName: validItems[0].senderName,
        isAdmin: validItems[0].isAdmin,
        completedAt: new Date().toISOString(),
        pages: validItems,
      });
      if (readyMediaBatches.length > 50) readyMediaBatches.shift();
    }
  }, bridgeConfig.mediaBatchWindowMs);
}

async function recordMessage(msg) {
  const m = msg.message;
  if (!m) return;

  const id = msg.key?.id;
  const chatId = msg.key?.remoteJid || "";
  if (!id || !chatId || chatId === "status@broadcast") return;

  // Strict privacy guard: only record messages from the single allowed group or configured testChatIds
  const isAllowedChat =
    (allowedGroupId && chatId === allowedGroupId) ||
    bridgeConfig.testChatIds.has(chatId);
  if (!isAllowedChat) return;

  if (handleRevoke(msg)) return;
  if (rawMessagesById.has(id)) return;

  const text = extractMessageText(msg);
  const hasImage = Boolean(m.imageMessage);
  const hasDoc = Boolean(m.documentMessage);
  if (!text && !hasImage && !hasDoc) return;

  rawMessagesById.set(id, msg);
  if (rawMessagesById.size > MAX_MESSAGES) {
    const oldestKey = rawMessagesById.keys().next().value;
    rawMessagesById.delete(oldestKey);
  }

  let mediaInfo = null;
  if ((hasImage || hasDoc) && sock && !botSentIds.has(id)) {
    try {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const buffer = await downloadMediaMessage(
        msg,
        "buffer",
        {},
        { logger: pino({ level: "silent" }), reuploadRequest: sock.updateMediaMessage }
      );
      const mimeType = hasImage
        ? m.imageMessage.mimetype || "image/jpeg"
        : m.documentMessage.mimetype || "application/pdf";
      const origName = hasDoc ? m.documentMessage.fileName || "document.pdf" : "image.jpg";
      const safeExt = path.extname(origName).replace(/[^a-zA-Z0-9.]/g, "") || (hasImage ? ".jpg" : ".pdf");
      const savedName = `${id}${safeExt}`;
      const savedPath = path.join(MEDIA_DIR, savedName);
      fs.writeFileSync(savedPath, buffer);
      mediaInfo = {
        mediaType: hasImage ? "image" : "document",
        mimeType,
        originalFileName: origName,
        mediaPath: `whatsapp-bridge/incoming_media/${savedName}`,
      };
    } catch (err) {
      mediaInfo = { mediaType: hasImage ? "image" : "document", downloadError: err.message };
    }
  }

  const tsSec = Number(msg.messageTimestamp || Math.floor(Date.now() / 1000));
  const rawSenderJid = msg.key?.participant || msg.key?.remoteJid || "";
  const isAdmin = bridgeConfig.adminJids.has(rawSenderJid);
  const quotedCtx = extractQuotedContext(msg);
  if (quotedCtx) {
    quotedCtx.participant = null; // Privacy lock: never store/expose member JIDs
    if (quotedCtx.text) quotedCtx.text = redactPhoneNumbers(quotedCtx.text);
  }
  const entry = {
    id,
    chatId,
    senderJid: isAdmin ? "admin" : "member",
    senderName: msg.pushName || "Member",
    isAdmin,
    fromMe: Boolean(msg.key?.fromMe),
    text: redactPhoneNumbers(text),
    quoted: quotedCtx,
    media: mediaInfo,
    revoked: revokedIds.has(id),
    timestamp: new Date(tsSec * 1000).toISOString(),
  };

  cleanupOldMedia();

  if (mediaInfo) {
    enqueueMediaForBatch(rawSenderJid, entry);
  }

  // Self-chat AI test auto-responder (NEVER touches the live group unless AUTO_REPLY_GROUP=true)
  const isTestChat = bridgeConfig.testChatIds.has(chatId);
  const hasIncomingMedia = Boolean(mediaInfo?.mediaPath && !mediaInfo?.downloadError);
  if (
    isTestChat &&
    process.env.AUTO_REPLY_TEST_CHAT !== "false" &&
    (text || hasIncomingMedia) &&
    !botSentIds.has(id) &&
    sock
  ) {
    const historyMessages = recentMessages
      .filter((m) => m.chatId === chatId && m.id !== id && m.text)
      .slice(-12)
      .map((m) => ({
        role: botSentIds.has(m.id) || String(m.id || "").startsWith("3EB0") ? "assistant" : "user",
        content: m.text.slice(0, 600),
      }));

    let imageBase64 = null;
    let imageMime = "image/jpeg";
    let extractedDocText = "";
    let targetMedia = hasIncomingMedia ? mediaInfo : null;
    if (!targetMedia && entry.quoted?.id) {
      const qMsg = recentMessages.find((m) => m.id === entry.quoted.id);
      if (qMsg?.media?.mediaPath && !qMsg.media.downloadError) {
        targetMedia = qMsg.media;
      }
    }
    if (!targetMedia && /\b(image|photo|pic|picture|ss|screenshot|pdf|doc|docx|file|document)\b/i.test(text || "")) {
      const lastMed = [...recentMessages]
        .reverse()
        .find((m) => m.chatId === chatId && m.media?.mediaPath && !m.media.downloadError);
      if (lastMed) targetMedia = lastMed.media;
    }
    if (targetMedia?.mediaPath) {
      try {
        const absPath = path.join(MEDIA_DIR, path.basename(targetMedia.mediaPath));
        const ext = path.extname(absPath).toLowerCase();
        const mime = targetMedia.mimeType || "";
        if (fs.existsSync(absPath)) {
          if (targetMedia.mediaType === "image" || mime === "application/pdf" || ext === ".pdf") {
            imageBase64 = fs.readFileSync(absPath).toString("base64");
            imageMime = mime || (ext === ".pdf" ? "application/pdf" : "image/jpeg");
          } else if ([".txt", ".md", ".csv"].includes(ext) || mime.startsWith("text/")) {
            extractedDocText = fs.readFileSync(absPath, "utf8");
          } else if (ext === ".docx") {
            try {
              const xml =
                process.platform === "win32"
                  ? execFileSync(
                      "powershell",
                      [
                        "-NoProfile",
                        "-Command",
                        `Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead('${absPath.replace(/'/g, "''")}'); $e=$z.GetEntry('word/document.xml'); if($e){$sr=New-Object IO.StreamReader($e.Open()); $sr.ReadToEnd(); $sr.Close()}; $z.Dispose()`,
                      ],
                      { encoding: "utf8", timeout: 8000 }
                    )
                  : execFileSync("unzip", ["-p", absPath, "word/document.xml"], {
                      encoding: "utf8",
                      timeout: 8000,
                    });
              extractedDocText = xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            } catch (docxErr) {
              console.error("[TestChat AI] DOCX extract error:", docxErr.message);
            }
          }
        }
      } catch (e) {
        console.error("[TestChat AI] Media read error:", e.message);
      }
    }

    processStudentMessage({
      text,
      quotedText: entry.quoted?.text || "",
      historyMessages,
      imageBase64,
      imageMime,
      extractedDocText,
      searchPapersFn: searchPapersForAi,
      skipCooldown: true,
    })
      .then(async (aiOut) => {
        if (aiOut.action === "REPLY" && aiOut.reply) {
          const sent = await enqueueSend(() =>
            sock.sendMessage(chatId, { text: aiOut.reply }, { quoted: msg })
          );
          if (sent?.key?.id) botSentIds.add(sent.key.id);
        }
      })
      .catch((err) => console.error("[TestChat AI] Error:", err.message));
  }

  recentMessages.push(entry);
  if (recentMessages.length > MAX_MESSAGES) {
    recentMessages = recentMessages.slice(-MAX_MESSAGES);
  }
  persistMessages();
}

async function startWhatsApp() {
  connectionState = "connecting";
  lastError = null;

  const useSupaAuth =
    process.env.USE_SUPABASE_AUTH === "true" && supabase && process.env.SUPABASE_SERVICE_ROLE_KEY;
  const { state, saveCreds } = useSupaAuth
    ? await useSupabaseAuthState(supabase, process.env.WA_SESSION_ID || "mpc-main")
    : await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    syncFullHistory: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      connectionState = "qr";
      latestQr = qr;
      console.log("\n==========================================");
      console.log("Scan this QR code with WhatsApp -> Linked Devices:");
      console.log("==========================================\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      connectionState = "connected";
      latestQr = null;
      lastError = null;
      console.log(`[WA Bridge] Connected as ${sock.user?.name || sock.user?.id || "WhatsApp User"}`);
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      lastError = lastDisconnect?.error?.message || `Disconnected (code ${statusCode ?? "unknown"})`;

      if (shouldReconnect) {
        connectionState = "disconnected";
        console.log(`[WA Bridge] Connection closed (${lastError}). Reconnecting in 3s...`);
        setTimeout(() => {
          startWhatsApp().catch((err) => {
            lastError = err.message;
            console.error("[WA Bridge] Reconnect failed:", err);
          });
        }, 3000);
      } else {
        connectionState = "logged_out";
        console.log("[WA Bridge] Logged out. Delete whatsapp-bridge/auth_info and restart to scan QR again.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify" && type !== "append") return;
    for (const msg of messages) {
      await recordMessage(msg);
    }
  });
}

async function searchPapersForAi({ q = "", year, semester, limit = 10 }) {
  const results = await searchApprovedPapers({ q, year, semester, limit });
  return {
    count: results.length,
    uploadUrl: `${SITE_BASE_URL}/upload`,
    questionsUrl: `${SITE_BASE_URL}/questions`,
    results,
  };
}

async function searchApprovedPapers({ q = "", year, semester, limit = 10 }) {
  if (!supabase) {
    throw new Error("Supabase env vars (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) not configured.");
  }

  const { data, error } = await supabase.rpc("rpc_search_question_posts", {
    search_query: q || null,
    exam_year: year ? Number(year) : null,
    semester: semester ? Number(semester) : null,
    page: 1,
    page_size: Math.min(Number(limit || 10), 25),
  });

  if (error) throw new Error(error.message);

  return (Array.isArray(data) ? data : []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    subject: row.subject_name || null,
    paperCode: row.paper_code || null,
    course: row.course_short_name || row.course_name || null,
    semester: row.semester,
    year: row.exam_year,
    examType: row.exam_type,
    url: `${SITE_BASE_URL}/questions/${row.slug}`,
  }));
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function isBridgeAuthorized(req) {
  if (!BRIDGE_AUTH_SECRET) return false; // Fail-closed when shared secret is absent
  const auth = String(req.headers.authorization || "");
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const headerSecret = String(req.headers["x-bridge-secret"] || "").trim();
  const candidate = bearer || headerSecret;
  if (!candidate || candidate.length !== BRIDGE_AUTH_SECRET.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(BRIDGE_AUTH_SECRET));
}

function resolveMediaFileSafe(imagePath) {
  const mediaRoot = path.resolve(MEDIA_DIR);
  const resolved = path.resolve(mediaRoot, String(imagePath || ""));
  const rel = path.relative(mediaRoot, resolved);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    return null;
  }
  return resolved;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        connectionState,
        lockedToSingleGroup: Boolean(allowedGroupId),
        pendingSendCount,
        uptimeSec: Math.floor(process.uptime()),
      });
    }

    if (!isBridgeAuthorized(req)) {
      return sendJson(res, 401, { error: "Unauthorized: valid Bearer token or X-Bridge-Secret required." });
    }

    if (req.method === "GET" && url.pathname === "/status") {
      return sendJson(res, 200, {
        connectionState,
        user: sock?.user || null,
        hasQr: Boolean(latestQr),
        lastError,
        allowedGroupId: allowedGroupId || null,
        lockedToSingleGroup: Boolean(allowedGroupId),
        bufferedMessages: recentMessages.length,
        supabaseConfigured: Boolean(supabase),
        siteBaseUrl: SITE_BASE_URL,
      });
    }

    if (req.method === "GET" && url.pathname === "/groups") {
      if (connectionState !== "connected" || !sock) {
        return sendJson(res, 503, { error: "WhatsApp is not connected yet", connectionState });
      }
      const groupsObj = await sock.groupFetchAllParticipating();
      const allGroups = Object.values(groupsObj).map((g) => ({
        id: g.id,
        subject: g.subject,
        participantsCount: g.participants?.length || 0,
      }));
      const groups = allowedGroupId
        ? allGroups.filter((g) => g.id === allowedGroupId)
        : allGroups;
      return sendJson(res, 200, { lockedToSingleGroup: Boolean(allowedGroupId), groups });
    }

    if (req.method === "POST" && url.pathname === "/lock-group") {
      if (allowedGroupId) {
        return sendJson(res, 409, {
          error: "Bridge is already locked to a single group. Edit whatsapp-bridge/allowed_group.json manually to change it.",
          allowedGroupId,
        });
      }
      const { groupId } = await readJsonBody(req);
      if (!groupId || !String(groupId).endsWith("@g.us")) {
        return sendJson(res, 400, { error: "A valid WhatsApp groupId ending in @g.us is required." });
      }
      allowedGroupId = String(groupId).trim();
      fs.writeFileSync(ALLOWED_GROUP_FILE, JSON.stringify({ groupId: allowedGroupId }, null, 2));
      recentMessages = recentMessages.filter((m) => m.chatId === allowedGroupId);
      persistMessages();
      return sendJson(res, 200, { ok: true, allowedGroupId });
    }

    if (req.method === "GET" && url.pathname === "/messages") {
      if (!allowedGroupId) {
        return sendJson(res, 403, {
          error: "Bridge is not locked to a group yet. Lock it to your MPC Questions group first.",
          messages: [],
        });
      }
      const chatIdParam = url.searchParams.get("chatId");
      const targetChat = bridgeConfig.testChatIds.has(chatIdParam) ? chatIdParam : allowedGroupId;
      const limit = Math.min(Number(url.searchParams.get("limit") || 30), MAX_MESSAGES);
      const filtered = recentMessages.filter((m) => m.chatId === targetChat);
      return sendJson(res, 200, { chatId: targetChat, messages: filtered.slice(-limit) });
    }

    if (req.method === "GET" && url.pathname === "/media-batches") {
      return sendJson(res, 200, {
        batchWindowMs: bridgeConfig.mediaBatchWindowMs,
        pendingCount: pendingMediaBatches.size,
        readyBatches: readyMediaBatches,
      });
    }

    if (req.method === "POST" && url.pathname === "/send") {
      if (connectionState !== "connected" || !sock) {
        return sendJson(res, 503, { error: "WhatsApp is not connected yet", connectionState });
      }
      if (!allowedGroupId) {
        return sendJson(res, 403, {
          error: "Bridge is not locked to a group yet. Lock it to your MPC Questions group first.",
        });
      }
      const { chatId, text, replyToMessageId, imagePath } = await readJsonBody(req);
      const targetChatId = chatId || allowedGroupId;
      const isAllowedTarget =
        targetChatId === allowedGroupId ||
        bridgeConfig.testChatIds.has(targetChatId);
      if (!isAllowedTarget) {
        return sendJson(res, 403, {
          error: "Access denied: bridge is locked to allowedGroupId (and testChatId if configured).",
        });
      }
      if (!text && !imagePath) {
        return sendJson(res, 400, { error: "text or imagePath is required" });
      }
      const options = {};
      if (replyToMessageId && rawMessagesById.has(replyToMessageId)) {
        options.quoted = rawMessagesById.get(replyToMessageId);
      }
      let messageContent;
      if (imagePath) {
        const resolvedImage = resolveMediaFileSafe(imagePath);
        if (!resolvedImage) {
          return sendJson(res, 403, { error: "Access denied: imagePath must reside inside MEDIA_DIR." });
        }
        if (!fs.existsSync(resolvedImage)) {
          return sendJson(res, 400, { error: `Image not found in MEDIA_DIR: ${path.basename(resolvedImage)}` });
        }
        messageContent = {
          image: fs.readFileSync(resolvedImage),
          caption: text || "",
        };
      } else {
        messageContent = { text };
      }
      const sent = await enqueueSend(() => sock.sendMessage(targetChatId, messageContent, options));
      if (sent?.key?.id) botSentIds.add(sent.key.id);
      return sendJson(res, 200, { ok: true, messageId: sent?.key?.id || null });
    }

    if (req.method === "POST" && url.pathname === "/update-description") {
      if (connectionState !== "connected" || !sock) {
        return sendJson(res, 503, { error: "WhatsApp is not connected yet", connectionState });
      }
      if (!allowedGroupId) {
        return sendJson(res, 403, { error: "Bridge is not locked to a group yet." });
      }
      const { description } = await readJsonBody(req);
      if (typeof description !== "string" || !description.trim()) {
        return sendJson(res, 400, { error: "description is required" });
      }
      await sock.groupUpdateDescription(allowedGroupId, description.trim());
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && url.pathname === "/secure-group") {
      if (connectionState !== "connected" || !sock) {
        return sendJson(res, 503, { error: "WhatsApp is not connected yet", connectionState });
      }
      if (!allowedGroupId) {
        return sendJson(res, 403, { error: "Bridge is not locked to a group yet." });
      }
      const results = {};
      await sock.groupSettingUpdate(allowedGroupId, "locked");
      results.editGroupInfo = "admins_only";
      await sock.groupSettingUpdate(allowedGroupId, "not_announcement");
      results.sendMessages = "all_members";
      try {
        await sock.groupMemberAddMode(allowedGroupId, "admin_add");
        results.addMembers = "admins_only";
      } catch (e) {
        results.addMembersError = e.message;
      }
      try {
        await sock.groupJoinApprovalMode(allowedGroupId, false);
        results.joinViaLink = "open_no_approval";
      } catch (e) {
        results.joinViaLinkError = e.message;
      }
      return sendJson(res, 200, { ok: true, results });
    }

    if (req.method === "POST" && url.pathname === "/delete-messages") {
      if (connectionState !== "connected" || !sock) {
        return sendJson(res, 503, { error: "WhatsApp is not connected yet", connectionState });
      }
      if (!allowedGroupId) {
        return sendJson(res, 403, { error: "Bridge is not locked to a group yet." });
      }
      const { messageIds } = await readJsonBody(req);
      if (!Array.isArray(messageIds) || messageIds.length === 0) {
        return sendJson(res, 400, { error: "messageIds array is required" });
      }
      const deleted = [];
      const failed = [];
      for (const id of messageIds) {
        try {
          const raw = rawMessagesById.get(id);
          const stored = recentMessages.find((m) => m.id === id);
          const key = raw?.key || {
            remoteJid: allowedGroupId,
            fromMe: true,
            id,
            participant: stored?.senderJid && stored.senderJid !== allowedGroupId ? stored.senderJid : undefined,
          };
          await sock.sendMessage(allowedGroupId, { delete: key });
          deleted.push(id);
        } catch (e) {
          failed.push({ id, error: e.message });
        }
      }
      const delSet = new Set(deleted);
      recentMessages = recentMessages.filter((m) => !delSet.has(m.id));
      persistMessages();
      return sendJson(res, 200, { ok: true, deletedCount: deleted.length, deleted, failed });
    }

    if (req.method === "POST" && url.pathname === "/test-ai") {
      if (!bridgeConfig.testChatId) {
        return sendJson(res, 403, { error: "testChatId is not configured in config.json" });
      }
      const { text, quotedText, sendToTestChat = false } = await readJsonBody(req);
      if (!text) return sendJson(res, 400, { error: "text is required" });

      const aiOut = await processStudentMessage({
        text,
        quotedText: quotedText || "",
        searchPapersFn: searchPapersForAi,
        skipCooldown: true,
      });

      let sentId = null;
      if (sendToTestChat && aiOut.action === "REPLY" && aiOut.reply && connectionState === "connected" && sock) {
        const sent = await enqueueSend(() =>
          sock.sendMessage(bridgeConfig.testChatId, { text: aiOut.reply })
        );
        if (sent?.key?.id) {
          botSentIds.add(sent.key.id);
          sentId = sent.key.id;
        }
      }
      return sendJson(res, 200, { ...aiOut, sentToTestChat: Boolean(sentId), messageId: sentId });
    }

    if (req.method === "GET" && url.pathname === "/search-papers") {
      const q = url.searchParams.get("q") || "";
      const year = url.searchParams.get("year") || undefined;
      const semester = url.searchParams.get("semester") || undefined;
      const limit = Math.min(Number(url.searchParams.get("limit") || 10), 25);
      const results = await searchApprovedPapers({ q, year, semester, limit });
      return sendJson(res, 200, {
        count: results.length,
        uploadUrl: `${SITE_BASE_URL}/upload`,
        questionsUrl: `${SITE_BASE_URL}/questions`,
        results,
      });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[WA Bridge] HTTP API listening on http://${HOST}:${PORT}`);
  startWhatsApp().catch((err) => {
    lastError = err.message;
    console.error("[WA Bridge] Startup error:", err);
  });
});
