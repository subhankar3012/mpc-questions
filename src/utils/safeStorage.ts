/**
 * Safe browser storage helpers that never throw in strict privacy modes,
 * disabled cookies/storage, or quota-exceeded environments.
 */

export type StorageKind = "local" | "session";

function getBackend(kind: StorageKind): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

export function safeGetStorage(key: string, kind: StorageKind = "local"): string | null {
  const backend = getBackend(kind);
  if (!backend) return null;
  try {
    return backend.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetStorage(key: string, value: string, kind: StorageKind = "local"): boolean {
  const backend = getBackend(kind);
  if (!backend) return false;
  try {
    backend.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveStorage(key: string, kind: StorageKind = "local"): boolean {
  const backend = getBackend(kind);
  if (!backend) return false;
  try {
    backend.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeGetJsonStorage<T>(key: string, fallback: T, kind: StorageKind = "local"): T {
  const raw = safeGetStorage(key, kind);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSetJsonStorage<T>(key: string, value: T, kind: StorageKind = "local"): boolean {
  try {
    return safeSetStorage(key, JSON.stringify(value), kind);
  } catch {
    return false;
  }
}
