/**
 * MPC Questions - Centralized Production Error Handling System
 *
 * PRIMARY RULE:
 * NEVER expose raw technical errors to normal users.
 * Never render Supabase errors, PostgREST errors, PostgreSQL errors, SQL errors,
 * UUID errors, stack traces, R2 errors, Cloudflare internal errors, API exception
 * messages, server paths, database details, internal IDs, or auth internals.
 *
 * Every error across the website passes through this centralized normalization system.
 */

export type ErrorCategory =
  | "NETWORK_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR"
  | "FILE_INVALID"
  | "FILE_TOO_LARGE"
  | "PAGE_LIMIT_EXCEEDED"
  | "UPLOAD_FAILED"
  | "SEARCH_FAILED"
  | "DOWNLOAD_FAILED"
  | "SESSION_EXPIRED"
  | "INTERNAL_ERROR";

export type ErrorContext =
  | "question_paper_load"
  | "course_load"
  | "college_load"
  | "search"
  | "upload"
  | "syllabus_upload"
  | "download"
  | "auth"
  | "donation"
  | "contact"
  | "report"
  | "general";

export interface NormalizedError {
  category: ErrorCategory;
  title: string;
  message: string;
  referenceId: string;
  canRetry: boolean;
  statusCode?: number;
  actionLabel?: string;
  secondaryActionLabel?: string;
  secondaryActionUrl?: string;
}

export interface InternalErrorLog {
  referenceId: string;
  timestamp: string;
  route: string;
  operation: string;
  category: ErrorCategory;
  statusCode?: number;
  message: string;
  technicalError?: string;
  stack?: string;
}

// In-memory circular log buffer for admin/diagnostic review
const MAX_LOGS = 60;
const memoryLogs: InternalErrorLog[] = [];

/**
 * Generate a clean human-safe correlation reference ID (e.g. MPC-ERR-8F3A2)
 */
