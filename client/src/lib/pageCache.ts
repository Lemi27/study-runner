// What each page last loaded, so opening it again shows something at once. Kept
// in memory only, and forgotten when the login changes or anything is edited.

const pages = new Map<string, unknown>();
const changing = new Set<Promise<unknown>>();
let changes = 0;

export function recall<T>(key: string): T | null {
  return (pages.get(key) as T | undefined) ?? null;
}

export function remember(key: string, data: unknown) {
  pages.set(key, data);
}

export function forget(key: string) {
  pages.delete(key);
}

export function forgetPages() {
  pages.clear();
}

/** Runs a request that changes data on the server. Any page may show it. */
export async function change<T>(work: () => Promise<T>): Promise<T> {
  changes++;
  const running = work();
  changing.add(running);
  try {
    return await running;
  } finally {
    changing.delete(running);
    changes++;
    forgetPages();
  }
}

/** Call before loading. The answer says whether nothing changed meanwhile. */
export function watchChanges(): () => boolean {
  const before = changes;
  const calm = changing.size === 0;
  return () => calm && changes === before;
}

export const changesDone = () => Promise.allSettled(changing);
