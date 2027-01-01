import { beforeEach, expect, it, vi } from "vitest";
import { api, readToken, setExpiredListener, writeToken } from "./api";
import { closeDemoNote, demoNoteClosed, demoRunStarted, isFirstDemoRun, openDemo } from "./demo";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});
const token = (userId: string, guest = false, n = 0) =>
  `x${n}.${btoa(JSON.stringify({ userId, ...(guest && { guest }) }))}.y`;

/** A server that knows some guests and numbers the new ones. */
let known: string[];
let calls: string[];
beforeEach(() => {
  store.clear();
  known = [];
  calls = [];
  setExpiredListener(() => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    calls.push(url);
    if (url.endsWith("/auth/guest")) {
      known.push(`guest${known.length}`);
      return Response.json({ token: token(known.at(-1)!, true) }, { status: 201 });
    }
    const sent = new Headers(init.headers).get("Authorization")!;
    const { userId } = JSON.parse(atob(sent.split(".")[1]));
    return known.includes(userId)
      ? Response.json({ token: token(userId, true, 1) })
      : Response.json({ error: "gone" }, { status: 401 });
  }));
});

it("starts one guest and continues it, also after logging out", async () => {
  expect(await openDemo()).toBe(token("guest0", true));
  expect(await openDemo()).toBe(token("guest0", true, 1));
  writeToken(null);
  expect(await openDemo()).toBe(token("guest0", true, 1));
  expect(known).toEqual(["guest0"]);
});

it("never replaces a real account, even one that logs in meanwhile", async () => {
  await openDemo();
  writeToken(token("ana"));
  calls = [];
  expect(await openDemo()).toBeNull();
  expect(readToken()).toBe(token("ana"));
  expect(calls).toEqual([]);

  writeToken(null);
  const opening = openDemo();
  writeToken(token("ana"));
  expect(await opening).toBeNull();
  expect(readToken()).toBe(token("ana"));
});

it("starts a new guest once the old one has been deleted", async () => {
  await openDemo();
  known = [];
  calls = [];
  known.push("someone else");
  expect(await openDemo()).toBe(token("guest1", true));
});

it("keeps the old guest when the server fails, instead of making another", async () => {
  await openDemo();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 500 })));
  await expect(openDemo()).rejects.toThrow();
  expect(readToken()).toBe(token("guest0", true));
});

it("saves nothing when cancelled", async () => {
  const stop = new AbortController();
  const opening = openDemo(stop.signal);
  stop.abort();
  await expect(opening).rejects.toThrow();
  expect(readToken()).toBeNull();
});

it("doesn't log out a new login when an old one is refused late", async () => {
  writeToken(token("old", true));
  const late = api.post("/auth/refresh");
  writeToken(token("ana"));
  await expect(late).rejects.toThrow();
  expect(readToken()).toBe(token("ana"));
});

it("remembers the note and first run for each guest, and never for real accounts", async () => {
  await openDemo();
  expect([demoNoteClosed(), isFirstDemoRun()]).toEqual([false, true]);
  closeDemoNote();
  demoRunStarted();
  expect([demoNoteClosed(), isFirstDemoRun()]).toEqual([true, false]);
  writeToken(token("guest9", true));
  expect([demoNoteClosed(), isFirstDemoRun()]).toEqual([false, true]);
  writeToken(token("ana"));
  expect(isFirstDemoRun()).toBe(false);
});
