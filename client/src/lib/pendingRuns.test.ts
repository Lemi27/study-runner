import { beforeEach, expect, it, vi } from "vitest";
import { setExpiredListener, writeToken } from "./api";
import { endDraft, flushPending, readPending, sendStoredRun, storeRun } from "./pendingRuns";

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

it("keeps runs through outages and sets aside ones the server refuses", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
  expect(await flushPending()).toBe(0);
  expect(readPending()).toHaveLength(1);
  reply(500);
  await flushPending();
  expect(readPending()).toHaveLength(1);
  reply(404);
  await flushPending();
  expect(readPending()).toHaveLength(1);
  reply(400);
  await flushPending();
  expect(readPending()).toHaveLength(0);
  expect(JSON.parse(store.get("rejectedRuns")!)).toHaveLength(1);
});

it("never sends one person's run from another person's account", async () => {
  writeToken(token("ben"));
  reply(201);
  expect(await flushPending()).toBe(0);
  expect(readPending()).toHaveLength(1);
});

it("holds a run being played until it ends or is left behind", async () => {
  reply(201);
  await flushPending();
  const draft = { clientRunId: "r2", answers: [1] };
  storeRun("ana", "/runs", draft, { draft: true });
  expect(await flushPending()).toBe(0);
  endDraft("r2");
  expect(await flushPending()).toBe(1);

  // The app was closed mid-run. Another page load finds the old draft.
  store.set("pendingRuns", JSON.stringify([{ userId: "ana", path: "/runs", body: draft, draftAt: Date.now() }]));
  expect(await flushPending()).toBe(0);
  store.set("pendingRuns", JSON.stringify([{ userId: "ana", path: "/runs", body: draft, draftAt: Date.now() - 3_600_000 }]));
  expect(await flushPending()).toBe(1);
});

it("still sends a run when the device's storage is full", async () => {
  const { setItem } = localStorage;
  localStorage.setItem = () => {
    throw new Error("full");
  };
  storeRun("ana", "/runs", { clientRunId: "r3" });
  localStorage.setItem = setItem;
  reply(201);
  await sendStoredRun("r3");
  expect(readPending().map((r) => r.body.clientRunId)).toEqual(["r1"]);
});
