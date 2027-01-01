import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, errorMessage, readToken } from "./api";
import { changesDone, recall, remember, watchChanges } from "./pageCache";
import { userIdFromToken } from "./token";

/** A page's name in the cache. It holds the user's id, so nobody gets another's. */
export const pageKey = (page: string) => `${userIdFromToken(readToken())} ${page}`;

type Shown<T> = { key: string | null; data: T | null };

/**
 * Loads data for a page. `load` must be stable (wrap it in useCallback).
 * `error` is set when loading failed, and `retry` tries again. With a `page`
 * name, what was last loaded shows at once and is refreshed in the background.
 */
export function useLoad<T>(load: () => Promise<T>, page?: string) {
  const key = page === undefined ? null : pageKey(page);
  const [shown, setShown] = useState<Shown<T>>(() => ({ key, data: key === null ? null : recall<T>(key) }));
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const last = key === null ? null : recall<T>(key);
  const data = shown.key === key ? shown.data : last;

  const retry = useCallback(() => {
    const id = ++latest.current;
    const gone = () => id !== latest.current;
    setError(null);

    async function attempt(): Promise<void> {
      const unchanged = watchChanges();
      try {
        const value = await load();
        if (gone()) return;
        const sure = unchanged();
        // Never put an answer from before an edit over what the edit shows.
        setShown((now) => (sure || now.key !== key || now.data === null ? { key, data: value } : now));
        if (sure) return;
        await changesDone();
        if (!gone()) return attempt();
      } catch (err) {
        if (gone()) return;
        // Deleted since it was last shown.
        if (err instanceof ApiError && err.status === 404) setShown({ key, data: null });
        setError(errorMessage(err));
      }
    }
    void attempt();
  }, [load, key]);

  useEffect(() => {
    retry();
    return () => {
      latest.current++;
    };
  }, [retry]);

  useEffect(() => {
    if (shown.key !== null && shown.data !== null) remember(shown.key, shown.data);
  }, [shown]);

  const setData = (next: T | null | ((now: T | null) => T | null)) =>
    setShown((now) => {
      const before = now.key === key ? now.data : last;
      return { key, data: next instanceof Function ? next(before) : next };
    });

  return { data, setData, error, retry };
}
