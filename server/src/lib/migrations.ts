import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { prisma } from "./prisma.js";

const SERVER = join(__dirname, "../..");
const LONGEST_CHECK = 5000;

/**
 * Whether every migration in the folder has been applied and none failed. One
 * quick query, because starting Prisma's own tool takes much longer.
 */
async function upToDate(): Promise<boolean> {
  const folder = await readdir(join(SERVER, "prisma/migrations"), { withFileTypes: true });
  const rows = await prisma.$queryRaw<{ name: string; finished: boolean; undone: boolean }[]>`
    SELECT migration_name AS name, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS undone
    FROM "_prisma_migrations"`;
  if (rows.some((row) => !row.finished && !row.undone)) return false;
  const applied = new Set(rows.filter((row) => !row.undone).map((row) => row.name));
  return folder.every((entry) => !entry.isDirectory() || applied.has(entry.name));
}

/** Brings the database up to date. Throws if a migration fails. */
export async function applyMigrations(): Promise<void> {
  // No table yet, or no answer: Prisma's tool deals with it, or says what's wrong.
  const ready = await Promise.race([
    upToDate().catch(() => false),
    new Promise<boolean>((resolve) => setTimeout(resolve, LONGEST_CHECK, false).unref()),
  ]);
  if (ready) return;
  const cli = join(dirname(require.resolve("prisma/package.json")), "build/index.js");
  execFileSync(process.execPath, [cli, "migrate", "deploy"], { cwd: SERVER, stdio: "inherit" });
}
