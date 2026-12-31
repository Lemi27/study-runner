import "dotenv/config";
import { createApp } from "./app.js";
import { startGuestCleanup } from "./lib/guestCleanup.js";

const PORT = Number(process.env.PORT ?? 3000);
// All addresses unless told otherwise, which hosting platforms need.
const HOST = process.env.HOST;

const started = () => console.log(`Server listening on port ${PORT}`);
if (HOST) createApp().listen(PORT, HOST, started);
else createApp().listen(PORT, started);

startGuestCleanup();
