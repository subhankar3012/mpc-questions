/**
 * MPC Questions - Client-Side Rate Limiter & Abuse Prevention
 * Enforces sliding-window limits and tracks failed attempts.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const actionRecords: Map<string, RateLimitRecord> = new Map();

/**
 * Checks whether an action is allowed within a sliding window.
 *
 * @param action Unique identifier for the action (e.g. 'search', 'admin_login_fail')
 * @param maxAttempts Maximum attempts allowed in the window
 * @param windowSeconds Window duration in seconds
 */
export function checkClientRateLimit(
  action: string,
  maxAttempts: number,
  windowSeconds: number
): { allowed: boolean; remaining: number; resetInSeconds: number } {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const record = actionRecords.get(action) || { timestamps: [] };

  // Filter timestamps within the current window
  const validTimestamps = record.timestamps.filter((ts) => now - ts < windowMs);
  record.timestamps = validTimestamps;
  actionRecords.set(action, record);

  if (validTimestamps.length >= maxAttempts) {
    const oldestTimestamp = validTimestamps[0];
    const resetInSeconds = Math.ceil((oldestTimestamp + windowMs - now) / 1000);
    return {
      allowed: false,
      remaining: 0,
      resetInSeconds: Math.max(1, resetInSeconds),
    };
  }

  return {
    allowed: true,
    remaining: maxAttempts - validTimestamps.length,
    resetInSeconds: windowSeconds,
  };
}

/**
 * Records an attempt for an action.
 */
export function recordActionAttempt(action: string): void {
  const now = Date.now();
  const record = actionRecords.get(action) || { timestamps: [] };
  record.timestamps.push(now);
  actionRecords.set(action, record);
}

/**
 * Admin Login Protection:
 * Max 5 failed attempts per 15 minutes.
 */
const ADMIN_LOCK_KEY = "mpc_admin_lock_until";

export function getAdminLoginLockout(): { isLocked: boolean; remainingSeconds: number } {
  try {
    const raw = localStorage.getItem(ADMIN_LOCK_KEY);
    if (!raw) return { isLocked: false, remainingSeconds: 0 };
    const lockUntil = parseInt(raw, 10);
    const now = Date.now();
    if (now < lockUntil) {
      return {
        isLocked: true,
        remainingSeconds: Math.ceil((lockUntil - now) / 1000),
      };
    }
    localStorage.removeItem(ADMIN_LOCK_KEY);
    return { isLocked: false, remainingSeconds: 0 };
  } catch {
    return { isLocked: false, remainingSeconds: 0 };
  }
}

export function recordFailedAdminLogin(): { isNowLocked: boolean; remainingAttempts: number } {
  recordActionAttempt("admin_failed_login");
  const limitCheck = checkClientRateLimit("admin_failed_login", 5, 900); // 15 mins

  if (!limitCheck.allowed) {
    // Lock for 15 minutes
    const lockUntil = Date.now() + 15 * 60 * 1000;
    try {
      localStorage.setItem(ADMIN_LOCK_KEY, String(lockUntil));
    } catch {}
    return { isNowLocked: true, remainingAttempts: 0 };
  }

  return { isNowLocked: false, remainingAttempts: limitCheck.remaining };
}

export function resetAdminLoginLock(): void {
  actionRecords.delete("admin_failed_login");
  try {
    localStorage.removeItem(ADMIN_LOCK_KEY);
  } catch {}
}