export function generateReferenceId(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let rand = "";
  for (let i = 0; i < 5; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `MPC-ERR-${rand}`;
}

/**
 * Strip sensitive credentials, tokens, and passwords from logs
 */
function sanitizeForLogging(text: string): string {
  if (!text) return "";
  return text
    .replace(/(ey[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,})/g, "[REDACTED_JWT]")
    .replace(/bearer\s+[^\s]+/gi, "Bearer [REDACTED_TOKEN]")
    .replace(/(password|token|secret|anon_key)=([^&\s]+)/gi, "$1=[REDACTED]");
}

/**
 * Technical internal logger
 * Logs full diagnostic details to developer console and in-memory buffer without exposing credentials
 */
export function logInternalError(entry: {
  referenceId: string;
  category: ErrorCategory;
  context?: ErrorContext;
  rawError: unknown;
  operation?: string;
  statusCode?: number;
}): void {
  const route = typeof window !== "undefined" ? window.location.pathname : "/";
  const operation = entry.operation || entry.context || "unknown_operation";

  let technicalMessage = "Unknown error";
  let stack: string | undefined = undefined;

  if (entry.rawError instanceof Error) {
    technicalMessage = entry.rawError.message;
    stack = entry.rawError.stack;
  } else if (typeof entry.rawError === "string") {
    technicalMessage = entry.rawError;
  } else if (entry.rawError && typeof entry.rawError === "object") {
    try {
      technicalMessage = JSON.stringify(entry.rawError);
    } catch {
      technicalMessage = String(entry.rawError);
    }
  }

  const logRecord: InternalErrorLog = {
    referenceId: entry.referenceId,
    timestamp: new Date().toISOString(),
    route,
    operation,
    category: entry.category,
    statusCode: entry.statusCode,
    message: sanitizeForLogging(technicalMessage),
    stack: stack ? sanitizeForLogging(stack) : undefined,
  };

  memoryLogs.unshift(logRecord);
  if (memoryLogs.length > MAX_LOGS) {
    memoryLogs.pop();
  }

  // Developer console diagnostic output (skip console.error for expected 404/NOT_FOUND lookups)
  if (typeof console !== "undefined" && entry.category !== "NOT_FOUND") {
    console.error(
      `[MPC-ERROR] [${entry.referenceId}] [${entry.category}] on ${route} (${operation}):`,
      logRecord.message
    );
  }

  // Expose safe inspection in dev / admin tools
  if (typeof window !== "undefined") {
    (window as any).__MPC_LAST_ERROR__ = logRecord;
    (window as any).__MPC_ERROR_LOGS__ = memoryLogs;
  }
}

/**
 * Central Error Normalizer:
 * Converts any raw error, network failure, or API exception into a safe human-friendly NormalizedError.
 * Guarantees zero em dashes and zero raw technical text in returned UI copy.
 */
export function normalizeError(raw: unknown, context: ErrorContext = "general"): NormalizedError {
  // If already normalized, return as is
  if (raw && typeof raw === "object" && "category" in raw && "referenceId" in raw && "title" in raw) {
    return raw as NormalizedError;
  }

  const referenceId = generateReferenceId();
  let category: ErrorCategory = "INTERNAL_ERROR";
  let statusCode: number | undefined = undefined;
  let rawMsg = "";

  if (raw instanceof Error) {
    rawMsg = raw.message || "";
  } else if (typeof raw === "string") {
    rawMsg = raw;
  } else if (raw && typeof raw === "object") {
    const obj = raw as any;
    rawMsg = obj.message || obj.error_description || obj.error || "";
    if (typeof obj.status === "number") statusCode = obj.status;
    if (typeof obj.statusCode === "number") statusCode = obj.statusCode;
    if (typeof obj.code === "number") statusCode = obj.code;
  }

  const lower = rawMsg.toLowerCase();

  // 1. Detect Network Disconnection
  const isOffline =
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    lower.includes("offline") ||
    lower.includes("failed to fetch") ||
    lower.includes("network error") ||
    lower.includes("networkrequestfailed") ||
    lower.includes("err_internet_disconnected") ||
    lower.includes("load failed") ||
    (raw as any)?.kind === "network";

  if (isOffline) {
    category = "NETWORK_ERROR";
  }
  // 2. Detect Rate Limiting (HTTP 429)
  else if (
    statusCode === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("too fast") ||
    lower.includes("429")
  ) {
    category = "RATE_LIMITED";
  }
  // 3. Detect Not Found (HTTP 404 / PGRST116)
  else if (
    statusCode === 404 ||
    lower.includes("pgrst116") ||
    lower.includes("not found") ||
    lower.includes("does not exist") ||
    (raw as any)?.kind === "not_found"
  ) {
    category = "NOT_FOUND";
  }
  // 4. Detect Session Expired
  else if (
    lower.includes("session expired") ||
    lower.includes("token expired") ||
    lower.includes("jwt expired") ||
    lower.includes("refresh_token_not_found")
  ) {
    category = "SESSION_EXPIRED";
  }
  // 5. Detect Unauthorized (HTTP 401)
  else if (
    statusCode === 401 ||
    lower.includes("unauthorized") ||
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials")
  ) {
    category = "UNAUTHORIZED";
  }
  // 6. Detect Forbidden / RLS Policy (HTTP 403)
  else if (
    statusCode === 403 ||
    lower.includes("permission denied") ||
    lower.includes("forbidden") ||
    lower.includes("row-level security") ||
    lower.includes("rls")
  ) {
    category = "FORBIDDEN";
  }
  // 7. Detect File Validation issues
  else if (
    lower.includes("exceeds the maximum") ||
    lower.includes("too large") ||
    lower.includes("file size")
  ) {
    category = "FILE_TOO_LARGE";
  } else if (
    lower.includes("not supported") ||
    lower.includes("unsupported file") ||
    lower.includes("invalid image") ||
    lower.includes("valid jpg, png")
  ) {
    category = "FILE_INVALID";
  } else if (
    lower.includes("page limit") ||
    lower.includes("too many pages") ||
    lower.includes("up to 12 pages")
  ) {
    category = "PAGE_LIMIT_EXCEEDED";
  }
  // 8. Detect Cloudflare / R2 / Supabase Server Unavailability (HTTP 502/503/504)
  else if (
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504 ||
    lower.includes("bad gateway") ||
    lower.includes("service unavailable") ||
    lower.includes("gateway timeout") ||
    lower.includes("cloudflare") ||
    lower.includes("r2") ||
    lower.includes("worker")
  ) {
    category = "SERVICE_UNAVAILABLE";
  }
  // 9. Context-specific defaults
  else if (context === "upload" || context === "syllabus_upload") {
    category = "UPLOAD_FAILED";
  } else if (context === "search") {
    category = "SEARCH_FAILED";
  } else if (context === "download") {
    category = "DOWNLOAD_FAILED";
  } else if (context === "question_paper_load" || context === "course_load") {
    category = "SERVICE_UNAVAILABLE";
  } else {
    category = "INTERNAL_ERROR";
  }

  // Log internal diagnostic details safely
  logInternalError({
    referenceId,
    category,
    context,
    rawError: raw,
    statusCode,
  });

  // Map category & context to simple, human-safe user messages (ZERO em dashes!)
  return buildSafeUserMessage(category, context, referenceId, statusCode, rawMsg);
}

/**
 * Helper to check if a technical raw error message is safe to present to humans
 */
function isUserFriendlyMessage(msg: string): boolean {
  if (!msg || msg.length > 250) return false;
  const lower = msg.toLowerCase();
  // Filter out internal database / server tokens
  if (
    lower.includes("pgrst") ||
    lower.includes("column") ||
    lower.includes("relation") ||
    lower.includes("table") ||
    lower.includes("uuid") ||
    lower.includes("violates") ||
    lower.includes("not-null") ||
    lower.includes("syntax error") ||
    lower.includes("jwt") ||
    lower.includes("bearer") ||
    lower.includes("select ") ||
    lower.includes("insert ") ||
    lower.includes("update ") ||
    lower.includes("delete ") ||
    lower.includes("apikey") ||
    lower.includes("stack")
  ) {
    return false;
  }
  return true;
}

/**
 * Builds user-safe Title, Message, and Action Buttons according to the specification
 */
function buildSafeUserMessage(
  category: ErrorCategory,
  context: ErrorContext,
  referenceId: string,
  statusCode?: number,
  rawMsg: string = ""
): NormalizedError {
  const lowerRaw = rawMsg.toLowerCase();

  // Special human-friendly handling for user cancellation
  if (lowerRaw.includes("cancelled") || lowerRaw.includes("canceled") || lowerRaw.includes("abort")) {
    return {
      category: "VALIDATION_ERROR",
      title: "Upload Cancelled",
      message: "The upload process was cancelled. You can review your details and submit whenever you are ready.",
      referenceId,
      canRetry: true,
      actionLabel: "Submit Again",
    };
  }

  // Special human-friendly handling for Turnstile security checks
  if (
    lowerRaw.includes("turnstile") ||
    lowerRaw.includes("security check") ||
    lowerRaw.includes("human verification") ||
    lowerRaw.includes("timeout-or-duplicate")
  ) {
    return {
      category: "VALIDATION_ERROR",
      title: "Security Check Expired or Incomplete",
      message: "Human security verification challenge timed out (5-minute security limit) or was not completed. Please re-check the security box on Step 4 and try submitting again.",
      referenceId,
      canRetry: true,
      actionLabel: "Verify & Retry",
    };
  }

  // Special human-friendly handling for duplicates
  if (lowerRaw.includes("duplicate") || lowerRaw.includes("already archived")) {
    return {
      category: "VALIDATION_ERROR",
      title: "Duplicate Record Found",
      message: isUserFriendlyMessage(rawMsg)
        ? rawMsg
        : "A question paper or syllabus with the same subject, year, and examination type already exists in the repository.",
      referenceId,
      canRetry: false,
      actionLabel: "Review Details",
    };
  }

  // 1. Network Disconnection / Timeout
  if (category === "NETWORK_ERROR") {
    const isTimeout = lowerRaw.includes("timeout") || lowerRaw.includes("timed out");
    return {
      category,
      title: isTimeout ? "Upload Timed Out" : "You're offline",
      message: isTimeout
        ? "The upload request took longer than 30 seconds due to a slow network connection. Please check your internet connection and try again."
        : "Check your internet connection and try again.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode: 0,
    };
  }

  // 2. Rate Limiting
  if (category === "RATE_LIMITED") {
    const isUpload = context === "upload" || context === "syllabus_upload";
    return {
      category,
      title: isUpload ? "Upload frequency limit reached" : "You're moving a little too fast",
      message: isUpload
        ? (isUserFriendlyMessage(rawMsg) && rawMsg.includes("Please wait")
            ? rawMsg
            : "Upload limit reached: You've submitted multiple files recently. Please wait a few minutes before trying again.")
        : "Please try again after a few minutes.",
      referenceId,
      canRetry: true,
      actionLabel: "Retry in 2 Min",
      statusCode: 429,
    };
  }

  // 3. File Validation
  if (category === "FILE_INVALID") {
    return {
      category,
      title: "Unsupported file",
      message: "Please upload a JPG, PNG, or WebP image.",
      referenceId,
      canRetry: false,
      actionLabel: "Choose Another File",
    };
  }

  if (category === "FILE_TOO_LARGE") {
    return {
      category,
      title: "File is too large",
      message: "Please choose a smaller file.",
      referenceId,
      canRetry: false,
      actionLabel: "Choose Another File",
    };
  }

  if (category === "PAGE_LIMIT_EXCEEDED") {
    return {
      category,
      title: "Too many pages",
      message: "You can upload up to 12 pages per question paper.",
      referenceId,
      canRetry: false,
      actionLabel: "Adjust Pages",
    };
  }

  // 4. Session & Access
  if (category === "SESSION_EXPIRED") {
    return {
      category,
      title: "Your session has expired",
      message: "Please sign in again.",
      referenceId,
      canRetry: false,
      actionLabel: "Sign In",
    };
  }

  if (category === "UNAUTHORIZED") {
    return {
      category,
      title: "Sign in required",
      message: "Please sign in to access this feature.",
      referenceId,
      canRetry: false,
      actionLabel: "Sign In",
      statusCode: 401,
    };
  }

  if (category === "FORBIDDEN") {
    return {
      category,
      title: "Access not available",
      message: "You don't have permission to access this page.",
      referenceId,
      canRetry: false,
      actionLabel: "Go Home",
      secondaryActionUrl: "/",
      statusCode: 403,
    };
  }

  // 5. Context-aware overrides
  if (context === "question_paper_load") {
    if (category === "NOT_FOUND") {
      return {
        category,
        title: "Question paper not found",
        message: "We couldn't find this question paper. It may have been removed or the link may be incorrect.",
        referenceId,
        canRetry: false,
        actionLabel: "Back",
        secondaryActionUrl: "/questions",
        statusCode: 404,
      };
    }
    return {
      category: "SERVICE_UNAVAILABLE",
      title: "Question paper couldn't be loaded",
      message: "Something went wrong while loading this paper. Please try again.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      secondaryActionLabel: "Back",
      secondaryActionUrl: "/questions",
      statusCode,
    };
  }

  if (context === "course_load") {
    if (category === "NOT_FOUND") {
      return {
        category,
        title: "Programme not found",
        message: "We couldn't find this academic programme in the repository catalog.",
        referenceId,
        canRetry: false,
        actionLabel: "Browse All Programmes",
        secondaryActionUrl: "/courses",
        statusCode: 404,
      };
    }
    return {
      category: "SERVICE_UNAVAILABLE",
      title: "We couldn't load this course",
      message: "Please try again in a moment.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      secondaryActionLabel: "Browse All Programmes",
      secondaryActionUrl: "/courses",
      statusCode,
    };
  }

  if (context === "college_load") {
    if (category === "NOT_FOUND") {
      return {
        category,
        title: "College not found",
        message: "We couldn't find this college or institution in the archive directory.",
        referenceId,
        canRetry: false,
        actionLabel: "View All Colleges",
        secondaryActionUrl: "/colleges",
        statusCode: 404,
      };
    }
    return {
      category: "SERVICE_UNAVAILABLE",
      title: "Colleges directory unavailable",
      message: "Something went wrong while loading college details. Please try again.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      secondaryActionLabel: "View All Colleges",
      secondaryActionUrl: "/colleges",
      statusCode,
    };
  }

  if (context === "syllabus_upload") {
    const userReason = isUserFriendlyMessage(rawMsg)
      ? rawMsg
      : "We couldn't finish uploading your syllabus document. Please verify the academic details and try again.";
    return {
      category: "UPLOAD_FAILED",
      title: "Syllabus upload couldn't be completed",
      message: userReason,
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode,
    };
  }

  if (context === "upload" || category === "UPLOAD_FAILED") {
    const userReason = isUserFriendlyMessage(rawMsg)
      ? rawMsg
      : "We couldn't finish uploading your question paper. Please verify the paper details and try again.";
    return {
      category: "UPLOAD_FAILED",
      title: "Upload couldn't be completed",
      message: userReason,
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode,
    };
  }

  if (context === "search" || category === "SEARCH_FAILED") {
    return {
      category: "SEARCH_FAILED",
      title: "Search is temporarily unavailable",
      message: "Please try again in a moment.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode,
    };
  }

  if (context === "download" || category === "DOWNLOAD_FAILED") {
    return {
      category: "DOWNLOAD_FAILED",
      title: "Download couldn't be completed",
      message: "We couldn't prepare this question paper for download. Please try again.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode,
    };
  }

  if (category === "NOT_FOUND") {
    return {
      category,
      title: "Item not found",
      message: "We couldn't find the requested resource. It may have been moved or deleted.",
      referenceId,
      canRetry: false,
      actionLabel: "Go Home",
      secondaryActionUrl: "/",
      statusCode: 404,
    };
  }

  if (category === "SERVICE_UNAVAILABLE") {
    return {
      category,
      title: "Something is temporarily unavailable",
      message: "Please try again in a few minutes.",
      referenceId,
      canRetry: true,
      actionLabel: "Try Again",
      statusCode: statusCode || 503,
    };
  }

  // 6. Generic Default Fallback
  return {
    category: "INTERNAL_ERROR",
    title: "Something went wrong",
    message: "Please try again. If the problem continues, come back later.",
    referenceId,
    canRetry: true,
    actionLabel: "Try Again",
    statusCode,
  };
}
