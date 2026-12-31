import { beforeEach, expect, it, vi } from "vitest";
import { setExpiredListener, writeToken } from "./api";
import { flushPending, readPending, sendStoredRun, storeRun } from "./pendingRuns";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});
const token = (userId: string) => `x.${btoa(JSON.stringify({ userId }))}.y`;
const reply = (status: number, body: unknown = {}) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );

beforeEach(() => {
  store.clear();
  writeToken(token("ana"));
  storeRun("ana", "/game-sessions", { clientRunId: "r1" });
});

it("keeps a run when the login has expired, then sends it after login", async () => {
  const expired = vi.fn();
  setExpiredListener(expired);
  reply(401);
  await expect(sendStoredRun("r1")).rejects.toThrow(/expired/);
  expect(expired).toHaveBeenCalledOnce();
  expect(readPending()).toHaveLength(1);

  writeToken(token("ana"));
  reply(201);
  expect(await flushPending()).toBe(1);
  expect(readPending()).toHaveLength(0);
});

it("keeps runs through outages but drops ones that can never be saved", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
  expect(await flushPending()).toBe(0);
  expect(readPending()).toHaveLength(1);
  reply(500);
  await flushPending();
  expect(readPending()).toHaveLength(1);
  reply(404);
  await flushPending();
  expect(readPending()).toHaveLength(0);
});

it("never sends one person's run from another person's account", async () => {
  writeToken(token("ben"));
  reply(201);
  expect(await flushPending()).toBe(0);
  expect(readPending()).toHaveLength(1);
});
