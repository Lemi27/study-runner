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

app.post("/courses", async (req, res) => {
  if (
    !("name" in req.body) ||
    req.body.name === null ||
    req.body.name.trim() === ""
  ) {
    return res.status(400).json({ error: "Course name is required" });
  }

  const course = await prisma.course.create({
    data: {
      name: req.body.name,
      userId: req.body.userId,
    },
  });

  res.status(201).json(course);
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
