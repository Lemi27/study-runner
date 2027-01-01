import "dotenv/config";
import { createApp } from "./app.js";
import { startGuestCleanup } from "./lib/guestCleanup.js";
import { applyMigrations } from "./lib/migrations.js";

const PORT = Number(process.env.PORT ?? 3000);
// All addresses unless told otherwise, which hosting platforms need.
const HOST = process.env.HOST;

async function start() {
  // New tables must exist before the new code runs, however the host starts
  // this file. It stops here if that fails.
  await applyMigrations();
  const started = () => console.log(`Server listening on port ${PORT}`);
  if (HOST) createApp().listen(PORT, HOST, started);
  else createApp().listen(PORT, started);
  startGuestCleanup();
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
