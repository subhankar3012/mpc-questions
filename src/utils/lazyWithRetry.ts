import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { safeGetStorage, safeRemoveStorage, safeSetStorage } from "./safeStorage";

const CHUNK_RELOAD_GUARD_KEY = "mpc_chunk_reload_attempted";

function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || "");
  return (
    /ChunkLoadError/i.test(msg) ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg)
  );
}

/**
 * Wraps React.lazy dynamic imports to recover gracefully once from stale Vite chunk
 * hashes right after a fresh deployment without causing infinite reload loops.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    const alreadyReloaded = safeGetStorage(CHUNK_RELOAD_GUARD_KEY, "session") === "1";

    try {
      const mod = await factory();
      if (alreadyReloaded) {
        safeRemoveStorage(CHUNK_RELOAD_GUARD_KEY, "session");
      }
      return mod;
    } catch (err) {
      if (!alreadyReloaded && isChunkLoadError(err) && typeof window !== "undefined") {
        safeSetStorage(CHUNK_RELOAD_GUARD_KEY, "1", "session");
        window.location.reload();
        // Keep promise pending while browser reloads
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
