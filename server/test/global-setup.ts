import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

// Every test run gets its own throwaway Postgres. DATABASE_URL is always
// overwritten here, so tests can't reach a real database by accident.
export default async function setup() {
  const databaseDir = mkdtempSync(join(tmpdir(), "study-runner-test-"));
  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    user: "test",
    password: "test",
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "listen_addresses=127.0.0.1", "-c", "fsync=off"],
    onLog: () => {},
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("study_runner_test");

  process.env.DATABASE_URL = `postgresql://test:test@127.0.0.1:${port}/study_runner_test?schema=public`;
  process.env.JWT_SECRET = "test-only-secret";
  process.env.LOGIN_LIMIT = "3";
  process.env.GUEST_LIMIT = "5";
  process.env.REGISTER_LIMIT = "1000";
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: process.env,
    stdio: "pipe",
  });

  return async () => {
    await pg.stop();
    rmSync(databaseDir, { recursive: true, force: true });
  };
}
