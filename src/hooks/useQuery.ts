import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { store } from "@/services/store";

type State<T> = { data: T | undefined; loading: boolean; error: Error | null };

/**
 * Minimal data-fetching hook. Re-runs when deps change or when the mock store
 * mutates (so admin approvals appear instantly). Swap for React Query later if needed.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const version = useSyncExternalStore(store.subscribe, store.version);
  const [state, setState] = useState<State<T>>({ data: undefined, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const lastDeps = useRef<string>("");

  useEffect(() => {
    let cancelled = false;
    const depKey = JSON.stringify(deps) + attempt;
    const depsChanged = depKey !== lastDeps.current;
    lastDeps.current = depKey;
    // Reset data and show skeletons when inputs/route params change.
    if (depsChanged) setState({ data: undefined, loading: true, error: null });
    fnRef
      .current()
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error: Error) => !cancelled && setState({ data: undefined, loading: false, error }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, attempt]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { ...state, retry, refetch: retry };
}
