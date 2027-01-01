// Runs a private Postgres from npm: no Docker, no sudo. Data lives in
// server/.pgdata, and it only listens on this machine.
//   npm run db         start and keep running (Ctrl+C stops it)
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const databaseDir = fileURLToPath(new URL("../.pgdata", import.meta.url));
const port = Number(process.env.LOCAL_DB_PORT ?? 5432);

const pg = new EmbeddedPostgres({
  databaseDir,
  port,
  user: "studytool",
  password: "studytool",
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {},
});

const firstRun = !existsSync(`${databaseDir}/PG_VERSION`);
if (firstRun) await pg.initialise();
await pg.start();
if (firstRun) await pg.createDatabase("studytool");
console.log(`Local Postgres ready on 127.0.0.1:${port} (data in ${databaseDir})`);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await pg.stop();
    process.exit(0);
  });
}
setInterval(() => {}, 1 << 30);
