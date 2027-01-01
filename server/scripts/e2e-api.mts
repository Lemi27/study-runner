// The built API on a new, empty database, for the browser tests in client/e2e.
// It starts the way production does, and sets every variable itself, so
// server/.env can't point the tests at another database.
import { spawn } from "node:child_process";
import { startTempDb } from "../test/temp-db.js";

const [port, clientOrigin] = process.argv.slice(2);
if (!port || !clientOrigin) throw new Error("Usage: e2e-api.mts PORT CLIENT_ORIGIN");

const db = await startTempDb();
const api = spawn("npm", ["start"], {
  stdio: "inherit",
  env: {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: "production",
    DATABASE_URL: db.url,
    JWT_SECRET: "browser-tests-only",
    HOST: "127.0.0.1",
    PORT: port,
    ALLOWED_ORIGINS: clientOrigin,
  },
});

let stopping = false;
async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  api.kill("SIGTERM");
  await db.stop();
  process.exit(code);
}
api.on("exit", (code) => void stop(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void stop(0));
