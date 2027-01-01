import { beforeEach, expect, it, vi } from "vitest";
import { api, writeToken } from "./api";
import { changesDone, recall, remember, watchChanges } from "./pageCache";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});
const token = (userId: string, n = 0) => `x${n}.${btoa(JSON.stringify({ userId }))}.y`;
const reply = (status: number) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status })));

beforeEach(() => {
  reply(200);
  writeToken(token("ana"));
  remember("page", "ana's");
});

it("forgets pages on logout and when the account changes, not when a login renews", () => {
  writeToken(token("ana", 1));
  expect(recall("page")).toBe("ana's");
  writeToken(token("ben"));
  expect(recall("page")).toBeNull();
  remember("page", "ben's");
  writeToken(null);
  expect(recall("page")).toBeNull();
});

it("forgets pages when the server ends the login", async () => {
  reply(401);
  await expect(api.get("/courses")).rejects.toThrow(/expired/);
  expect(recall("page")).toBeNull();
});

it("keeps pages through loading, and forgets them after any edit", async () => {
  await api.get("/courses");
  await api.post("/auth/refresh");
  expect(recall("page")).toBe("ana's");
  await api.post("/courses", { name: "Biology" });
  expect(recall("page")).toBeNull();
  // A failed edit may still have reached the server.
  remember("page", "ana's");
  reply(500);
  await expect(api.delete("/courses/1")).rejects.toThrow();
  expect(recall("page")).toBeNull();
});

it("tells when an edit overlapped with loading", async () => {
  const quiet = watchChanges();
  expect(quiet()).toBe(true);
  const edit = api.post("/courses", { name: "Biology" });
  expect(quiet()).toBe(false);
  const during = watchChanges();
  let done = false;
  void changesDone().then(() => (done = true));
  expect(done).toBe(false);
  await edit;
  await changesDone();
  expect(done).toBe(true);
  expect(during()).toBe(false);
  expect(watchChanges()()).toBe(true);
});
