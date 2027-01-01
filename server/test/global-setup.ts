import { execFileSync } from "node:child_process";
import { startTempDb } from "./temp-db.js";

// Every test run gets its own throwaway Postgres. DATABASE_URL is always
// overwritten here, so tests can't reach a real database by accident.
export default async function setup() {
  const db = await startTempDb();
  process.env.DATABASE_URL = db.url;
  process.env.JWT_SECRET = "test-only-secret";
  process.env.LOGIN_LIMIT = "3";
  process.env.GUEST_LIMIT = "5";
  process.env.REGISTER_LIMIT = "1000";
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: process.env,
    stdio: "pipe",
  });
  return db.stop;
}
