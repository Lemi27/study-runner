import { api, ApiError, readToken, writeToken } from "./api";
import { localDay } from "./days";
import { isGuestToken, userIdFromToken } from "./token";

// The guest's login is also kept apart from the current one, so the demo picks
// up where it was even after logging out, or in and out of a real account.
const GUEST_KEY = "guestToken";
const NOTE_KEY = "demoNoteClosed";
const STARTED_KEY = "demoFirstRunDone";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The demo still works; it just won't remember this.
  }
}

/** True while someone's own account is logged in here. */
const ownAccount = () => {
  const token = readToken();
  return token !== null && !isGuestToken(token);
};

/**
 * Logs in as this browser's demo guest, or a new one if there is none left.
 * Returns the login, or null when a real account is logged in: that one stays.
 */
export async function openDemo(signal?: AbortSignal): Promise<string | null> {
  if (ownAccount()) return null;
  let token: string | null = null;
  const saved = readToken() ?? read(GUEST_KEY);
  if (isGuestToken(saved)) {
    try {
      ({ token } = await api.post<{ token: string }>("/auth/refresh", {}, { token: saved, signal }));
    } catch (err) {
      // 401: that guest was deleted, so start again. Anything else is a real problem.
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
    }
  }
  token ??= (await api.post<{ token: string }>("/auth/guest", { day: localDay() }, { token: null, signal })).token;
  signal?.throwIfAborted();
  // Another tab may have logged in while this waited.
  if (ownAccount()) return null;
  writeToken(token);
  write(GUEST_KEY, token);
  return token;
}

const me = () => userIdFromToken(readToken()) ?? "";
export const demoNoteClosed = () => read(NOTE_KEY) === me();
export const closeDemoNote = () => write(NOTE_KEY, me());

/** A guest's first run reaches a question sooner, until they've answered one. */
export const isFirstDemoRun = () => isGuestToken(readToken()) && read(STARTED_KEY) !== me();
export const demoRunStarted = () => {
  if (isGuestToken(readToken())) write(STARTED_KEY, me());
};
