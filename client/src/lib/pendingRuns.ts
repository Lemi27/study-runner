import { api, ApiError, readToken } from "./api";

// Finished runs are written to the device before they are sent, and only
// removed once the server has answered. If the login expired mid-run, or the
// phone is offline, the run waits here and is sent after the next login. The
// server ignores repeats of the same clientRunId.

const KEY = "pendingRuns";

export type PendingRun = {
  userId: string;
  path: string;
  body: { clientRunId: string } & Record<string, unknown>;
};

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
  try {
    const runs = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(runs) ? runs : [];
  } catch {
    return [];
  }
}

function writePending(runs: PendingRun[]) {
  localStorage.setItem(KEY, JSON.stringify(runs));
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

export function storeRun(userId: string, path: string, body: PendingRun["body"]) {
  const others = readPending().filter(
    (r) => r.body.clientRunId !== body.clientRunId,
  );
  writePending([...others, { userId, path, body }]);
}

async function send<T>(run: PendingRun): Promise<T> {
  try {
    const saved = await api.post<T>(run.path, run.body);
    remove(run.body.clientRunId);
    return saved;
  } catch (err) {
    // 400/404 can never succeed later (say, the lecture was deleted).
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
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

/** Sends everything the current user has waiting. Returns how many were saved. */
export async function flushPending(): Promise<number> {
  const userId = userIdFromToken(readToken());
  let saved = 0;
  for (const run of readPending()) {
    if (run.userId !== userId) continue;
    try {
      await send(run);
      saved++;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
        continue;
      }
      break;
    }
  }
  return saved;
}
