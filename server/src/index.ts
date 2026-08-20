import "dotenv/config";
import express from "express";
import { prisma } from "./lib/prisma.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/courses", async (_req, res) => {
  const courses = await prisma.course.findMany();
  res.json(courses);
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
