import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Starts the real server on a database of its own, as a host would.
const server = join(import.meta.dirname, "..");
const all = readdirSync(join(server, "prisma/migrations"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
// Adds two columns to User.
const GUESTS = "20261231225255_demo_guests";
const NAME = "startup_test";
const url = new URL(process.env.DATABASE_URL!);
url.pathname = `/${NAME}`;
let admin: pg.Client;
let db: pg.Client;

beforeAll(async () => {
  admin = new pg.Client(process.env.DATABASE_URL);
  await admin.connect();
  await admin.query(`CREATE DATABASE ${NAME}`);
  db = new pg.Client(url.href);
  await db.connect();
});
afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE ${NAME} WITH (FORCE)`);
  await admin.end();
});

/** Starts the server, and stops it once it listens or gives up. */
function start(): Promise<{ listened: boolean; ranPrisma: boolean; code: number | null }> {
  return new Promise((resolve) => {
    const child = spawn(join(server, "node_modules/.bin/tsx"), ["src/index.ts"], {
      cwd: server,
      env: { ...process.env, DATABASE_URL: url.href, PORT: "0", HOST: "127.0.0.1" },
    });
    let output = "";
    const read = (data: Buffer) => {
      output += data;
      if (output.includes("Server listening")) child.kill();
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("close", (code) =>
      resolve({
        listened: output.includes("Server listening"),
        ranPrisma: output.includes("Prisma schema loaded"),
        code,
      }),
    );
  });
}

async function applied(): Promise<string[]> {
  const { rows } = await db.query(
    "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name",
  );
  return rows.map((row) => row.migration_name);
}

describe("starting the server", () => {
  it("sets up an empty database", async () => {
    expect(await start()).toMatchObject({ listened: true, ranPrisma: true });
    expect(await applied()).toEqual(all);
  });

  it("starts without Prisma's tool when nothing is new", async () => {
    expect(await start()).toMatchObject({ listened: true, ranPrisma: false });
  });

  it("applies a migration that is missing", async () => {
    await db.query(`DELETE FROM _prisma_migrations WHERE migration_name = '${GUESTS}'`);
    await db.query(`ALTER TABLE "User" DROP COLUMN "isGuest", DROP COLUMN "guestSince"`);
    expect(await start()).toMatchObject({ listened: true, ranPrisma: true });
    expect(await applied()).toEqual(all);
  });

  it("stops when a migration fails, and again on the next start", async () => {
    // Its columns are still there, so adding them again can't work.
    await db.query(`DELETE FROM _prisma_migrations WHERE migration_name = '${GUESTS}'`);
    expect(await start()).toEqual({ listened: false, ranPrisma: true, code: 1 });
    expect(await start()).toEqual({ listened: false, ranPrisma: true, code: 1 });
  });

  it("starts once a failed migration is marked as rolled back and applied", async () => {
    await db.query("UPDATE _prisma_migrations SET rolled_back_at = now() WHERE finished_at IS NULL");
    await db.query(`ALTER TABLE "User" DROP COLUMN "isGuest", DROP COLUMN "guestSince"`);
    expect(await start()).toMatchObject({ listened: true, ranPrisma: true });
    expect(await start()).toMatchObject({ listened: true, ranPrisma: false });
  });

  it("stops when the database can't be reached", async () => {
    const { port } = url;
    url.port = "1";
    expect(await start()).toEqual({ listened: false, ranPrisma: true, code: 1 });
    url.port = port;
  });
});
