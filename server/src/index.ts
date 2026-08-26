import "dotenv/config";
import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth.js";
import { coursesRouter } from "./routes/courses.js";
import { gameSessionsRouter } from "./routes/gameSessions.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/courses", coursesRouter);
app.use("/game-sessions", gameSessionsRouter);

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
