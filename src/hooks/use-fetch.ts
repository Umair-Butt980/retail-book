"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/client";

type State<T> = { data: T | null; error: string | null; loading: boolean };

/**
 * Minimal data loader: fetches on mount, refetches when `url` changes, and
 * exposes `reload()` for after a mutation. Enough for a single-store app
 * without pulling in a caching library.
 */
export function useFetch<T>(url: string | null) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: Boolean(url) });
  // Guards against a slow earlier request overwriting a newer one.
  const requestId = useRef(0);

  const load = useCallback(
    async (opts: { quiet?: boolean } = {}) => {
      if (!url) return;
      const id = ++requestId.current;
      if (!opts.quiet) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await api<T>(url);
        if (id === requestId.current) setState({ data, error: null, loading: false });
      } catch (err) {
        if (id === requestId.current) {
          setState({ data: null, error: errorMessage(err), loading: false });
        }
      }
    },
    [url],
  );

  useEffect(() => {
    // Fetching on mount is the intended use of an effect here; the lint rule
    // only fires because `load` flips the loading flag before awaiting.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return { ...state, reload: load, setData: (data: T) => setState({ data, error: null, loading: false }) };
}

/** Debounces a value — used for search boxes. */
export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
