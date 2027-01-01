import express from "express";
import type { NextFunction, Request, Response } from "express";
import compression from "compression";
import cors from "cors";
import { clientIp } from "./lib/clientIp.js";
import { authRouter } from "./routes/auth.js";
import { coursesRouter } from "./routes/courses.js";
import { examsRouter } from "./routes/exams.js";
import { gameSessionsRouter } from "./routes/gameSessions.js";
import { meRouter } from "./routes/me.js";
import { runsRouter } from "./routes/runs.js";

export function createApp() {
  const app = express();

  // Behind a hosting proxy every request arrives from the proxy's address.
  // Trusting exactly N hops makes req.ip the visitor's own address, so rate
  // limits apply per person. Never set this to `true`: that would let anyone
  // dodge the limit by sending a made-up X-Forwarded-For header.
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim());

  // Browsers ask permission before each cross-origin request. Letting them keep
  // the answer (Chrome allows two hours) saves a round trip on every repeat.
  app.use(cors({ origin: allowedOrigins, maxAge: 7200 }));
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use((req, res, next) => {
    // Express 5 leaves body undefined when nothing was sent.
    req.body ??= {};
    // No id contains NUL, and Postgres refuses to look for one.
    if (/%00/.test(req.url)) return res.status(400).json({ error: "Invalid request" });
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Shows a visitor the address the server sees for them. Used to confirm
  // rate limiting is per person after a deploy; it only ever reveals the caller's own IP.
  app.get("/health/ip", (req, res) => {
    res.json({ ip: clientIp(req) });
  });

  app.use("/auth", authRouter);
  app.use("/courses", coursesRouter);
  app.use("/me", meRouter);
  app.use("/runs", runsRouter);
  app.use("/exams", examsRouter);
  app.use("/game-sessions", gameSessionsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const status = (err as { status?: unknown }).status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      return res.status(status).json({ error: "Invalid request" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server" });
  });

  return app;
}
