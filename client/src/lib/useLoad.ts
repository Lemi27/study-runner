import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./api";

/**
 * Loads data for a page. `load` must be stable (wrap it in useCallback).
 * `error` is set when loading failed, and `retry` tries again.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const retry = useCallback(() => {
    const id = ++latest.current;
    setError(null);
    load().then(
      (value) => {
        if (id === latest.current) setData(value);
      },
      (err) => {
        if (id === latest.current) setError(errorMessage(err));
      },
    );
  }, [load]);

  useEffect(() => {
    retry();
    return () => {
      latest.current++;
    };
  }, [retry]);

  return { data, setData, error, retry };
}
