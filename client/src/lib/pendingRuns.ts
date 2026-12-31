import { api, ApiError, readToken } from "./api";

// Finished runs are written to the device before they are sent, and only
// removed once the server has answered. If the login expired mid-run, or the
// phone is offline, the run waits here and is sent after the next login. The
// server ignores repeats of the same clientRunId.
//
// A run still being played is stored too, as a draft, so closing the app loses
// nothing. Drafts wait until the run is over, since only the first copy counts.

const KEY = "pendingRuns";
const REJECTED_KEY = "rejectedRuns";
const ABANDONED_AFTER = 10 * 60_000;
/** Sent on window when stored runs reach the server. */
export const RUNS_SAVED = "runs-saved";

export type PendingRun = {
  userId: string;
  path: string;
  body: { clientRunId: string } & Record<string, unknown>;
  /** When a run still being played was last stored. */
  draftAt?: number;
};

/** The run being played on this page, whose draft must not be sent. */
let playing: string | null = null;
/** Stands in for the device's storage when it is full or blocked. */
let memory: PendingRun[] | null = null;

export function userIdFromToken(token: string | null): string | null {
  try {
    const payload = token!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { userId } = JSON.parse(atob(payload));
    return typeof userId === "string" ? userId : null;
  } catch {
    return null;
  }
}

export function readPending(): PendingRun[] {
  if (memory !== null) return memory;
  try {
    const runs = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(runs) ? runs : [];
  } catch {
    return [];
  }
}

function writePending(runs: PendingRun[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(runs));
    memory = null;
  } catch {
    memory = runs;
  }
}

function remove(clientRunId: string) {
  writePending(readPending().filter((r) => r.body.clientRunId !== clientRunId));
}

export function newRunId(): string {
  // Not crypto.randomUUID: browsers hide it on plain-http addresses, which is
  // how a phone may open the app from a home server.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function storeRun(
  userId: string,
  path: string,
  body: PendingRun["body"],
  { draft = false } = {},
) {
  const others = readPending().filter((r) => r.body.clientRunId !== body.clientRunId);
  playing = draft ? body.clientRunId : null;
  writePending([...others, { userId, path, body, ...(draft && { draftAt: Date.now() }) }]);
}

/** The page is closing: the next one to open may send this draft. */
export function releaseDraft(clientRunId: string) {
  writePending(
    readPending().map((r) =>
      r.body.clientRunId === clientRunId ? { userId: r.userId, path: r.path, body: r.body } : r,
    ),
  );
}

/** The player left mid-run: what they answered is now the whole run. */
export function endDraft(clientRunId: string) {
  playing = null;
  releaseDraft(clientRunId);
}

/** The server read the run and refused it, so sending it again can't help. */
export const isRejected = (err: unknown) => err instanceof ApiError && err.status === 400;

function setAside(run: PendingRun) {
  try {
    const before = JSON.parse(localStorage.getItem(REJECTED_KEY) ?? "[]");
    localStorage.setItem(REJECTED_KEY, JSON.stringify([...before, run].slice(-20)));
  } catch {
    // Only kept to help find out what went wrong.
  }
}

async function send<T>(run: PendingRun): Promise<T> {
  try {
    const saved = await api.post<T>(run.path, run.body);
    remove(run.body.clientRunId);
    return saved;
  } catch (err) {
    if (isRejected(err)) {
      setAside(run);
      remove(run.body.clientRunId);
    }
    throw err;
  }
}

/** Sends one stored run now. It stays stored if sending fails. */
export async function sendStoredRun<T>(clientRunId: string): Promise<T | null> {
  const run = readPending().find((r) => r.body.clientRunId === clientRunId);
  return run ? send<T>(run) : null;
}

function isReady({ body, draftAt }: PendingRun) {
  if (body.clientRunId === playing) return false;
  // Another tab may still be playing a recent draft.
  return draftAt === undefined || Date.now() - draftAt > ABANDONED_AFTER;
}

async function flush(): Promise<number> {
  const userId = userIdFromToken(readToken());
  let saved = 0;
  if (userId === null) return saved;
  for (const run of readPending()) {
    if (run.userId !== userId || !isReady(run)) continue;
    try {
      await send(run);
      saved++;
    } catch (err) {
      // 404: this server doesn't know that kind of run, but may know the next.
      if (isRejected(err) || (err instanceof ApiError && err.status === 404)) continue;
      break;
    }
  }
  if (saved > 0 && typeof window !== "undefined") window.dispatchEvent(new Event(RUNS_SAVED));
  return saved;
}

let flushing: Promise<number> | null = null;
/** Sends everything the current user has waiting. Returns how many were saved. */
export function flushPending(): Promise<number> {
  flushing ??= flush().finally(() => {
    flushing = null;
  });
  return flushing;
}
