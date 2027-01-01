import "dotenv/config";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { createApp } from "./app.js";
import { startGuestCleanup } from "./lib/guestCleanup.js";

// New tables must exist before the new code runs, however the host starts this
// file. It stops here if that fails. With nothing new to apply, it does nothing.
const prismaCli = join(dirname(require.resolve("prisma/package.json")), "build/index.js");
execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
  cwd: join(__dirname, ".."),
  stdio: "inherit",
});

const PORT = Number(process.env.PORT ?? 3000);
// All addresses unless told otherwise, which hosting platforms need.
const HOST = process.env.HOST;

const started = () => console.log(`Server listening on port ${PORT}`);
if (HOST) createApp().listen(PORT, HOST, started);
else createApp().listen(PORT, started);

startGuestCleanup();
